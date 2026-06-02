import type { Policy, MobileconfigWrapper } from './types'

export function defaultWrapper(): MobileconfigWrapper {
  return {
    payloadDisplayName: 'macOS Device Control',
    payloadOrganization: 'Your Organization',
    payloadUUID: crypto.randomUUID().toUpperCase(),
    payloadIdentifier: `com.example.devicecontrol.${crypto.randomUUID().slice(0, 8)}`,
    payloadScope: 'System',
    payloadRemovable: false,
    payloadVersion: 1,
    payloadType: 'com.microsoft.wdav',
    payloadDescription: 'Device Control policy for Microsoft Defender for Endpoint on macOS',
  }
}

export function sampleData(): { policy: Policy; wrapper: MobileconfigWrapper } {
  const gAllMedia  = crypto.randomUUID()
  const gEncUSB    = crypto.randomUUID()
  const gVendors   = crypto.randomUUID()
  const gApple     = crypto.randomUUID()
  const gExec      = crypto.randomUUID()
  const gBluetooth = crypto.randomUUID()

  const policy: Policy = {
    __comments: 'Managed baseline — macOS removable media control',
    groups: [
      { $type: 'device', id: gAllMedia, name: 'All Removable Media',
        query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'removable_media_devices' }] } },
      { $type: 'device', id: gEncUSB, name: 'APFS-Encrypted Removable Media',
        query: { $type: 'all', clauses: [
          { $type: 'primaryId', value: 'removable_media_devices' },
          { $type: 'encryption', value: 'apfs' },
        ] } },
      { $type: 'device', id: gVendors, name: 'Sanctioned Vendor Drives',
        query: { $type: 'any', clauses: [
          { $type: 'vendorId', value: '0951' },
          { $type: 'vendorId', value: '0781' },
        ] } },
      { $type: 'device', id: gApple, name: 'Apple Mobile Devices',
        query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'apple_devices' }] } },
      { $type: 'device', id: gExec, name: 'Executive Exception Devices',
        query: { $type: 'any', clauses: [
          { $type: 'serialNumber', value: 'NXP2K4LLM9' },
          { $type: 'serialNumber', value: 'C02FK13QML87' },
        ] } },
      { $type: 'device', id: gBluetooth, name: 'Bluetooth Peripherals',
        query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'bluetooth_devices' }] } },
    ],
    rules: [
      { id: crypto.randomUUID(), name: 'Block unencrypted USB storage',
        includeGroups: [gAllMedia], excludeGroups: [gEncUSB, gExec],
        entries: [{ $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'auditDeny', options: ['send_event', 'show_notification'] }, access: ['read', 'write', 'execute'] }] },
      { id: crypto.randomUUID(), name: 'Allow approved encrypted drives',
        includeGroups: [gEncUSB], excludeGroups: [],
        entries: [
          { $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'allow' }, access: ['read', 'write'] },
          { $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'auditDeny', options: ['send_event'] }, access: ['execute'] },
        ] },
      { id: crypto.randomUUID(), name: 'Audit Apple device sync & backup',
        includeGroups: [gApple],
        entries: [{ $type: 'appleDevice', id: crypto.randomUUID(), enforcement: { $type: 'auditAllow', options: ['send_event'] }, access: ['sync_content_to_device', 'backup_device', 'download_photos_from_device'] }] },
      { id: crypto.randomUUID(), name: 'Block Bluetooth file transfer',
        includeGroups: [gBluetooth],
        entries: [{ $type: 'bluetoothDevice', id: crypto.randomUUID(), enforcement: { $type: 'deny' }, access: ['download_files_from_device', 'send_files_to_device'] }] },
    ],
    settings: {
      features: {
        appleDevice: { disable: false }, removableMedia: { disable: false },
        bluetoothDevice: { disable: false }, portableDevice: { disable: true }, genericDevice: { disable: true },
      },
      global: { defaultEnforcement: 'deny' },
      ux: { navigationTarget: 'https://intranet.example.com/it/device-policy' },
    },
  }
  const wrapper = defaultWrapper()
  wrapper.payloadDisplayName = 'macOS Device Control (Managed Baseline)'
  return { policy, wrapper }
}
