import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeStockDelta, netWeight, validateProductQuantity } from './stock.js';

const weightProduct = {
  accounting_type: 'weight',
  stock_grams: 1_000,
  stock_units: 0
};

const pieceProduct = {
  accounting_type: 'piece',
  stock_grams: 0,
  stock_units: 10
};

describe('stock rules', () => {
  it('subtracts tare from gross weight', () => {
    assert.equal(netWeight(850, 100), 750);
  });

  it('rejects zero net weight after tare', () => {
    assert.throws(() => netWeight(100, 100), /Net weight/);
  });

  it('validates weight products in grams', () => {
    assert.deepEqual(validateProductQuantity(weightProduct, { quantityGrams: 850, tareGrams: 50 }), {
      quantityGrams: 800,
      quantityUnits: null
    });
  });

  it('validates piece products in units', () => {
    assert.deepEqual(validateProductQuantity(pieceProduct, { quantityUnits: 3 }), {
      quantityGrams: null,
      quantityUnits: 3
    });
  });

  it('computes receiving stock increase', () => {
    assert.equal(computeStockDelta(weightProduct, 'Приемка', { quantityGrams: 500 }).nextGrams, 1_500);
  });

  it('computes write-off stock decrease', () => {
    assert.equal(computeStockDelta(weightProduct, 'Списание', { quantityGrams: 500 }).nextGrams, 500);
  });

  it('computes inventory correction as set-to-actual', () => {
    const stock = computeStockDelta(weightProduct, 'Инвентаризация', { quantityGrams: 700 });
    assert.equal(stock.nextGrams, 700);
    assert.equal(stock.deltaGrams, -300);
  });
});
