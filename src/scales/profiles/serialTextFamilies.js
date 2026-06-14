import { parseTextWeightFrame } from '../parsers/weightFrames.js';
import { nordicUartService } from '../types.js';

function serialBridgeProfile({ id, name, models, sourceUrl, status = 'experimental' }) {
  return {
    id,
    name,
    status,
    models,
    capabilities: ['serial-text', 'ble-bridge', 'ascii-weight-frame'],
    sourceUrl,
    requestOptions: {
      filters: models.slice(0, 2).map((model) => ({ namePrefix: model.split(' ')[0] })),
      optionalServices: [nordicUartService]
    },
    async connect() {
      throw new Error(`${name}: требуется BLE-UART/serial bridge profile с известной характеристикой передачи данных.`);
    },
    parse(value, context) {
      return parseTextWeightFrame(value, { profileId: id, ...context });
    }
  };
}

export const serialTextProfiles = [
  serialBridgeProfile({
    id: 'mettler-toledo-sics-ble-bridge',
    name: 'METTLER TOLEDO MT-SICS over BLE bridge',
    models: ['METTLER TOLEDO', 'MT-SICS'],
    sourceUrl: 'https://www.mt.com/us/en/home/library/operating-instructions/industrial-scales/OprInstrMTSICS.html'
  }),
  serialBridgeProfile({
    id: 'ohaus-command-ble-bridge',
    name: 'OHAUS command protocol over BLE bridge',
    models: ['OHAUS', 'Defender'],
    sourceUrl: 'https://www.scalesplus.com/content/Ohaus%20Manuals/Scales%20Bases/Defender_5000_Indicator_Manual.pdf'
  })
];
