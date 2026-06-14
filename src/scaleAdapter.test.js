import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { ScaleAdapter } from './scaleAdapter.js';

function hexDataView(frame) {
  const bytes = Uint8Array.from(frame.split(/\s+/).filter(Boolean).map((byte) => Number.parseInt(byte, 16)));
  return new DataView(bytes.buffer);
}

describe('ScaleAdapter', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('falls back to manual mode when Web Bluetooth is unavailable', async () => {
    const readings = [];
    const statuses = [];
    const adapter = new ScaleAdapter({
      onReading: (reading) => readings.push(reading),
      onStatus: (status) => statuses.push(status)
    });

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {}
    });

    const connected = await adapter.connectBluetooth();

    assert.equal(connected, false);
    assert.equal(readings.at(-1).source, 'ручной ввод');
    assert.match(statuses.at(-1).text, /Bluetooth недоступен/);
  });

  it('uses the selected profile and does not emit demo Bluetooth readings', async () => {
    const readings = [];
    const statuses = [];
    const diagnostics = [];
    const characteristic = {
      addEventListener: mock.fn(),
      startNotifications: mock.fn(async () => {})
    };
    const device = {
      name: 'NUS Scale',
      addEventListener: mock.fn(),
      gatt: {
        connect: mock.fn(async () => ({
          getPrimaryService: mock.fn(async () => ({
            getCharacteristic: mock.fn(async () => characteristic)
          }))
        }))
      }
    };

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        bluetooth: {
          requestDevice: mock.fn(async (options) => {
            assert.deepEqual(options.filters, [{ services: ['6e400001-b5a3-f393-e0a9-e50e24dcca9e'] }]);
            return device;
          })
        }
      }
    });

    const adapter = new ScaleAdapter({
      selectedProfileId: 'nordic-uart-ascii',
      onReading: (reading) => readings.push(reading),
      onStatus: (status) => statuses.push(status),
      onDiagnostics: (diagnostic) => diagnostics.push(diagnostic)
    });

    const connected = await adapter.connectBluetooth();

    assert.equal(connected, true);
    assert.equal(readings.length, 0);
    assert.equal(diagnostics.at(-1).selectedProfileId, 'nordic-uart-ascii');
    assert.match(statuses.at(-1).text, /BLE UART/);
  });

  it('does not request Web Bluetooth devices for blocklisted HID profiles', async () => {
    const readings = [];
    const statuses = [];
    const diagnostics = [];
    const requestDevice = mock.fn(async () => {
      assert.fail('requestDevice should not be called for Web Bluetooth blocklisted profiles');
    });

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        bluetooth: { requestDevice }
      }
    });

    const adapter = new ScaleAdapter({
      selectedProfileId: 'and-ad8541-hogp',
      onReading: (reading) => readings.push(reading),
      onStatus: (status) => statuses.push(status),
      onDiagnostics: (diagnostic) => diagnostics.push(diagnostic)
    });

    const connected = await adapter.connectBluetooth();

    assert.equal(connected, false);
    assert.equal(requestDevice.mock.callCount(), 0);
    assert.equal(readings.at(-1).source, 'ручной ввод');
    assert.match(statuses.at(-1).text, /недоступен через Web Bluetooth/);
    assert.match(diagnostics.at(-1).lastError, /blocklist/);
  });

  it('emits emulator readings as a supported source', () => {
    const readings = [];
    const adapter = new ScaleAdapter({
      onReading: (reading) => readings.push(reading),
      onStatus: () => {}
    });

    adapter.emulate();

    assert.equal(readings.at(-1).source, 'эмулятор');
    assert.equal(readings.at(-1).stable, true);
    assert.equal(readings.at(-1).deviceName, 'Эмулятор');
  });

  it('connects Xiaomi Mi Smart Scale 2 through Body Composition notifications', async () => {
    const readings = [];
    const statuses = [];
    const diagnostics = [];
    let bodyCompositionListener = null;
    const bodyCompositionCharacteristic = {
      addEventListener: mock.fn((_event, listener) => {
        bodyCompositionListener = listener;
      }),
      startNotifications: mock.fn(async () => {})
    };
    const bodyCompositionService = {
      getCharacteristic: mock.fn(async (uuid) => {
        if (uuid === 0x2a9c) return bodyCompositionCharacteristic;
        if (uuid === '00002a2f-0000-3512-2118-0009af100700') {
          throw new Error('history absent');
        }
        assert.fail(`unexpected characteristic ${uuid}`);
      })
    };
    const server = {
      getPrimaryService: mock.fn(async (uuid) => {
        if (uuid === 0x181b) return bodyCompositionService;
        throw new Error(`unexpected service ${uuid}`);
      })
    };
    const device = {
      name: 'MI SCALE2',
      addEventListener: mock.fn(),
      gatt: {
        connect: mock.fn(async () => server)
      }
    };

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        bluetooth: {
          requestDevice: mock.fn(async (options) => {
            assert.ok(options.filters.some((filter) => filter.namePrefix === 'MI SCALE2'));
            assert.ok(options.optionalServices.includes(0x181b));
            assert.ok(options.optionalServices.includes(0x181d));
            assert.ok(options.optionalServices.includes('00001530-0000-3512-2118-0009af100700'));
            return device;
          })
        }
      }
    });

    const adapter = new ScaleAdapter({
      selectedProfileId: 'xiaomi-mi-smart-scale-2',
      onReading: (reading) => readings.push(reading),
      onStatus: (status) => statuses.push(status),
      onDiagnostics: (diagnostic) => diagnostics.push(diagnostic)
    });

    const connected = await adapter.connectBluetooth();
    assert.equal(connected, true);
    bodyCompositionListener({
      target: {
        value: hexDataView('02 A4 B2 07 02 13 06 33 35 FD FF EC 09')
      }
    });

    assert.equal(readings.at(-1).grams, 12700);
    assert.equal(readings.at(-1).profileId, 'xiaomi-mi-smart-scale-2');
    assert.equal(diagnostics.at(-1).lastServiceUuid, '0x181b');
    assert.equal(diagnostics.at(-1).lastCharacteristicUuid, '0x2a9c');
    assert.match(statuses.at(-1).text, /Xiaomi Mi Smart Scale 2/);
  });
});
