import { bodyScaleProfiles } from './bodyScaleFamilies.js';
import { andHidProfile } from './hidText.js';
import { nordicUartProfile } from './nordicUart.js';
import { serialTextProfiles } from './serialTextFamilies.js';
import { standardWeightScaleProfile } from './standardWeightScale.js';
import { xiaomiMiScaleProfiles } from './xiaomiMiSmartScale2.js';

export const autoScaleProfileId = 'auto';

const bluetoothBaseUuidSuffix = '-0000-1000-8000-00805f9b34fb';
const webBluetoothBlocklistedServiceUuids = new Set([
  '00001812-0000-1000-8000-00805f9b34fb',
  '00001530-1212-efde-1523-785feabcd123',
  'f000ffc0-0451-4000-b000-000000000000',
  '00060000-0000-1000-8000-00805f9b34fb',
  '0000fffd-0000-1000-8000-00805f9b34fb',
  '0000fff9-0000-1000-8000-00805f9b34fb',
  '0000fde2-0000-1000-8000-00805f9b34fb',
  'human_interface_device'
]);

export const scaleProfiles = [
  standardWeightScaleProfile,
  nordicUartProfile,
  andHidProfile,
  ...serialTextProfiles,
  ...xiaomiMiScaleProfiles,
  ...bodyScaleProfiles
];

export function getScaleProfile(profileId) {
  if (!profileId || profileId === autoScaleProfileId) {
    return null;
  }
  return scaleProfiles.find((profile) => profile.id === profileId) || null;
}

function normalizeServiceUuid(service) {
  if (typeof service === 'number') {
    return `${service.toString(16).padStart(8, '0')}${bluetoothBaseUuidSuffix}`;
  }

  return String(service).toLowerCase();
}

function hasBlocklistedService(services = []) {
  return services.some((service) => webBluetoothBlocklistedServiceUuids.has(normalizeServiceUuid(service)));
}

export function hasWebBluetoothBlocklistedUuid(requestOptions = {}) {
  return Boolean(
    requestOptions.filters?.some((filter) => hasBlocklistedService(filter.services))
    || hasBlocklistedService(requestOptions.optionalServices)
  );
}

export function canRequestProfileWithWebBluetooth(profile) {
  return Boolean(
    profile?.requestOptions
    && profile.webBluetoothSupported !== false
    && !hasWebBluetoothBlocklistedUuid(profile.requestOptions)
  );
}

export function getAutoRequestOptions() {
  const optionalServices = new Set();
  const filters = [];

  scaleProfiles.forEach((profile) => {
    if (!canRequestProfileWithWebBluetooth(profile)) {
      return;
    }

    profile.requestOptions?.optionalServices?.forEach((service) => optionalServices.add(service));
    profile.requestOptions?.filters?.forEach((filter) => filters.push(filter));
  });

  return {
    filters,
    optionalServices: [...optionalServices]
  };
}

export function findCompatibleProfile(device, preferredProfileId) {
  const preferred = getScaleProfile(preferredProfileId);
  if (preferred) {
    return preferred;
  }

  const name = device?.name || '';
  return scaleProfiles.find((profile) =>
    canRequestProfileWithWebBluetooth(profile) &&
    profile.requestOptions?.filters?.some((filter) =>
      filter.namePrefix && name.toLowerCase().startsWith(filter.namePrefix.toLowerCase())
    )
  ) || standardWeightScaleProfile;
}
