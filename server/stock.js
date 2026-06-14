import { badRequest } from './errors.js';

export const operationTypes = ['Приемка', 'Списание', 'Инвентаризация'];
export const dataSources = ['Bluetooth', 'ручной ввод', 'эмулятор'];
export const accountingTypes = ['weight', 'piece'];

function requireInteger(value, fieldName, { min = 0 } = {}) {
  if (!Number.isInteger(value) || value < min) {
    throw badRequest(`${fieldName} must be an integer >= ${min}`);
  }
}

export function netWeight(quantityGrams, tareGrams) {
  requireInteger(quantityGrams, 'quantityGrams');
  requireInteger(tareGrams, 'tareGrams');

  const net = quantityGrams - tareGrams;
  if (net <= 0) {
    throw badRequest('Net weight must be greater than zero after tare subtraction');
  }

  return net;
}

export function validateProductQuantity(product, payload) {
  if (product.accounting_type === 'weight') {
    return {
      quantityGrams: netWeight(payload.quantityGrams ?? 0, payload.tareGrams ?? 0),
      quantityUnits: null
    };
  }

  requireInteger(payload.quantityUnits, 'quantityUnits', { min: 1 });
  return {
    quantityGrams: null,
    quantityUnits: payload.quantityUnits
  };
}

export function computeStockDelta(product, operationType, quantity) {
  if (product.accounting_type === 'weight') {
    const current = product.stock_grams;
    const amount = quantity.quantityGrams;

    if (operationType === 'Приемка') {
      return { nextGrams: current + amount, nextUnits: product.stock_units, deltaGrams: amount, deltaUnits: null };
    }
    if (operationType === 'Списание') {
      return { nextGrams: current - amount, nextUnits: product.stock_units, deltaGrams: -amount, deltaUnits: null };
    }
    return { nextGrams: amount, nextUnits: product.stock_units, deltaGrams: amount - current, deltaUnits: null };
  }

  const current = product.stock_units;
  const amount = quantity.quantityUnits;
  if (operationType === 'Приемка') {
    return { nextGrams: product.stock_grams, nextUnits: current + amount, deltaGrams: null, deltaUnits: amount };
  }
  if (operationType === 'Списание') {
    return { nextGrams: product.stock_grams, nextUnits: current - amount, deltaGrams: null, deltaUnits: -amount };
  }

  return { nextGrams: product.stock_grams, nextUnits: amount, deltaGrams: null, deltaUnits: amount - current };
}

export function assertNonNegativeStock(nextStock, allowNegativeStock) {
  if (allowNegativeStock) {
    return;
  }

  if (nextStock.nextGrams < 0 || nextStock.nextUnits < 0) {
    throw badRequest('Operation would make stock negative');
  }
}
