import { parseTextWeightFrame } from '../parsers/weightFrames.js';
import { makeTextDecoder, nordicUartService, nordicUartTxCharacteristic } from '../types.js';

export const nordicUartProfile = {
  id: 'nordic-uart-ascii',
  name: 'Nordic UART ASCII scales',
  status: 'supported',
  models: ['BLE UART / NUS serial bridges', 'Custom BLE scale adapters'],
  capabilities: ['gatt', 'notify', 'ascii-weight-frame'],
  sourceUrl: 'https://developer.nordicsemi.com/nRF5_SDK/nRF51_SDK_v5.x.x/doc/5.2.0/html/a00077.html',
  requestOptions: {
    filters: [{ services: [nordicUartService] }],
    optionalServices: [nordicUartService]
  },
  async connect({ device, emit, onStatus }) {
    const decoder = makeTextDecoder();
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(nordicUartService);
    const tx = await service.getCharacteristic(nordicUartTxCharacteristic);
    let buffer = '';
    tx.addEventListener('characteristicvaluechanged', (event) => {
      buffer += decoder.decode(event.target.value);
      const frames = buffer.split(/\r?\n/);
      buffer = frames.pop() || '';
      frames.forEach((frame) => {
        const reading = parseTextWeightFrame(frame, {
          profileId: this.id,
          deviceName: device.name || this.name
        });
        if (reading) emit(reading);
      });
    });
    await tx.startNotifications();
    onStatus('BLE UART подключен. Ожидание текстовых показаний.', 'success', 'Bluetooth');
    return { server, service, characteristic: tx };
  },
  parse(value, context) {
    return parseTextWeightFrame(value, { profileId: this.id, ...context });
  }
};
