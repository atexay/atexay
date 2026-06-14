import express from 'express';
import { z } from 'zod';
import { getConfig } from './config.js';
import { createDatabase, createOperation, createProduct, exportOperationsCsv, getHealth, getSettings, getStocks, listOperations, listProducts, listSuppliers, updateProduct, updateSettings } from './db.js';
import { ApiError, forbidden } from './errors.js';

const productSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(80),
  unit: z.string().trim().min(1).max(16),
  accountingType: z.enum(['weight', 'piece']),
  minStock: z.number().int().min(0).max(1_000_000),
  initialStock: z.number().int().min(0).max(1_000_000).optional(),
  storageLocation: z.string().trim().max(120).optional()
});

const productPatchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  unit: z.string().trim().min(1).max(16).optional(),
  minStock: z.number().int().min(0).max(1_000_000).optional(),
  storageLocation: z.string().trim().max(120).optional()
});

const operationSchema = z.object({
  type: z.enum(['Приемка', 'Списание', 'Инвентаризация']),
  productId: z.number().int().positive(),
  batchCode: z.string().trim().min(1).max(80).optional().nullable(),
  supplierId: z.number().int().positive().optional().nullable(),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  quantityGrams: z.number().int().min(0).max(1_000_000).optional().nullable(),
  quantityUnits: z.number().int().min(1).max(1_000_000).optional().nullable(),
  tareGrams: z.number().int().min(0).max(1_000_000).default(0),
  source: z.enum(['Bluetooth', 'ручной ввод', 'эмулятор']),
  stable: z.boolean(),
  deviceName: z.string().trim().max(80).optional().nullable(),
  scaleProfileId: z.string().trim().regex(/^[a-z0-9-]{2,80}$/).optional().nullable(),
  note: z.string().trim().max(150).optional(),
  userId: z.number().int().positive().optional()
});

const settingsSchema = z.object({
  allowNegativeStock: z.boolean().optional(),
  adminPin: z.string().regex(/^\d{4,8}$/).optional(),
  selectedScaleProfile: z.string().regex(/^[a-z0-9-]{2,80}$/).optional()
}).refine((value) => Object.keys(value).length > 0, 'At least one setting is required');

function parseBody(schema, body) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(400, 'validation_error', 'Request validation failed', parsed.error.flatten());
  }
  return parsed.data;
}

function requireAdmin(db) {
  return (request, _response, next) => {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'adminPin'").get();
    const expected = row?.value || getConfig().adminPin;
    if (request.header('x-admin-pin') !== expected) {
      next(forbidden());
      return;
    }
    next();
  };
}

function securityHeaders(_request, response, next) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'same-origin');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

function corsHeaders(request, response, next) {
  response.setHeader('Access-Control-Allow-Origin', request.header('origin') || '*');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-pin');
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  if (request.method === 'OPTIONS') {
    response.status(204).end();
    return;
  }
  next();
}

function createWriteLimiter({ windowMs = 60_000, limit = 120 } = {}) {
  const buckets = new Map();
  return (request, response, next) => {
    const key = request.ip || request.socket.remoteAddress || 'local';
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > limit) {
      response.status(429).json({
        error: {
          code: 'rate_limited',
          message: 'Too many write requests'
        }
      });
      return;
    }

    next();
  };
}

export function createApp({ db = null, config = getConfig() } = {}) {
  const database = db || createDatabase(config);
  const app = express();

  app.locals.db = database;
  app.locals.config = config;

  app.use(securityHeaders);
  app.use(corsHeaders);
  app.use(express.json({ limit: '64kb' }));

  const writeLimiter = createWriteLimiter();

  app.get('/api/health', (_request, response) => {
    response.json(getHealth(database, config));
  });

  app.get('/api/products', (request, response) => {
    response.json(listProducts(database, request.query));
  });

  app.post('/api/products', writeLimiter, requireAdmin(database), (request, response) => {
    const product = createProduct(database, parseBody(productSchema, request.body));
    response.status(201).json(product);
  });

  app.patch('/api/products/:id', writeLimiter, requireAdmin(database), (request, response) => {
    const product = updateProduct(database, Number(request.params.id), parseBody(productPatchSchema, request.body));
    response.json(product);
  });

  app.get('/api/suppliers', (_request, response) => {
    response.json(listSuppliers(database));
  });

  app.get('/api/operations', (request, response) => {
    response.json(listOperations(database, request.query));
  });

  app.post('/api/operations', writeLimiter, (request, response) => {
    const operation = createOperation(database, parseBody(operationSchema, request.body));
    response.status(201).json(operation);
  });

  app.get('/api/stocks', (_request, response) => {
    response.json(getStocks(database));
  });

  app.get('/api/export/operations.csv', (_request, response) => {
    response
      .type('text/csv; charset=utf-8')
      .attachment('weightstock-operations.csv')
      .send(`\uFEFF${exportOperationsCsv(database)}`);
  });

  app.get('/api/settings', (_request, response) => {
    response.json(getSettings(database));
  });

  app.patch('/api/settings', writeLimiter, requireAdmin(database), (request, response) => {
    response.json(updateSettings(database, parseBody(settingsSchema, request.body)));
  });

  app.use('/api', (_request, _response, next) => {
    next(new ApiError(404, 'not_found', 'API route not found'));
  });

  app.use((error, _request, response, _next) => {
    if (error instanceof ApiError) {
      response.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          details: error.details
        }
      });
      return;
    }

    response.status(500).json({
      error: {
        code: 'internal_error',
        message: 'Unexpected server error'
      }
    });
  });

  return app;
}
