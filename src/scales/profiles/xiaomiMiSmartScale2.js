import {
  bluetoothBodyCompositionMeasurementCharacteristic,
  bluetoothBodyCompositionService,
  bluetoothWeightMeasurementCharacteristic,
  bluetoothWeightScaleService,
  profileStatuses,
  xiaomiMiConfigService,
  xiaomiMiHistoryCharacteristic
} from '../types.js';
import {
  parseBluetoothWeightMeasurement,
  parseXiaomiMiScale2Measurement,
  parseXiaomiMiScaleHistoryMeasurement
} from '../parsers/weightFrames.js';

const sourceUrl = 'https://github.com/oliexdev/openScale/wiki/Xiaomi-Bluetooth-Mi-Scale';

function formatUuid(uuid) {
  return typeof uuid === 'number' ? `0x${uuid.toString(16)}` : uuid.toLowerCase();
}

async function trySubscribe({ server, serviceUuid, characteristicUuid, parser, context, emit, onDiagnostics }) {
  const service = await server.getPrimaryService(serviceUuid);
  const characteristic = await service.getCharacteristic(characteristicUuid);
  const serviceLabel = formatUuid(serviceUuid);
  const characteristicLabel = formatUuid(characteristicUuid);

  characteristic.addEventListener('characteristicvaluechanged', (event) => {
    const reading = parser(event.target.value, context);
    onDiagnostics?.({
      connectedProfileId: context.profileId,
      lastServiceUuid: serviceLabel,
      lastCharacteristicUuid: characteristicLabel,
      lastRawFrame: reading?.raw || null
    });
    if (reading) {
      emit(reading);
    }
  });
  await characteristic.startNotifications();
  onDiagnostics?.({
    connectedProfileId: context.profileId,
    lastServiceUuid: serviceLabel,
    lastCharacteristicUuid: characteristicLabel
  });
  return { service, characteristic };
}

function createXiaomiMiSmartScale2Profile({ id, name, status = profileStatuses.supported }) {
  return {
    id,
    name,
    status,
    models: ['Xiaomi Mi Smart Scale 2', 'MI SCALE2', 'XMTZC04HM', 'Xiaomi Mi Scale v2'],
    capabilities: ['gatt', 'xiaomi-mi-scale', 'body-composition-service', 'history-fallback'],
    sourceUrl,
    requestOptions: {
      filters: [
        { namePrefix: 'MI SCALE2' },
        { namePrefix: 'XMTZC04HM' },
        { namePrefix: 'MIBCS' },
        { namePrefix: 'MIBFS' },
        { services: [bluetoothBodyCompositionService] }
      ],
      optionalServices: [
        bluetoothBodyCompositionService,
        bluetoothWeightScaleService,
        xiaomiMiConfigService
      ]
    },
    async connect({ device, emit, onStatus, onDiagnostics }) {
      const server = await device.gatt.connect();
      const context = {
        profileId: id,
        deviceName: device.name || name
      };
      const subscriptions = [];
      let bodyCompositionError = null;

      try {
        subscriptions.push(await trySubscribe({
          server,
          serviceUuid: bluetoothBodyCompositionService,
          characteristicUuid: bluetoothBodyCompositionMeasurementCharacteristic,
          parser: parseXiaomiMiScale2Measurement,
          context,
          emit,
          onDiagnostics
        }));
        onStatus(`${name}: подключен Body Composition 0x181B/0x2A9C.`, 'success', 'Bluetooth');
      } catch (error) {
        bodyCompositionError = error;
      }

      if (subscriptions.length) {
        try {
          subscriptions.push(await trySubscribe({
            server,
            serviceUuid: bluetoothBodyCompositionService,
            characteristicUuid: xiaomiMiHistoryCharacteristic,
            parser: parseXiaomiMiScaleHistoryMeasurement,
            context,
            emit,
            onDiagnostics
          }));
        } catch (_error) {
          // Live 0x2A9C notifications are enough for the target flow; history is a best-effort fallback.
        }
        return { server, subscriptions };
      }

      try {
        subscriptions.push(await trySubscribe({
          server,
          serviceUuid: bluetoothWeightScaleService,
          characteristicUuid: bluetoothWeightMeasurementCharacteristic,
          parser: parseBluetoothWeightMeasurement,
          context,
          emit,
          onDiagnostics
        }));
        onStatus(`${name}: подключен fallback WSS 0x181D/0x2A9D.`, 'success', 'Bluetooth');
        return { server, subscriptions };
      } catch (error) {
        throw new Error(`${name}: не удалось открыть 0x181B/0x2A9C или WSS fallback (${bodyCompositionError?.message || error.message}).`);
      }
    },
    parse(value, context) {
      return parseXiaomiMiScale2Measurement(value, { profileId: id, ...context })
        || parseXiaomiMiScaleHistoryMeasurement(value, { profileId: id, ...context })
        || parseBluetoothWeightMeasurement(value, { profileId: id, ...context });
    }
  };
}

export const xiaomiMiSmartScale2Profile = createXiaomiMiSmartScale2Profile({
  id: 'xiaomi-mi-smart-scale-2',
  name: 'Xiaomi Mi Smart Scale 2'
});

export const xiaomiMiScaleV2CompatibilityProfile = createXiaomiMiSmartScale2Profile({
  id: 'xiaomi-mi-scale-v2',
  name: 'Xiaomi Mi Scale v2 / Body Composition',
  status: profileStatuses.limited
});

export const xiaomiMiScaleProfiles = [
  xiaomiMiSmartScale2Profile,
  xiaomiMiScaleV2CompatibilityProfile
];
