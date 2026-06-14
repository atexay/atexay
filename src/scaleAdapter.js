import {
  autoScaleProfileId,
  canRequestProfileWithWebBluetooth,
  findCompatibleProfile,
  getAutoRequestOptions,
  getScaleProfile
} from './scales/profiles/index.js';

export class ScaleAdapter {
  constructor({ onReading, onStatus, onDiagnostics, selectedProfileId = autoScaleProfileId }) {
    this.onReading = onReading;
    this.onStatus = onStatus;
    this.onDiagnostics = onDiagnostics || (() => {});
    this.selectedProfileId = selectedProfileId;
    this.device = null;
    this.connection = null;
    this.lastReading = {
      grams: 850,
      units: 1,
      source: 'эмулятор',
      stable: true,
      deviceName: 'Эмулятор',
      profileId: 'emulator'
    };
    this.updateDiagnostics({ selectedProfileId, webBluetooth: this.supportsBluetooth() });
  }

  emit(reading) {
    this.lastReading = {
      ...this.lastReading,
      ...reading
    };
    this.onReading(this.lastReading);
  }

  status(text, tone = 'neutral', mode = this.lastReading.source) {
    this.onStatus({ text, tone, mode });
  }

  updateDiagnostics(partial) {
    this.onDiagnostics({
      selectedProfileId: this.selectedProfileId,
      connectedDeviceName: this.device?.name || null,
      webBluetooth: this.supportsBluetooth(),
      secureContext: this.isSecureContext(),
      lastError: null,
      ...partial
    });
  }

  setProfileId(profileId) {
    this.selectedProfileId = profileId || autoScaleProfileId;
    this.updateDiagnostics({ selectedProfileId: this.selectedProfileId });
  }

  supportsBluetooth() {
    return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth?.requestDevice);
  }

  isSecureContext() {
    return typeof window === 'undefined' ? null : Boolean(window.isSecureContext);
  }

  async connectBluetooth() {
    if (!this.supportsBluetooth()) {
      this.updateDiagnostics({ lastError: 'Web Bluetooth API unavailable' });
      this.manual('Bluetooth недоступен. Откройте приложение в Chrome/Edge через localhost или HTTPS; можно продолжить вручную.');
      return false;
    }

    try {
      const explicitProfile = getScaleProfile(this.selectedProfileId);
      if (explicitProfile && !canRequestProfileWithWebBluetooth(explicitProfile)) {
        const message = `${explicitProfile.name}: профиль недоступен через Web Bluetooth из-за GATT blocklist браузера. Выберите другой профиль или ручной ввод.`;
        this.updateDiagnostics({
          connectedProfileId: null,
          lastError: `${explicitProfile.id}: Web Bluetooth blocklist`
        });
        this.manual(message);
        return false;
      }

      const requestOptions = explicitProfile?.requestOptions || getAutoRequestOptions();
      this.status('Поиск весов...', 'progress', 'Bluetooth');
      this.device = await navigator.bluetooth.requestDevice(requestOptions);
      this.device.addEventListener('gattserverdisconnected', () => {
        this.manual('Соединение потеряно. Доступен ручной ввод.');
      });

      const profile = explicitProfile || findCompatibleProfile(this.device, this.selectedProfileId);
      this.connection = await profile.connect({
        device: this.device,
        emit: (reading) => this.emit(reading),
        onStatus: (text, tone, mode) => this.status(text, tone, mode),
        onDiagnostics: (partial) => this.updateDiagnostics(partial)
      });
      this.updateDiagnostics({
        selectedProfileId: profile.id,
        connectedProfileId: profile.id,
        connectedDeviceName: this.device.name || profile.name,
        lastError: null
      });
      return true;
    } catch (error) {
      this.updateDiagnostics({ lastError: error.message });
      this.manual(error.name === 'NotFoundError'
        ? 'Устройство не выбрано. Можно продолжить вручную.'
        : 'Не удалось подключить весы. Можно продолжить вручную.');
      return false;
    }
  }

  manual(message = 'Ручной ввод активен.') {
    this.emit({
      source: 'ручной ввод',
      stable: true,
      deviceName: null,
      profileId: 'manual'
    });
    this.status(message, 'warning', 'ручной ввод');
  }

  emulate() {
    const next = this.lastReading.grams >= 1250 ? 850 : this.lastReading.grams + 100;
    this.emit({
      grams: next,
      source: 'эмулятор',
      stable: true,
      deviceName: 'Эмулятор',
      profileId: 'emulator'
    });
    this.status('Эмулятор обновил показание.', 'success', 'эмулятор');
  }
}
