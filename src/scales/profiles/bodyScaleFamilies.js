import { parseBluetoothWeightMeasurement } from '../parsers/weightFrames.js';
import { bluetoothWeightScaleService, profileStatuses } from '../types.js';

function bodyScaleProfile({ id, name, models, sourceUrl, namePrefixes, status = profileStatuses.limited }) {
  return {
    id,
    name,
    status,
    models,
    capabilities: ['gatt', 'body-scale-family', 'best-effort'],
    sourceUrl,
    requestOptions: {
      filters: [
        ...namePrefixes.map((namePrefix) => ({ namePrefix })),
        { services: [bluetoothWeightScaleService] }
      ],
      optionalServices: [bluetoothWeightScaleService]
    },
    async connect({ device, emit, onStatus }) {
      const server = await device.gatt.connect();
      try {
        const service = await server.getPrimaryService(bluetoothWeightScaleService);
        const characteristic = await service.getCharacteristic(0x2a9d);
        characteristic.addEventListener('characteristicvaluechanged', (event) => {
          const reading = parseBluetoothWeightMeasurement(event.target.value, {
            profileId: id,
            deviceName: device.name || name
          });
          if (reading) emit(reading);
        });
        await characteristic.startNotifications();
        onStatus(`${name}: подключен стандартный WSS режим.`, 'success', 'Bluetooth');
        return { server, service, characteristic };
      } catch (error) {
        throw new Error(`${name}: публичный профиль найден, но устройство не открыло стандартный WSS (${error.message}).`);
      }
    },
    parse(value, context) {
      return parseBluetoothWeightMeasurement(value, { profileId: id, ...context });
    }
  };
}

const supportedScalesSource = 'https://github.com/oliexdev/openscale/wiki/supported-scales-in-openscale';
const bleScaleSyncSource = 'https://blescalesync.dev/guide/supported-scales';

export const bodyScaleProfiles = [
  bodyScaleProfile({ id: 'xiaomi-mi-scale-v1', name: 'Xiaomi Mi Scale v1', models: ['Xiaomi Mi Scale v1'], namePrefixes: ['MI_SCALE'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'yunmai-mini-premium-se', name: 'Yunmai Mini / Premium / SE', models: ['Yunmai Mini', 'Yunmai Premium', 'Yunmai SE'], namePrefixes: ['YUNMAI', 'Yolanda'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'beurer-bf-family', name: 'Beurer BF family', models: ['Beurer BF700', 'Beurer BF710', 'Beurer BF800'], namePrefixes: ['BF', 'Beurer'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'sanitas-sbf-family', name: 'Sanitas SBF family', models: ['Sanitas SBF70', 'Sanitas SBF75'], namePrefixes: ['SBF', 'Sanitas'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'medisana-bs440-bs444', name: 'Medisana BS440 / BS444', models: ['Medisana BS440', 'Medisana BS444'], namePrefixes: ['BS440', 'BS444', 'Medisana'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'silvercrest-sbf75-sbf77', name: 'SilverCrest SBF75 / SBF77', models: ['SilverCrest SBF75', 'SilverCrest SBF77'], namePrefixes: ['SBF75', 'SBF77'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'runtastic-libra', name: 'Runtastic Libra', models: ['Runtastic Libra'], namePrefixes: ['Libra', 'Runtastic'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'ihealth-hs3', name: 'iHealth HS3', models: ['iHealth HS3'], namePrefixes: ['HS3', 'iHealth'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'renpho-qn-family', name: 'RENPHO / QN family', models: ['RENPHO ES-CS20M', 'QN-Scale'], namePrefixes: ['RENPHO', 'QN-Scale'], sourceUrl: bleScaleSyncSource }),
  bodyScaleProfile({ id: 'easy-home-64050', name: 'Easy Home 64050', models: ['Easy Home 64050'], namePrefixes: ['Easy Home', '64050'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'vigorun-family', name: 'Vigorun scale family', models: ['Vigorun Bluetooth Scale'], namePrefixes: ['Vigorun'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'digoo-dg-s038h', name: 'Digoo DG-S038H', models: ['Digoo DG-S038H'], namePrefixes: ['DG-S038H', 'Digoo'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'excelvan-cf369ble', name: 'Excelvan CF369BLE', models: ['Excelvan CF369BLE'], namePrefixes: ['CF369BLE', 'Excelvan'], sourceUrl: supportedScalesSource }),
  bodyScaleProfile({ id: 'soehnle-family', name: 'Soehnle scale family', models: ['Soehnle Shape Sense Connect', 'Soehnle Web Connect'], namePrefixes: ['Soehnle'], sourceUrl: supportedScalesSource })
];
