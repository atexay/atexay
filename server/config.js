import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function getConfig(overrides = {}) {
  return {
    appVersion: '1.0.0',
    host: process.env.HOST || '0.0.0.0',
    port: Number(process.env.PORT || 8080),
    databasePath:
      overrides.databasePath ||
      process.env.DATABASE_PATH ||
      path.join(rootDir, 'data', 'weightstock.sqlite'),
    adminPin: process.env.ADMIN_PIN || '1234',
    allowNegativeStock: process.env.ALLOW_NEGATIVE_STOCK === 'true',
    rootDir,
    ...overrides
  };
}
