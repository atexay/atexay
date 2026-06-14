import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as frames from './weightFrames.js';
import { parseBluetoothWeightMeasurement, parseTextWeightFrame } from './weightFrames.js';

function hexDataView(frame) {
  const bytes = Uint8Array.from(frame.split(/\s+/).filter(Boolean).map((byte) => Number.parseInt(byte, 16)));
  return new DataView(bytes.buffer);
}

describe('weight frame parsers', () => {
  it('parses stable serial kg frames', () => {
    assert.equal(parseTextWeightFrame('ST,GS,+ 0.850 kg', { profileId: 'test' }).grams, 850);
    assert.equal(parseTextWeightFrame('S S 1.250 kg', { profileId: 'test' }).grams, 1250);
  });

  it('parses grams and pounds', () => {
    assert.equal(parseTextWeightFrame('850 g', { profileId: 'test' }).grams, 850);
    assert.equal(parseTextWeightFrame('2 lb', { profileId: 'test' }).grams, 907);
  });

  it('marks unstable text frames', () => {
    assert.equal(parseTextWeightFrame('US,GS,+ 0.850 kg', { profileId: 'test' }).stable, false);
  });

  it('parses Bluetooth SIG WSS metric measurement', () => {
    const data = new DataView(new ArrayBuffer(3));
    data.setUint8(0, 0);
    data.setInt16(1, 170, true);
    assert.equal(parseBluetoothWeightMeasurement(data, { profileId: 'wss' }).grams, 850);
  });

  it('parses Bluetooth SIG WSS imperial measurement', () => {
    const data = new DataView(new ArrayBuffer(3));
    data.setUint8(0, 1);
    data.setInt16(1, 200, true);
    assert.equal(parseBluetoothWeightMeasurement(data, { profileId: 'wss' }).grams, 907);
  });

  it('parses Xiaomi Mi Smart Scale 2 body composition frames', () => {
    assert.equal(typeof frames.parseXiaomiMiScale2Measurement, 'function');

    assert.equal(frames.parseXiaomiMiScale2Measurement(
      hexDataView('02 A4 B2 07 02 13 06 33 35 FD FF EC 09'),
      { profileId: 'xiaomi-mi-smart-scale-2' }
    ).grams, 12700);
    assert.equal(frames.parseXiaomiMiScale2Measurement(
      hexDataView('02 A4 B2 07 02 13 06 3B 17 FD FF C8 3C'),
      { profileId: 'xiaomi-mi-smart-scale-2' }
    ).grams, 77800);
  });

  it('parses stable Xiaomi Mi Scale history frames and ignores removed readings', () => {
    assert.equal(typeof frames.parseXiaomiMiScaleHistoryMeasurement, 'function');

    assert.equal(frames.parseXiaomiMiScaleHistoryMeasurement(
      hexDataView('20 EC 09 E7 07 02 13 06 33 35'),
      { profileId: 'xiaomi-mi-smart-scale-2' }
    ).grams, 12700);
    assert.equal(frames.parseXiaomiMiScaleHistoryMeasurement(
      hexDataView('A0 EC 09 E7 07 02 13 06 33 35'),
      { profileId: 'xiaomi-mi-smart-scale-2' }
    ), null);
  });

  it('ignores unstable Xiaomi Mi Smart Scale 2 body composition frames', () => {
    assert.equal(typeof frames.parseXiaomiMiScale2Measurement, 'function');

    assert.equal(frames.parseXiaomiMiScale2Measurement(
      hexDataView('02 84 B2 07 02 13 06 33 35 FD FF EC 09'),
      { profileId: 'xiaomi-mi-smart-scale-2' }
    ), null);
  });
});
