import type { Policy } from './types'

export function createNewPolicy(): Policy {
  const groupId = crypto.randomUUID()
  const ruleId = crypto.randomUUID()

  return {
    groups: [
      {
        $type: 'device',
        id: groupId,
        name: 'All Removable Media',
        query: {
          $type: 'all',
          clauses: [{ $type: 'primaryId', value: 'removable_media_devices' }],
        },
      },
    ],
    rules: [
      {
        id: ruleId,
        name: 'Block all removable media',
        includeGroups: [groupId],
        entries: [
          {
            $type: 'removableMedia',
            enforcement: { $type: 'deny' },
            access: ['read', 'write', 'execute'],
          },
        ],
      },
    ],
    settings: {
      features: {
        appleDevice: { disable: true },
        removableMedia: { disable: false },
        bluetoothDevice: { disable: true },
        portableDevice: { disable: true },
        genericDevice: { disable: true },
      },
      global: {
        defaultEnforcement: 'deny',
      },
    },
  }
}
