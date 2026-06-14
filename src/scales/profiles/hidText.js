import { parseHidTextBytes, parseTextWeightFrame } from '../parsers/weightFrames.js';

const hidService = 0x1812;
const hidReportCharacteristic = 0x2a4d;

export const andHidProfile = {
  id: 'and-ad8541-hogp',
  name: 'A&D AD-8541-SCALE HID text mode',
  status: 'experimental',
  models: ['A&D AD-8541-SCALE', 'A&D balances using HID-over-GATT keyboard output'],
  capabilities: ['gatt', 'hid-over-gatt', 'text-weight-frame'],
  sourceUrl: 'https://www.aandd.jp/products/manual/balances/ad8541-scale.pdf',
  webBluetoothSupported: false,
  webBluetoothBlockReason: 'HID service 0x1812 is blocklisted by Web Bluetooth.',
  requestOptions: {
    filters: [{ namePrefix: 'A&D' }, { namePrefix: 'AD-' }]
  },
  async connect({ device, emit, onStatus }) {
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(hidService);
    const report = await service.getCharacteristic(hidReportCharacteristic);
    report.addEventListener('characteristicvaluechanged', (event) => {
      const reading = parseHidTextBytes(event.target.value, {
        profileId: this.id,
        deviceName: device.name || this.name
      });
      if (reading) emit(reading);
    });
    await report.startNotifications();
    onStatus('HID-профиль A&D подключен. Ожидание текстового веса.', 'success', 'Bluetooth');
    return { server, service, characteristic: report };
  },
  parse(value, context) {
    return parseTextWeightFrame(value, { profileId: this.id, ...context });
  }
};
