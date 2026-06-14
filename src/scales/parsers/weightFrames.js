import { createReading } from '../types.js';

const kgPattern = /([+-]?\d+(?:[.,]\d+)?)\s*(kg|kgs|килограмм|кг)\b/i;
const gramPattern = /([+-]?\d+(?:[.,]\d+)?)\s*(g|gram|grams|г)\b/i;
const lbPattern = /([+-]?\d+(?:[.,]\d+)?)\s*(lb|lbs|pound|pounds)\b/i;
const plainNumberPattern = /(?:^|[^\d+-])([+-]?\d+(?:[.,]\d+)?)(?:[^\d]|$)/;

function toNumber(value) {
  return Number(String(value).replace(',', '.'));
}

function asDataView(value) {
  if (value instanceof DataView) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return new DataView(value);
  }
  if (ArrayBuffer.isView(value)) {
    return new DataView(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

function hexFromDataView(value) {
  const view = asDataView(value);
  if (!view) {
    return '';
  }
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(' ');
}

function xiaomiWeightGrams(rawWeight, { imperial = false, catty = false } = {}) {
  if (imperial) {
    return rawWeight * 0.01 * 453.59237;
  }
  if (catty) {
    return rawWeight * 0.01 * 500;
  }
  return rawWeight * 0.005 * 1000;
}

export function parseTextWeightFrame(frame, { profileId, deviceName = null } = {}) {
  const text = String(frame || '').trim();
  if (!text) {
    return null;
  }

  const stable = !/\b(US|UNSTABLE|DYNAMIC|MOTION|OL|OVERLOAD)\b/i.test(text);
  const kg = text.match(kgPattern);
  if (kg) {
    return createReading({
      grams: toNumber(kg[1]) * 1000,
      stable,
      deviceName,
      profileId,
      raw: text
    });
  }

  const grams = text.match(gramPattern);
  if (grams) {
    return createReading({
      grams: toNumber(grams[1]),
      stable,
      deviceName,
      profileId,
      raw: text
    });
  }

  const pounds = text.match(lbPattern);
  if (pounds) {
    return createReading({
      grams: toNumber(pounds[1]) * 453.59237,
      stable,
      deviceName,
      profileId,
      raw: text
    });
  }

  const plain = text.match(plainNumberPattern);
  if (plain && /\b(ST|S|GS|NET|WT|W)\b/i.test(text)) {
    return createReading({
      grams: toNumber(plain[1]) * 1000,
      stable,
      deviceName,
      profileId,
      raw: text
    });
  }

  return null;
}

export function parseHidTextBytes(value, options) {
  const bytes = value instanceof DataView
    ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    : value;
  const text = new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
  return parseTextWeightFrame(text, options);
}

export function parseBluetoothWeightMeasurement(value, { profileId, deviceName = null } = {}) {
  if (!(value instanceof DataView) || value.byteLength < 3) {
    return null;
  }

  const flags = value.getUint8(0);
  const imperial = Boolean(flags & 0x01);
  const timestampPresent = Boolean(flags & 0x02);
  const userIdPresent = Boolean(flags & 0x04);
  const bmiAndHeightPresent = Boolean(flags & 0x08);
  const rawWeight = value.getInt16(1, true);
  const kg = imperial ? rawWeight * 0.01 * 0.45359237 : rawWeight * 0.005;
  const stable = true;

  return createReading({
    grams: kg * 1000,
    stable,
    deviceName,
    profileId,
    raw: `wss:${rawWeight}:${flags}`
  });
}

export function parseXiaomiMiScale2Measurement(value, { profileId, deviceName = null } = {}) {
  const view = asDataView(value);
  if (!view || view.byteLength < 13) {
    return null;
  }

  const flags = view.getUint16(0, true);
  const control = view.getUint8(1);
  const stable = Boolean(control & 0x20);
  const weightPresent = Boolean(flags & 0x0400) || view.byteLength === 13;
  if (!stable || !weightPresent) {
    return null;
  }

  let weightOffset = 4;
  if (flags & 0x0002) weightOffset += 7;
  if (flags & 0x0004) weightOffset += 1;
  if (flags & 0x0008) weightOffset += 2;
  if (flags & 0x0010) weightOffset += 2;
  if (flags & 0x0020) weightOffset += 2;
  if (flags & 0x0040) weightOffset += 2;
  if (flags & 0x0080) weightOffset += 2;
  if (flags & 0x0100) weightOffset += 2;
  if (flags & 0x0200) weightOffset += 2;
  if (weightOffset + 2 > view.byteLength) {
    weightOffset = view.byteLength - 2;
  }

  const rawWeight = view.getUint16(weightOffset, true);
  if (rawWeight <= 0) {
    return null;
  }

  return createReading({
    grams: xiaomiWeightGrams(rawWeight, {
      imperial: Boolean(flags & 0x0001),
      catty: Boolean(control & 0x40)
    }),
    stable,
    deviceName,
    profileId,
    raw: `xiaomi-mi-scale2:${hexFromDataView(view)}`
  });
}

export function parseXiaomiMiScaleHistoryMeasurement(value, { profileId, deviceName = null } = {}) {
  const view = asDataView(value);
  if (!view || view.byteLength < 10) {
    return null;
  }

  const status = view.getUint8(0);
  const stable = Boolean(status & 0x20);
  const removed = Boolean(status & 0x80);
  if (!stable || removed) {
    return null;
  }

  const rawWeight = view.getUint16(1, true);
  if (rawWeight <= 0) {
    return null;
  }

  return createReading({
    grams: xiaomiWeightGrams(rawWeight, {
      imperial: Boolean(status & 0x01),
      catty: Boolean(status & 0x10)
    }),
    stable,
    deviceName,
    profileId,
    raw: `xiaomi-history:${hexFromDataView(view)}`
  });
}
