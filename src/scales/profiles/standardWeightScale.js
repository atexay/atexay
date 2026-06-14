import { bluetoothWeightMeasurementCharacteristic, bluetoothWeightScaleService } from '../types.js';
import { parseBluetoothWeightMeasurement } from '../parsers/weightFrames.js';

export const standardWeightScaleProfile = {
  id: 'bluetooth-sig-wss',
  name: 'Bluetooth SIG Weight Scale Service',
  status: 'supported',
  models: ['Any scale exposing WSS 0x181D / 0x2A9D'],
  capabilities: ['gatt', 'notify', 'weight-scale-service'],
  sourceUrl: 'https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/WSS_v1.0.1/out/en/index-en.html',
  requestOptions: {
    filters: [{ services: [bluetoothWeightScaleService] }],
    optionalServices: [bluetoothWeightScaleService]
  },
  async connect({ device, emit, onStatus }) {
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(bluetoothWeightScaleService);
    const characteristic = await service.getCharacteristic(bluetoothWeightMeasurementCharacteristic);
    const handleValue = (event) => {
      const reading = parseBluetoothWeightMeasurement(event.target.value, {
        profileId: this.id,
        deviceName: device.name || this.name
      });
      if (reading) emit(reading);
    };
    characteristic.addEventListener('characteristicvaluechanged', handleValue);
    await characteristic.startNotifications();
    onStatus('Профиль WSS подключен. Ожидание показаний весов.', 'success', 'Bluetooth');
    return { server, service, characteristic };
  },
  parse(value, context) {
    return parseBluetoothWeightMeasurement(value, { profileId: this.id, ...context });
  }
};
