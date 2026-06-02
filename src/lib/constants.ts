export const HEX4_RE = /^[a-fA-F0-9]{4}$/

export const PRIMARY_IDS = [
  { value: 'apple_devices',           label: 'Apple devices'     },
  { value: 'removable_media_devices', label: 'Removable media'   },
  { value: 'bluetooth_devices',       label: 'Bluetooth devices' },
  { value: 'portable_devices',        label: 'Portable devices'  },
] as const

export type PrimaryIdValue = (typeof PRIMARY_IDS)[number]['value']

export const CLAUSE_TYPES = [
  { type: 'primaryId',          label: 'Device family',        hint: 'Top-level device category',  valueKind: 'enum'     as const, enumKey: 'primaryId',  schema: true  },
  { type: 'vendorId',           label: 'Vendor ID',            hint: '4-digit hex, e.g. 0781',     valueKind: 'hex4'     as const, enumKey: undefined,    schema: true  },
  { type: 'productId',          label: 'Product ID',           hint: '4-digit hex, e.g. 5583',     valueKind: 'hex4'     as const, enumKey: undefined,    schema: true  },
  { type: 'serialNumber',       label: 'Serial number',        hint: 'Exact device serial',        valueKind: 'string'   as const, enumKey: undefined,    schema: true  },
  { type: 'encryption',         label: 'Encryption',           hint: 'Filesystem encryption',      valueKind: 'enum'     as const, enumKey: 'encryption', schema: true  },
  { type: 'groupId',            label: 'Member of group',      hint: 'Reference another group',    valueKind: 'groupRef' as const, enumKey: undefined,    schema: true  },
  { type: 'mediaSerialNumber',  label: 'Media serial number',  hint: 'Numeric media serial',       valueKind: 'number'   as const, enumKey: undefined,    schema: false },
  { type: 'mediaProductName',   label: 'Media product name',   hint: 'Reported product name',      valueKind: 'string'   as const, enumKey: undefined,    schema: false },
  { type: 'mediaApplicationId', label: 'Media application ID', hint: 'Reported app identifier',    valueKind: 'string'   as const, enumKey: undefined,    schema: false },
]

export const ENUM_VALUES: Record<string, { value: string; label: string }[]> = {
  primaryId:  PRIMARY_IDS as unknown as { value: string; label: string }[],
  encryption: [{ value: 'apfs', label: 'APFS encrypted' }],
}

export const ENTRY_CATEGORIES = [
  { type: 'removableMedia',  label: 'Removable media',  short: 'USB / SD storage',  access: ['read', 'write', 'execute'] },
  { type: 'appleDevice',     label: 'Apple device',     short: 'iPhone / iPad',     access: ['download_files_from_device', 'sync_content_to_device', 'backup_device', 'update_device', 'download_photos_from_device'] },
  { type: 'portableDevice',  label: 'Portable device',  short: 'MTP / cameras',     access: ['download_files_from_device', 'send_files_to_device', 'download_photos_from_device', 'debug'] },
  { type: 'bluetoothDevice', label: 'Bluetooth device', short: 'BT peripherals',    access: ['download_files_from_device', 'send_files_to_device'] },
  { type: 'generic',         label: 'Generic',          short: 'Fallback category', access: ['generic_read', 'generic_write', 'generic_execute'] },
]

export const ENFORCEMENTS = [
  { type: 'allow',      label: 'Allow',         tone: 'allow', optionsEnum: ['disable_audit_allow'],               optionsRequired: false },
  { type: 'deny',       label: 'Deny',          tone: 'deny',  optionsEnum: ['disable_audit_deny'],                optionsRequired: false },
  { type: 'auditAllow', label: 'Audit + Allow',  tone: 'audit', optionsEnum: ['send_event'],                       optionsRequired: true  },
  { type: 'auditDeny',  label: 'Audit + Deny',   tone: 'audit', optionsEnum: ['send_event', 'show_notification'],  optionsRequired: true  },
]

export const FEATURE_KEYS = [
  { key: 'appleDevice',     label: 'Apple devices'     },
  { key: 'removableMedia',  label: 'Removable media'   },
  { key: 'bluetoothDevice', label: 'Bluetooth devices' },
  { key: 'portableDevice',  label: 'Portable devices'  },
  { key: 'genericDevice',   label: 'Generic devices'   },
]

export function accessLabel(a: string): string {
  return a.replace(/_/g, ' ')
}

export function shortId(id: string): string {
  return id.length > 12 ? id.slice(0, 8) + '…' : id
}

export function ruleSummary(
  rule: { includeGroups?: string[]; excludeGroups?: string[] },
  groups: { id: string; name: string }[]
): string {
  const groupName = (id: string) => groups.find(g => g.id === id)?.name ?? shortId(id)
  const inc = (rule.includeGroups ?? []).map(groupName)
  const exc = (rule.excludeGroups ?? []).map(groupName)
  let s = inc.length ? `Applies to devices in ${inc.join(' AND ')}` : 'Applies to all devices'
  if (exc.length) s += `, except ${exc.join(' or ')}`
  return s
}

export const CAT_ICON: Record<string, string> = {
  removableMedia: 'usb', appleDevice: 'apple', portableDevice: 'device',
  bluetoothDevice: 'bluetooth', generic: 'cube',
}

export const PRIMARY_ICON: Record<string, string> = {
  removable_media_devices: 'usb', apple_devices: 'apple',
  bluetooth_devices: 'bluetooth', portable_devices: 'device',
}
