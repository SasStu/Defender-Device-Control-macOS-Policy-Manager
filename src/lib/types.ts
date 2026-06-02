export type Enforcement =
  | { $type: 'allow'; options?: ('disable_audit_allow')[] }
  | { $type: 'deny'; options?: ('disable_audit_deny')[] }
  | { $type: 'auditAllow'; options: ('send_event')[] }
  | { $type: 'auditDeny'; options: ('send_event' | 'show_notification')[] }

export type Clause =
  | { $type: 'primaryId'; value: 'apple_devices' | 'removable_media_devices' | 'bluetooth_devices' | 'portable_devices' }
  | { $type: 'vendorId'; value: string }
  | { $type: 'productId'; value: string }
  | { $type: 'serialNumber'; value: string }
  | { $type: 'mediaSerialNumber'; value: number }
  | { $type: 'mediaProductName'; value: string }
  | { $type: 'mediaApplicationId'; value: string }
  | { $type: 'groupId'; value: string }
  | { $type: 'encryption'; value: 'apfs' }

export type Query =
  | { $type: 'any' | 'or' | 'all' | 'and'; clauses: (Clause | Query)[] }
  | { $type: 'not'; query: Query }

export interface DeviceGroup {
  $type: 'device'
  id: string
  name: string
  query: Query
  __comments?: string
}

export type AccessType =
  | 'download_files_from_device'
  | 'sync_content_to_device'
  | 'backup_device'
  | 'update_device'
  | 'download_photos_from_device'
  | 'send_files_to_device'
  | 'debug'
  | 'read'
  | 'write'
  | 'execute'
  | 'generic_read'
  | 'generic_write'
  | 'generic_execute'

export type Entry = {
  $type: 'appleDevice' | 'removableMedia' | 'bluetoothDevice' | 'portableDevice' | 'generic'
  enforcement: Enforcement
  access: AccessType[]
  id?: string
  __comments?: string
}

export interface Rule {
  id: string
  name: string
  includeGroups?: string[]
  excludeGroups?: string[]
  entries: Entry[]
  __comments?: string
}

export interface PolicySettings {
  features?: {
    appleDevice?: { disable?: boolean }
    removableMedia?: { disable?: boolean }
    bluetoothDevice?: { disable?: boolean }
    portableDevice?: { disable?: boolean }
    genericDevice?: { disable?: boolean }
  }
  global?: {
    defaultEnforcement?: 'allow' | 'deny'
  }
  ux?: {
    navigationTarget?: string
  }
}

export interface Policy {
  groups: DeviceGroup[]
  rules: Rule[]
  settings: PolicySettings
  __comments?: string
}

export interface MobileconfigWrapper {
  payloadDisplayName: string
  payloadOrganization: string
  payloadUUID: string
  payloadIdentifier: string
  payloadScope: string
  payloadRemovable: boolean
  payloadVersion: number
  payloadType: string
  payloadDescription: string
}

export type ValidationSeverity = 'error' | 'warning'

export interface ValidationError {
  severity: ValidationSeverity
  message: string
  path?: string
  scope?: 'groups' | 'rules' | 'settings'
  refId?: string
}
