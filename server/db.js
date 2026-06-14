import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { getConfig } from './config.js';
import { badRequest, notFound } from './errors.js';
import { rowsToCsv } from './format.js';
import {
  accountingTypes,
  assertNonNegativeStock,
  computeStockDelta,
  dataSources,
  operationTypes,
  validateProductQuantity
} from './stock.js';

const productSelect = `
  SELECT
    p.id,
    p.name,
    p.category,
    p.unit,
    p.accounting_type AS accountingType,
    p.stock_grams AS stockGrams,
    p.stock_units AS stockUnits,
    p.min_stock AS minStock,
    p.storage_location AS storageLocation,
    CASE
      WHEN p.accounting_type = 'weight' AND p.stock_grams <= p.min_stock THEN 1
      WHEN p.accounting_type = 'piece' AND p.stock_units <= p.min_stock THEN 1
      ELSE 0
    END AS lowStock
  FROM products p
`;

export function createDatabase(config = getConfig()) {
  fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });
  const db = new DatabaseSync(config.databasePath);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  seed(db, config);
  return db;
}

export function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      phone TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'storekeeper', 'cook')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit TEXT NOT NULL,
      accounting_type TEXT NOT NULL CHECK (accounting_type IN ('weight', 'piece')),
      stock_grams INTEGER NOT NULL DEFAULT 0,
      stock_units INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 0,
      storage_location TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      supplier_id INTEGER REFERENCES suppliers(id),
      code TEXT NOT NULL,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(product_id, code)
    );

    CREATE TABLE IF NOT EXISTS scale_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      grams INTEGER,
      units INTEGER,
      tare_grams INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL CHECK (source IN ('Bluetooth', 'ручной ввод', 'эмулятор')),
      stable INTEGER NOT NULL DEFAULT 1,
      device_name TEXT,
      profile_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS operations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('Приемка', 'Списание', 'Инвентаризация')),
      product_id INTEGER NOT NULL REFERENCES products(id),
      batch_id INTEGER REFERENCES batches(id),
      reading_id INTEGER REFERENCES scale_readings(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      quantity_grams INTEGER,
      quantity_units INTEGER,
      delta_grams INTEGER,
      delta_units INTEGER,
      source TEXT NOT NULL CHECK (source IN ('Bluetooth', 'ручной ввод', 'эмулятор')),
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      user_id INTEGER REFERENCES users(id),
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const scaleColumns = db.prepare('PRAGMA table_info(scale_readings)').all().map((column) => column.name);
  if (!scaleColumns.includes('profile_id')) {
    db.exec('ALTER TABLE scale_readings ADD COLUMN profile_id TEXT');
  }
}

