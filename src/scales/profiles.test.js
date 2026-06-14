import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getAutoRequestOptions, hasWebBluetoothBlocklistedUuid, scaleProfiles } from './profiles/index.js';

describe('scale profile registry', () => {
  it('contains at least 15 public profiles with source URLs and handlers', () => {
    assert.ok(scaleProfiles.length >= 15);
    const ids = new Set();
    scaleProfiles.forEach((profile) => {
      assert.equal(typeof profile.id, 'string');
      assert.equal(ids.has(profile.id), false, `duplicate profile id: ${profile.id}`);
      ids.add(profile.id);
      assert.equal(typeof profile.name, 'string');
      assert.ok(Array.isArray(profile.models));
      assert.ok(profile.models.length > 0);
      assert.ok(profile.requestOptions);
      assert.ok(profile.sourceUrl.startsWith('https://'));
      assert.equal(typeof profile.connect, 'function');
      assert.equal(typeof profile.parse, 'function');
    });
  });

  it('does not include Web Bluetooth blocklisted HID services in auto request options', () => {
    const options = getAutoRequestOptions();
    const filterServices = options.filters.flatMap((filter) => filter.services || []);

    assert.equal(filterServices.includes(0x1812), false);
    assert.equal(options.optionalServices.includes(0x1812), false);
    assert.ok(filterServices.includes(0x181d));
  });

  it('detects short and full Web Bluetooth blocklisted service UUIDs', () => {
    assert.equal(hasWebBluetoothBlocklistedUuid({
      filters: [{ services: [0x1812] }]
    }), true);
    assert.equal(hasWebBluetoothBlocklistedUuid({
      optionalServices: ['00001812-0000-1000-8000-00805f9b34fb']
    }), true);
    assert.equal(hasWebBluetoothBlocklistedUuid({
      filters: [{ services: [0x181d] }]
    }), false);
  });
});
