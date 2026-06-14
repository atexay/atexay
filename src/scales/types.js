export const bluetoothWeightScaleService = 0x181d;
export const bluetoothWeightMeasurementCharacteristic = 0x2a9d;
export const bluetoothBodyCompositionService = 0x181b;
export const bluetoothBodyCompositionMeasurementCharacteristic = 0x2a9c;
export const bluetoothCurrentTimeCharacteristic = 0x2a2b;

export const xiaomiMiHistoryCharacteristic = '00002a2f-0000-3512-2118-0009af100700';
export const xiaomiMiConfigService = '00001530-0000-3512-2118-0009af100700';

export const nordicUartService = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const nordicUartRxCharacteristic = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
export const nordicUartTxCharacteristic = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

export const profileStatuses = {
  supported: 'supported',
  experimental: 'experimental',
  limited: 'limited'
};

export function createReading({ grams, stable = true, deviceName = null, profileId, raw = null }) {
  if (!Number.isFinite(grams)) {
    throw new Error('Scale reading does not contain a numeric weight');
  }

  return {
    grams: Math.max(0, Math.round(grams)),
    source: 'Bluetooth',
    stable: Boolean(stable),
    deviceName,
    profileId,
    raw
  };
}

export function makeTextDecoder() {
  return new TextDecoder('utf-8');
}