export function seed(db, config = getConfig()) {
  const supplierCount = db.prepare('SELECT COUNT(*) AS count FROM suppliers').get().count;
  if (supplierCount === 0) {
    const insertSupplier = db.prepare('INSERT INTO suppliers (name, phone) VALUES (?, ?)');
    [
      ['ООО "АгроПоставка"', '+7 812 000-10-01'],
      ['Ферма Север', '+7 812 000-10-02'],
      ['Молочный двор', '+7 812 000-10-03']
    ].forEach((supplier) => insertSupplier.run(...supplier));
  }

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    const insertUser = db.prepare('INSERT INTO users (name, role) VALUES (?, ?)');
    [
      ['Администратор', 'admin'],
      ['Кладовщик', 'storekeeper'],
      ['Повар', 'cook']
    ].forEach((user) => insertUser.run(...user));
  }

  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (productCount === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products
        (name, category, unit, accounting_type, stock_grams, stock_units, min_stock, storage_location)
      VALUES
        (@name, @category, @unit, @accountingType, @stockGrams, @stockUnits, @minStock, @storageLocation)
    `);

    [
      { name: 'Мука пшеничная', category: 'Мука и крупы', unit: 'кг', accountingType: 'weight', stockGrams: 25200, stockUnits: 0, minStock: 5000, storageLocation: 'Бак: МУКА-01' },
      { name: 'Куриное филе', category: 'Мясо и птица', unit: 'кг', accountingType: 'weight', stockGrams: 8750, stockUnits: 0, minStock: 1000, storageLocation: 'Холодильник 1' },
      { name: 'Помидоры', category: 'Овощи и фрукты', unit: 'кг', accountingType: 'weight', stockGrams: 5800, stockUnits: 0, minStock: 800, storageLocation: 'Овощной склад' },
      { name: 'Молоко 2.5%', category: 'Молочные', unit: 'л', accountingType: 'weight', stockGrams: 6600, stockUnits: 0, minStock: 1000, storageLocation: 'Холодильник 1' },
      { name: 'Яйца', category: 'Прочее', unit: 'лот.', accountingType: 'piece', stockGrams: 0, stockUnits: 18, minStock: 5, storageLocation: 'Холодильник 1' },
      { name: 'Соус томатный', category: 'Прочее', unit: 'кг', accountingType: 'weight', stockGrams: 3900, stockUnits: 0, minStock: 500, storageLocation: 'Склад сухой' },
      { name: 'Рис круглый', category: 'Мука и крупы', unit: 'кг', accountingType: 'weight', stockGrams: 5450, stockUnits: 0, minStock: 2000, storageLocation: 'Бак: РИС-01' },
      { name: 'Сахар-песок', category: 'Мука и крупы', unit: 'кг', accountingType: 'weight', stockGrams: 12300, stockUnits: 0, minStock: 3000, storageLocation: 'Бак: САХАР-01' }
    ].forEach((product) => insertProduct.run(product));
  }

  const settings = {
    allowNegativeStock: String(config.allowNegativeStock),
    adminPin: config.adminPin,
    selectedScaleProfile: 'auto',
    appName: 'WeightStock'
  };
  const upsertSetting = db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
  `);
  Object.entries(settings).forEach(([key, value]) => {
    if (!db.prepare('SELECT key FROM settings WHERE key = ?').get(key)) {
      upsertSetting.run(key, value);
    }
  });
}

function parseBooleanSetting(value) {
  return value === 'true';
}

function getAllowNegativeStock(db) {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'allowNegativeStock'").get();
  return parseBooleanSetting(row?.value);
}

function mapOperation(row) {
  return {
    id: row.id,
    type: row.type,
    productId: row.product_id,
    productName: row.product_name,
    category: row.category,
    unit: row.unit,
    accountingType: row.accounting_type,
    batchId: row.batch_id,
    batchCode: row.batch_code,
    supplierName: row.supplier_name,
    expiresAt: row.expires_at,
    quantityGrams: row.quantity_grams,
    quantityUnits: row.quantity_units,
    deltaGrams: row.delta_grams,
    deltaUnits: row.delta_units,
    source: row.source,
    stable: Boolean(row.stable),
    deviceName: row.device_name,
    scaleProfileId: row.profile_id,
    note: row.note,
    userName: row.user_name,
    createdAt: row.created_at
  };
}

export function listProducts(db, filters = {}) {
  const conditions = [];
  const params = {};
  if (filters.query) {
    conditions.push('(LOWER(p.name) LIKE LOWER(@query) OR LOWER(p.category) LIKE LOWER(@query))');
    params.query = `%${filters.query}%`;
  }
  if (filters.category && filters.category !== 'Все') {
    conditions.push('p.category = @category');
    params.category = filters.category;
  }

  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
  return db.prepare(`${productSelect}${where} ORDER BY p.id`).all(params);
}

export function listSuppliers(db) {
  return db.prepare('SELECT id, name, phone FROM suppliers ORDER BY name').all();
}

export function createProduct(db, payload) {
  if (!accountingTypes.includes(payload.accountingType)) {
    throw badRequest('Invalid accountingType');
  }

  const stockGrams = payload.accountingType === 'weight' ? payload.initialStock ?? 0 : 0;
  const stockUnits = payload.accountingType === 'piece' ? payload.initialStock ?? 0 : 0;

  if (!Number.isInteger(stockGrams) || !Number.isInteger(stockUnits) || !Number.isInteger(payload.minStock)) {
    throw badRequest('Stock values must be integers');
  }

  const result = db.prepare(`
    INSERT INTO products
      (name, category, unit, accounting_type, stock_grams, stock_units, min_stock, storage_location)
    VALUES
      (@name, @category, @unit, @accountingType, @stockGrams, @stockUnits, @minStock, @storageLocation)
  `).run({
    name: payload.name,
    category: payload.category,
    unit: payload.unit,
    accountingType: payload.accountingType,
    stockGrams,
    stockUnits,
    minStock: payload.minStock,
    storageLocation: payload.storageLocation || ''
  });

  return db.prepare(`${productSelect} WHERE p.id = ?`).get(result.lastInsertRowid);
}

