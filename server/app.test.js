import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import http from 'node:http';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createApp } from './app.js';
import { migrate, seed } from './db.js';

async function createTestServer() {
  const db = new DatabaseSync(':memory:');
  migrate(db);
  seed(db, { allowNegativeStock: false, adminPin: '1234' });
  const app = createApp({
    db,
    config: {
      appVersion: 'test',
      databasePath: ':memory:',
      adminPin: '1234',
      allowNegativeStock: false,
      rootDir: process.cwd()
    }
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { db, server, baseUrl: `http://127.0.0.1:${port}` };
}

async function api(server, path, options = {}) {
  const response = await fetch(`${server.baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await response.json() : await response.text();
  return { response, body };
}

async function expectStatus(promise, status) {
  const result = await promise;
  assert.equal(result.response.status, status);
  return result.body;
}

describe('WeightStock API', () => {
  let server;

  beforeEach(async () => {
    server = await createTestServer();
  });

  afterEach(async () => {
    await new Promise((resolve) => server.server.close(resolve));
    server.db.close();
  });

  it('returns health status', async () => {
    const body = await expectStatus(api(server, '/api/health'), 200);
    assert.equal(body.sqlite, 'online');
    assert.equal(body.app, 'WeightStock');
  });

  it('lists seeded products', async () => {
    const body = await expectStatus(api(server, '/api/products'), 200);
    assert.equal(body.length, 8);
    assert.equal(body.some((product) => product.name === 'Мука пшеничная'), true);
  });

  it('saves receiving operation and updates stock', async () => {
    const products = await expectStatus(api(server, `/api/products?query=${encodeURIComponent('Мука')}`), 200);
    const flour = products[0];

    const operation = await expectStatus(api(server, '/api/operations', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Приемка',
        productId: flour.id,
        batchCode: 'П-2026-05-16-01',
        supplierId: 1,
        expiresAt: '2026-06-05',
        quantityGrams: 850,
        quantityUnits: null,
        tareGrams: 50,
        source: 'Bluetooth',
        stable: true,
        deviceName: 'BLE-весы',
        note: ''
      })
    }), 201);

    assert.equal(operation.quantityGrams, 800);
    assert.equal(operation.source, 'Bluetooth');

    const updated = await expectStatus(api(server, `/api/products?query=${encodeURIComponent('Мука')}`), 200);
    assert.equal(updated[0].stockGrams, flour.stockGrams + 800);

    const journal = await expectStatus(api(server, '/api/operations?limit=1'), 200);
    assert.equal(journal[0].batchCode, 'П-2026-05-16-01');
  });

  it('rejects write-off that would make stock negative', async () => {
    const products = await expectStatus(api(server, `/api/products?query=${encodeURIComponent('Соус')}`), 200);
    const sauce = products[0];

    const body = await expectStatus(api(server, '/api/operations', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Списание',
        productId: sauce.id,
        quantityGrams: 999_999,
        tareGrams: 0,
        source: 'ручной ввод',
        stable: true
      })
    }), 400);

    assert.match(body.error.message, /negative/);
  });

  it('sets stock on inventory correction', async () => {
    const products = await expectStatus(api(server, `/api/products?query=${encodeURIComponent('Куриное')}`), 200);
    const chicken = products[0];

    await expectStatus(api(server, '/api/operations', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Инвентаризация',
        productId: chicken.id,
        quantityGrams: 750,
        tareGrams: 0,
        source: 'эмулятор',
        stable: true
      })
    }), 201);

    const updated = await expectStatus(api(server, `/api/products?query=${encodeURIComponent('Куриное')}`), 200);
    assert.equal(updated[0].stockGrams, 750);
  });

  it('requires admin PIN for product writes and settings', async () => {
    await expectStatus(api(server, '/api/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Огурцы',
        category: 'Овощи и фрукты',
        unit: 'кг',
        accountingType: 'weight',
        minStock: 1000
      })
    }), 403);

    await expectStatus(api(server, '/api/settings', {
      method: 'PATCH',
      headers: { 'x-admin-pin': '1234' },
      body: JSON.stringify({ allowNegativeStock: true, selectedScaleProfile: 'nordic-uart-ascii' })
    }), 200);

    const settings = await expectStatus(api(server, '/api/settings'), 200);
    assert.equal(settings.allowNegativeStock, 'true');
    assert.equal(settings.selectedScaleProfile, 'nordic-uart-ascii');
  });

  it('rejects invalid source values', async () => {
    const products = await expectStatus(api(server, `/api/products?query=${encodeURIComponent('Мука')}`), 200);

    await expectStatus(api(server, '/api/operations', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Приемка',
        productId: products[0].id,
        quantityGrams: 500,
        tareGrams: 0,
        source: 'spreadsheet',
        stable: true
      })
    }), 400);
  });

  it('exports operation journal as CSV', async () => {
    const products = await expectStatus(api(server, `/api/products?query=${encodeURIComponent('Мука')}`), 200);
    await expectStatus(api(server, '/api/operations', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Приемка',
        productId: products[0].id,
        quantityGrams: 500,
        tareGrams: 0,
        source: 'ручной ввод',
        stable: true,
        note: 'Проверка CSV'
      })
    }), 201);

    const csv = await expectStatus(api(server, '/api/export/operations.csv'), 200);
    assert.match(csv, /Дата;Операция;Товар/);
    assert.match(csv, /Мука пшеничная/);
    assert.match(csv, /Проверка CSV/);
  });
});