export function updateProduct(db, id, payload) {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!product) {
    throw notFound('Product not found');
  }

  const next = {
    name: payload.name ?? product.name,
    category: payload.category ?? product.category,
    unit: payload.unit ?? product.unit,
    minStock: payload.minStock ?? product.min_stock,
    storageLocation: payload.storageLocation ?? product.storage_location,
    id
  };

  if (!Number.isInteger(next.minStock) || next.minStock < 0) {
    throw badRequest('minStock must be an integer >= 0');
  }

  db.prepare(`
    UPDATE products
    SET name = @name,
        category = @category,
        unit = @unit,
        min_stock = @minStock,
        storage_location = @storageLocation,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `).run(next);

  return db.prepare(`${productSelect} WHERE p.id = ?`).get(id);
}

export function listOperations(db, filters = {}) {
  const conditions = [];
  const params = {
    limit: Math.min(Number(filters.limit || 25), 200),
    offset: Math.max(Number(filters.offset || 0), 0)
  };

  if (filters.productId) {
    conditions.push('o.product_id = @productId');
    params.productId = Number(filters.productId);
  }
  if (filters.type) {
    conditions.push('o.type = @type');
    params.type = filters.type;
  }
  if (filters.from) {
    conditions.push('o.created_at >= @from');
    params.from = filters.from;
  }
  if (filters.to) {
    conditions.push('o.created_at <= @to');
    params.to = filters.to;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.prepare(`
    SELECT
      o.*,
      p.name AS product_name,
      p.category,
      p.unit,
      p.accounting_type,
      b.code AS batch_code,
      b.expires_at,
      s.name AS supplier_name,
      sr.stable,
      sr.device_name,
      sr.profile_id,
      u.name AS user_name
    FROM operations o
    JOIN products p ON p.id = o.product_id
    LEFT JOIN batches b ON b.id = o.batch_id
    LEFT JOIN suppliers s ON s.id = b.supplier_id
    LEFT JOIN scale_readings sr ON sr.id = o.reading_id
    JOIN users u ON u.id = o.user_id
    ${where}
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT @limit OFFSET @offset
  `).all(params).map(mapOperation);
}

function getOrCreateBatch(db, productId, payload) {
  if (!payload.batchCode) {
    return null;
  }

  const existing = db.prepare('SELECT id FROM batches WHERE product_id = ? AND code = ?').get(productId, payload.batchCode);
  if (existing) {
    db.prepare(`
      UPDATE batches
      SET supplier_id = COALESCE(?, supplier_id),
          expires_at = COALESCE(?, expires_at)
      WHERE id = ?
    `).run(payload.supplierId ?? null, payload.expiresAt ?? null, existing.id);
    return existing.id;
  }

  const result = db.prepare(`
    INSERT INTO batches (product_id, supplier_id, code, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(productId, payload.supplierId ?? null, payload.batchCode, payload.expiresAt ?? null);
  return result.lastInsertRowid;
}

export function createOperation(db, payload) {
  if (!operationTypes.includes(payload.type)) {
    throw badRequest('Invalid operation type');
  }
  if (!dataSources.includes(payload.source)) {
    throw badRequest('Invalid source');
  }
  if (typeof payload.stable !== 'boolean') {
    throw badRequest('stable must be boolean');
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(payload.productId);
  if (!product) {
    throw notFound('Product not found');
  }

  if (payload.supplierId && !db.prepare('SELECT id FROM suppliers WHERE id = ?').get(payload.supplierId)) {
    throw badRequest('supplierId does not exist');
  }

  const userId = payload.userId ?? 2;
  if (!db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) {
    throw badRequest('userId does not exist');
  }

  const quantity = validateProductQuantity(product, payload);
  const nextStock = computeStockDelta(product, payload.type, quantity);
  assertNonNegativeStock(nextStock, getAllowNegativeStock(db));

  const operationId = withTransaction(db, () => {
    const batchId = getOrCreateBatch(db, product.id, payload);
    const reading = db.prepare(`
      INSERT INTO scale_readings
        (grams, units, tare_grams, source, stable, device_name, profile_id)
      VALUES
        (?, ?, ?, ?, ?, ?, ?)
    `).run(
      payload.quantityGrams ?? null,
      payload.quantityUnits ?? null,
      payload.tareGrams ?? 0,
      payload.source,
      payload.stable ? 1 : 0,
      payload.deviceName ?? null,
      payload.scaleProfileId ?? null
    );

    db.prepare(`
      UPDATE products
      SET stock_grams = ?,
          stock_units = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(nextStock.nextGrams, nextStock.nextUnits, product.id);

    const operation = db.prepare(`
      INSERT INTO operations
        (type, product_id, batch_id, reading_id, user_id, quantity_grams, quantity_units, delta_grams, delta_units, source, note)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      payload.type,
      product.id,
      batchId,
      reading.lastInsertRowid,
      userId,
      quantity.quantityGrams,
      quantity.quantityUnits,
      nextStock.deltaGrams,
      nextStock.deltaUnits,
      payload.source,
      payload.note ?? ''
    );

    db.prepare(`
      INSERT INTO audit_events (action, entity_type, entity_id, user_id, details)
      VALUES ('create', 'operation', ?, ?, ?)
    `).run(operation.lastInsertRowid, userId, JSON.stringify({ productId: product.id, type: payload.type, source: payload.source, scaleProfileId: payload.scaleProfileId ?? null }));

    return operation.lastInsertRowid;
  });
  return listOperations(db, { limit: 1, offset: 0 }).find((operation) => operation.id === Number(operationId));
}

function withTransaction(db, callback) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function getStocks(db) {
  const products = listProducts(db);
  const lowStock = products.filter((product) => product.lowStock);
  return {
    products,
    lowStock,
    totals: {
      products: products.length,
      lowStock: lowStock.length,
      weightProducts: products.filter((product) => product.accountingType === 'weight').length,
      pieceProducts: products.filter((product) => product.accountingType === 'piece').length
    }
  };
}

export function getHealth(db, config = getConfig()) {
  const dbOk = db.prepare('SELECT 1 AS ok').get().ok === 1;
  return {
    app: 'WeightStock',
    version: config.appVersion,
    server: 'online',
    sqlite: dbOk ? 'online' : 'offline',
    databasePath: config.databasePath,
    time: new Date().toISOString()
  };
}

export function getSettings(db) {
  const rows = db.prepare('SELECT key, value FROM settings ORDER BY key').all();
  return Object.fromEntries(rows.map((row) => [row.key, row.key === 'adminPin' ? '****' : row.value]));
}

export function updateSettings(db, payload) {
  const allowed = ['allowNegativeStock', 'adminPin', 'selectedScaleProfile'];
  const upsert = db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
  `);

  Object.entries(payload).forEach(([key, value]) => {
    if (!allowed.includes(key)) {
      throw badRequest(`Unsupported setting: ${key}`);
    }
    if (key === 'allowNegativeStock' && typeof value !== 'boolean') {
      throw badRequest('allowNegativeStock must be boolean');
    }
    if (key === 'adminPin' && !/^\d{4,8}$/.test(String(value))) {
      throw badRequest('adminPin must contain 4-8 digits');
    }
    if (key === 'selectedScaleProfile' && !/^[a-z0-9-]{2,80}$/.test(String(value))) {
      throw badRequest('selectedScaleProfile must be a profile id');
    }
    upsert.run(key, String(value));
  });

  return getSettings(db);
}

export function exportOperationsCsv(db) {
  const rows = listOperations(db, { limit: 200, offset: 0 }).map((operation) => ({
    createdAt: operation.createdAt,
    type: operation.type,
    productName: operation.productName,
    quantity: operation.quantityGrams !== null ? operation.quantityGrams : operation.quantityUnits,
    unit: operation.unit,
    source: operation.source,
    batchCode: operation.batchCode,
    supplierName: operation.supplierName,
    userName: operation.userName,
    note: operation.note
  }));

  return rowsToCsv([
    { key: 'createdAt', label: 'Дата' },
    { key: 'type', label: 'Операция' },
    { key: 'productName', label: 'Товар' },
    { key: 'quantity', label: 'Количество' },
    { key: 'unit', label: 'Ед.' },
    { key: 'source', label: 'Источник' },
    { key: 'batchCode', label: 'Партия' },
    { key: 'supplierName', label: 'Поставщик' },
    { key: 'userName', label: 'Пользователь' },
    { key: 'note', label: 'Примечание' }
  ], rows);
}
