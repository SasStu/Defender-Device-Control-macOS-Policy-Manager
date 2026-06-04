/* ============================================================
   lib.js — Policy data engine (ported from the codebase's TS lib)
   Plain JS, attached to window.PG. No build step.
   ============================================================ */
(function () {
  'use strict';

  const UUID_RE = /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/;
  const HEX4_RE = /^[a-fA-F0-9]{4}$/;

  function uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  /* ---------- Schema-derived metadata (drives the form helpers) ---------- */

  const PRIMARY_IDS = [
    { value: 'apple_devices', label: 'Apple devices' },
    { value: 'removable_media_devices', label: 'Removable media' },
    { value: 'bluetooth_devices', label: 'Bluetooth devices' },
    { value: 'portable_devices', label: 'Portable devices' },
  ];

  const CLAUSE_TYPES = [
    { type: 'primaryId', label: 'Device family', hint: 'Top-level device category', valueKind: 'enum', enumKey: 'primaryId', schema: true },
    { type: 'vendorId', label: 'Vendor ID', hint: '4-digit hex, e.g. 0781', valueKind: 'hex4', schema: true },
    { type: 'productId', label: 'Product ID', hint: '4-digit hex, e.g. 5583', valueKind: 'hex4', schema: true },
    { type: 'serialNumber', label: 'Serial number', hint: 'Exact device serial', valueKind: 'string', schema: true },
    { type: 'encryption', label: 'Encryption', hint: 'Filesystem encryption', valueKind: 'enum', enumKey: 'encryption', schema: true },
    { type: 'groupId', label: 'Member of group', hint: 'Reference another group', valueKind: 'groupRef', schema: true },
    { type: 'mediaSerialNumber', label: 'Media serial number', hint: 'Numeric media serial', valueKind: 'number', schema: false },
    { type: 'mediaProductName', label: 'Media product name', hint: 'Reported product name', valueKind: 'string', schema: false },
    { type: 'mediaApplicationId', label: 'Media application ID', hint: 'Reported app identifier', valueKind: 'string', schema: false },
  ];

  const ENUM_VALUES = {
    primaryId: PRIMARY_IDS,
    encryption: [{ value: 'apfs', label: 'APFS encrypted' }],
  };

  const BINARY_OPS = [
    { value: 'all', label: 'ALL', desc: 'Every condition must match (AND)' },
    { value: 'and', label: 'AND', desc: 'Every condition must match' },
    { value: 'any', label: 'ANY', desc: 'At least one condition matches (OR)' },
    { value: 'or', label: 'OR', desc: 'At least one condition matches' },
  ];

  // Category → access types (exact, from schema)
  const ENTRY_CATEGORIES = [
    {
      type: 'removableMedia', label: 'Removable media', short: 'USB / SD storage',
      access: ['read', 'write', 'execute'],
    },
    {
      type: 'appleDevice', label: 'Apple device', short: 'iPhone / iPad',
      access: ['download_files_from_device', 'sync_content_to_device', 'backup_device', 'update_device', 'download_photos_from_device'],
    },
    {
      type: 'portableDevice', label: 'Portable device', short: 'MTP / cameras',
      access: ['download_files_from_device', 'send_files_to_device', 'download_photos_from_device', 'debug'],
    },
    {
      type: 'bluetoothDevice', label: 'Bluetooth device', short: 'BT peripherals',
      access: ['download_files_from_device', 'send_files_to_device'],
    },
    {
      type: 'generic', label: 'Generic', short: 'Fallback category',
      access: ['generic_read', 'generic_write', 'generic_execute'],
    },
  ];

  function accessLabel(a) {
    return a.replace(/_/g, ' ').replace(/\bfrom device\b/, 'from device');
  }

  // Enforcement metadata
  const ENFORCEMENTS = [
    { type: 'allow', label: 'Allow', tone: 'allow', optionsEnum: ['disable_audit_allow'], optionsRequired: false },
    { type: 'deny', label: 'Deny', tone: 'deny', optionsEnum: ['disable_audit_deny'], optionsRequired: false },
    { type: 'auditAllow', label: 'Audit + Allow', tone: 'audit', optionsEnum: ['send_event'], optionsRequired: true },
    { type: 'auditDeny', label: 'Audit + Deny', tone: 'audit', optionsEnum: ['send_event', 'show_notification'], optionsRequired: true },
  ];

  const FEATURE_KEYS = [
    { key: 'appleDevice', label: 'Apple devices' },
    { key: 'removableMedia', label: 'Removable media' },
    { key: 'bluetoothDevice', label: 'Bluetooth devices' },
    { key: 'portableDevice', label: 'Portable devices' },
    { key: 'genericDevice', label: 'Generic devices' },
  ];

  /* ---------------------- createNewPolicy ---------------------- */
  function createNewPolicy() {
    const groupId = uuid();
    const ruleId = uuid();
    return {
      groups: [{
        $type: 'device', id: groupId, name: 'All Removable Media',
        query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'removable_media_devices' }] },
      }],
      rules: [{
        id: ruleId, name: 'Block all removable media', includeGroups: [groupId],
        entries: [{ $type: 'removableMedia', enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] }],
      }],
      settings: {
        features: {
          appleDevice: { disable: true }, removableMedia: { disable: false },
          bluetoothDevice: { disable: true }, portableDevice: { disable: true }, genericDevice: { disable: true },
        },
        global: { defaultEnforcement: 'deny' },
      },
    };
  }

  function defaultWrapper() {
    return {
      payloadDisplayName: 'macOS Device Control',
      payloadOrganization: 'Your Organization',
      payloadUUID: uuid().toUpperCase(),
      payloadIdentifier: 'com.example.devicecontrol.' + uuid().slice(0, 8),
      payloadScope: 'System',
      payloadRemovable: false,
      payloadVersion: 1,
      payloadType: 'com.microsoft.wdav',
      payloadDescription: 'Device Control policy for Microsoft Defender for Endpoint on macOS',
    };
  }

  /* ---------------------- Sample policy ---------------------- */
  function sampleData() {
    const gAllMedia = uuid(), gEncUSB = uuid(), gVendors = uuid(),
      gApple = uuid(), gExec = uuid(), gBluetooth = uuid();
    const policy = {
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
          __comments: 'Kingston (0951), SanDisk (0781)',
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
        { id: uuid(), name: 'Block unencrypted USB storage',
          includeGroups: [gAllMedia], excludeGroups: [gEncUSB, gExec],
          entries: [
            { $type: 'removableMedia', id: uuid(), enforcement: { $type: 'auditDeny', options: ['send_event', 'show_notification'] }, access: ['read', 'write', 'execute'] },
          ] },
        { id: uuid(), name: 'Allow approved encrypted drives',
          includeGroups: [gEncUSB], excludeGroups: [],
          entries: [
            { $type: 'removableMedia', id: uuid(), enforcement: { $type: 'allow' }, access: ['read', 'write'] },
            { $type: 'removableMedia', id: uuid(), enforcement: { $type: 'auditDeny', options: ['send_event'] }, access: ['execute'] },
          ] },
        { id: uuid(), name: 'Audit Apple device sync & backup',
          includeGroups: [gApple],
          entries: [
            { $type: 'appleDevice', id: uuid(), enforcement: { $type: 'auditAllow', options: ['send_event'] }, access: ['sync_content_to_device', 'backup_device', 'download_photos_from_device'] },
          ] },
        { id: uuid(), name: 'Block Bluetooth file transfer',
          includeGroups: [gBluetooth],
          entries: [
            { $type: 'bluetoothDevice', id: uuid(), enforcement: { $type: 'deny' }, access: ['download_files_from_device', 'send_files_to_device'] },
          ] },
      ],
      settings: {
        features: {
          appleDevice: { disable: false }, removableMedia: { disable: false },
          bluetoothDevice: { disable: false }, portableDevice: { disable: true }, genericDevice: { disable: true },
        },
        global: { defaultEnforcement: 'deny' },
        ux: { navigationTarget: 'https://intranet.example.com/it/device-policy' },
      },
    };
    const wrapper = defaultWrapper();
    wrapper.payloadDisplayName = 'macOS Device Control (Managed Baseline)';
    return { policy: policy, wrapper: wrapper };
  }

  /* ---------------------- Validation ---------------------- */

  function collectGroupIds(policy) {
    const ids = new Set();
    (policy.groups || []).forEach(function (g) { if (typeof g.id === 'string') ids.add(g.id); });
    return ids;
  }

  function collectQueryGroupRefs(query, refs) {
    if (!query || typeof query !== 'object') return;
    if (query.$type === 'not') { collectQueryGroupRefs(query.query, refs); return; }
    const clauses = query.clauses;
    if (!Array.isArray(clauses)) return;
    clauses.forEach(function (clause) {
      if (clause.$type === 'groupId' && typeof clause.value === 'string') refs.add(clause.value);
      else if (['any', 'or', 'all', 'and', 'not'].indexOf(clause.$type) !== -1) collectQueryGroupRefs(clause, refs);
    });
  }

  function err(severity, message, opts) {
    return Object.assign({ severity: severity, message: message }, opts || {});
  }

  // Returns array of { severity:'error'|'warning', message, path, scope, refId }
  function validatePolicy(policy) {
    const errors = [];
    if (typeof policy !== 'object' || policy === null) {
      errors.push(err('error', 'Policy must be a JSON object'));
      return errors;
    }
    // top-level required
    ['groups', 'rules', 'settings'].forEach(function (k) {
      if (!(k in policy)) errors.push(err('error', 'Missing required section "' + k + '"', { path: k, scope: k }));
    });
    if (Array.isArray(policy.groups) && policy.groups.length === 0)
      errors.push(err('error', 'At least one group is required', { scope: 'groups' }));
    if (Array.isArray(policy.rules) && policy.rules.length === 0)
      errors.push(err('error', 'At least one rule is required', { scope: 'rules' }));

    const seen = new Map();
    function decl(id, kind, refId) {
      if (!id) return;
      if (seen.has(id)) errors.push(err('error', 'Duplicate UUID ' + shortId(id) + ' (declared more than once)', { scope: kind === 'group' ? 'groups' : 'rules', refId: refId }));
      else seen.set(id, kind);
    }

    // Groups
    (policy.groups || []).forEach(function (g, i) {
      const name = g.name || ('group #' + (i + 1));
      if (g.$type !== 'device') errors.push(err('error', 'Group "' + name + '" has invalid $type', { scope: 'groups', refId: g.id }));
      if (!g.id) errors.push(err('error', 'Group "' + name + '" is missing an id', { scope: 'groups', refId: g.id }));
      else if (!UUID_RE.test(g.id)) errors.push(err('error', 'Group "' + name + '" id is not a valid UUID', { scope: 'groups', refId: g.id }));
      if (!g.name) errors.push(err('warning', 'A group has no name', { scope: 'groups', refId: g.id }));
      if (!g.query) errors.push(err('error', 'Group "' + name + '" has no query', { scope: 'groups', refId: g.id }));
      else validateQuery(g.query, name, errors, g.id);
      decl(g.id, 'group', g.id);
    });

    // Rules
    (policy.rules || []).forEach(function (r, i) {
      const name = r.name || ('rule #' + (i + 1));
      if (!r.id) errors.push(err('error', 'Rule "' + name + '" is missing an id', { scope: 'rules', refId: r.id }));
      else if (!UUID_RE.test(r.id)) errors.push(err('error', 'Rule "' + name + '" id is not a valid UUID', { scope: 'rules', refId: r.id }));
      if (!r.name) errors.push(err('warning', 'A rule has no name', { scope: 'rules', refId: r.id }));
      if (!Array.isArray(r.entries) || r.entries.length === 0)
        errors.push(err('error', 'Rule "' + name + '" has no entries', { scope: 'rules', refId: r.id }));
      if ((!r.includeGroups || r.includeGroups.length === 0) && (!r.excludeGroups || r.excludeGroups.length === 0))
        errors.push(err('warning', 'Rule "' + name + '" targets no groups (will never match)', { scope: 'rules', refId: r.id }));
      decl(r.id, 'rule', r.id);
      (r.entries || []).forEach(function (e) {
        decl(e.id, 'entry', r.id);
        validateEntry(e, name, errors, r.id);
      });
    });

    // Dangling references
    const groupIds = collectGroupIds(policy);
    (policy.rules || []).forEach(function (rule) {
      const name = rule.name || rule.id;
      (rule.includeGroups || []).forEach(function (ref) {
        if (!groupIds.has(ref)) errors.push(err('error', 'Rule "' + name + '" includeGroups references unknown group ' + shortId(ref), { scope: 'rules', refId: rule.id }));
      });
      (rule.excludeGroups || []).forEach(function (ref) {
        if (!groupIds.has(ref)) errors.push(err('error', 'Rule "' + name + '" excludeGroups references unknown group ' + shortId(ref), { scope: 'rules', refId: rule.id }));
      });
    });
    (policy.groups || []).forEach(function (group) {
      const name = group.name || group.id;
      const refs = new Set();
      collectQueryGroupRefs(group.query, refs);
      refs.forEach(function (ref) {
        if (!groupIds.has(ref)) errors.push(err('error', 'Group "' + name + '" query references unknown group ' + shortId(ref), { scope: 'groups', refId: group.id }));
      });
    });

    // Settings sanity
    const s = policy.settings || {};
    if (s.global && s.global.defaultEnforcement && ['allow', 'deny'].indexOf(s.global.defaultEnforcement) === -1)
      errors.push(err('error', 'settings.global.defaultEnforcement must be "allow" or "deny"', { scope: 'settings' }));
    if (s.ux && s.ux.navigationTarget && !/^https?:\/\//.test(s.ux.navigationTarget))
      errors.push(err('warning', 'settings.ux.navigationTarget should be a URL', { scope: 'settings' }));

    return errors;
  }

  function validateQuery(query, ownerName, errors, refId) {
    if (!query || typeof query !== 'object') return;
    if (query.$type === 'not') {
      if (!query.query) errors.push(err('error', 'Group "' + ownerName + '": NOT must wrap a query', { scope: 'groups', refId: refId }));
      else validateQuery(query.query, ownerName, errors, refId);
      return;
    }
    if (['any', 'or', 'all', 'and'].indexOf(query.$type) === -1) {
      errors.push(err('error', 'Group "' + ownerName + '": invalid query operator "' + query.$type + '"', { scope: 'groups', refId: refId }));
      return;
    }
    if (!Array.isArray(query.clauses) || query.clauses.length === 0) {
      errors.push(err('error', 'Group "' + ownerName + '": "' + query.$type + '" needs at least one condition', { scope: 'groups', refId: refId }));
      return;
    }
    query.clauses.forEach(function (c) {
      if (['any', 'or', 'all', 'and', 'not'].indexOf(c.$type) !== -1) { validateQuery(c, ownerName, errors, refId); return; }
      if (c.$type === 'vendorId' || c.$type === 'productId') {
        if (!HEX4_RE.test(String(c.value || ''))) errors.push(err('error', 'Group "' + ownerName + '": ' + c.$type + ' "' + c.value + '" must be 4 hex digits', { scope: 'groups', refId: refId }));
      }
      if (c.$type === 'primaryId' && !PRIMARY_IDS.some(function (p) { return p.value === c.value; }))
        errors.push(err('error', 'Group "' + ownerName + '": invalid device family "' + c.value + '"', { scope: 'groups', refId: refId }));
    });
  }

  function validateEntry(e, ruleName, errors, refId) {
    const cat = ENTRY_CATEGORIES.find(function (c) { return c.type === e.$type; });
    if (!cat) { errors.push(err('error', 'Rule "' + ruleName + '": entry has invalid category "' + e.$type + '"', { scope: 'rules', refId: refId })); return; }
    if (!Array.isArray(e.access) || e.access.length === 0)
      errors.push(err('error', 'Rule "' + ruleName + '": ' + cat.label + ' entry has no access types', { scope: 'rules', refId: refId }));
    else e.access.forEach(function (a) {
      if (cat.access.indexOf(a) === -1) errors.push(err('error', 'Rule "' + ruleName + '": "' + a + '" is not valid for ' + cat.label, { scope: 'rules', refId: refId }));
    });
    const enf = e.enforcement;
    if (!enf || !enf.$type) { errors.push(err('error', 'Rule "' + ruleName + '": entry has no enforcement', { scope: 'rules', refId: refId })); return; }
    const meta = ENFORCEMENTS.find(function (x) { return x.type === enf.$type; });
    if (!meta) { errors.push(err('error', 'Rule "' + ruleName + '": invalid enforcement "' + enf.$type + '"', { scope: 'rules', refId: refId })); return; }
    if (meta.optionsRequired && (!Array.isArray(enf.options) || enf.options.length === 0))
      errors.push(err('error', 'Rule "' + ruleName + '": ' + meta.label + ' requires at least one option', { scope: 'rules', refId: refId }));
  }

  function shortId(id) {
    if (typeof id !== 'string') return String(id);
    return id.length > 12 ? id.slice(0, 8) + '…' : id;
  }

  /* ---------------------- regenerateUUID ---------------------- */
  function replaceInQuery(query, oldId, newId) {
    if (!query || typeof query !== 'object') return query;
    if (query.$type === 'not') return Object.assign({}, query, { query: replaceInQuery(query.query, oldId, newId) });
    return Object.assign({}, query, {
      clauses: (query.clauses || []).map(function (clause) {
        if ('clauses' in clause || 'query' in clause) return replaceInQuery(clause, oldId, newId);
        if (clause.$type === 'groupId' && clause.value === oldId) return Object.assign({}, clause, { value: newId });
        return clause;
      }),
    });
  }
  function regenerateUUID(policy, targetId) {
    const newId = uuid();
    const groups = policy.groups.map(function (g) {
      return Object.assign({}, g, { id: g.id === targetId ? newId : g.id, query: replaceInQuery(g.query, targetId, newId) });
    });
    const rules = policy.rules.map(function (r) {
      return Object.assign({}, r, {
        id: r.id === targetId ? newId : r.id,
        includeGroups: (r.includeGroups || []).map(function (ref) { return ref === targetId ? newId : ref; }),
        excludeGroups: r.excludeGroups ? r.excludeGroups.map(function (ref) { return ref === targetId ? newId : ref; }) : r.excludeGroups,
        entries: r.entries.map(function (e) { return Object.assign({}, e, { id: e.id === targetId ? newId : e.id }); }),
      });
    });
    return { policy: Object.assign({}, policy, { groups: groups, rules: rules }), newId: newId };
  }

  /* ---------------------- mobileconfig parse/build ---------------------- */
  function plistDictToMap(dict) {
    const map = new Map();
    const children = Array.from(dict.children);
    for (let i = 0; i < children.length - 1; i++) {
      if (children[i].tagName === 'key') { map.set(children[i].textContent || '', children[i + 1]); i++; }
    }
    return map;
  }
  function parseMobileconfig(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('Invalid XML in .mobileconfig');
    const rootDict = doc.querySelector('plist > dict');
    if (!rootDict) throw new Error('No <dict> root found in mobileconfig');
    const outer = plistDictToMap(rootDict);
    const wrapper = {
      payloadDisplayName: txt(outer.get('PayloadDisplayName')),
      payloadOrganization: txt(outer.get('PayloadOrganization')),
      payloadUUID: txt(outer.get('PayloadUUID')),
      payloadIdentifier: txt(outer.get('PayloadIdentifier')),
      payloadScope: txt(outer.get('PayloadScope')) || 'System',
      payloadRemovable: outer.get('PayloadRemovable') && outer.get('PayloadRemovable').tagName === 'true',
      payloadVersion: parseInt(txt(outer.get('PayloadVersion')) || '1', 10),
      payloadType: '', payloadDescription: '',
    };
    const content = outer.get('PayloadContent');
    if (!content) throw new Error('No PayloadContent / policy key found');
    const inner = content.querySelectorAll(':scope > dict');
    let policyString = null;
    Array.from(inner).forEach(function (d) {
      const m = plistDictToMap(d);
      const p = m.get('policy');
      if (p && p.tagName === 'string' && policyString === null) {
        policyString = p.textContent;
        wrapper.payloadType = txt(m.get('PayloadType'));
        wrapper.payloadDescription = txt(m.get('PayloadDescription'));
      }
    });
    if (policyString === null) throw new Error('No "policy" key found in mobileconfig');
    let policy;
    try { policy = JSON.parse(policyString); } catch (e) { throw new Error('Embedded policy is not valid JSON'); }
    return { policy: policy, wrapper: wrapper };
  }
  function txt(el) { return el ? (el.textContent || '') : ''; }
  function escapeXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function buildMobileconfig(policy, w) {
    const policyJson = JSON.stringify(policy, null, 2);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
      '<plist version="1.0">\n<dict>\n' +
      '\t<key>PayloadContent</key>\n\t<array>\n\t\t<dict>\n' +
      '\t\t\t<key>PayloadType</key>\n\t\t\t<string>' + escapeXml(w.payloadType || 'com.microsoft.wdav') + '</string>\n' +
      '\t\t\t<key>PayloadUUID</key>\n\t\t\t<string>' + escapeXml(w.payloadUUID) + '</string>\n' +
      '\t\t\t<key>PayloadIdentifier</key>\n\t\t\t<string>' + escapeXml(w.payloadIdentifier) + '</string>\n' +
      '\t\t\t<key>PayloadVersion</key>\n\t\t\t<integer>' + w.payloadVersion + '</integer>\n' +
      '\t\t\t<key>policy</key>\n\t\t\t<string>' + escapeXml(policyJson) + '</string>\n' +
      '\t\t</dict>\n\t</array>\n' +
      '\t<key>PayloadDisplayName</key>\n\t<string>' + escapeXml(w.payloadDisplayName) + '</string>\n' +
      '\t<key>PayloadOrganization</key>\n\t<string>' + escapeXml(w.payloadOrganization) + '</string>\n' +
      '\t<key>PayloadUUID</key>\n\t<string>' + escapeXml(w.payloadUUID) + '</string>\n' +
      '\t<key>PayloadIdentifier</key>\n\t<string>' + escapeXml(w.payloadIdentifier) + '</string>\n' +
      '\t<key>PayloadScope</key>\n\t<string>' + escapeXml(w.payloadScope) + '</string>\n' +
      '\t<key>PayloadVersion</key>\n\t<integer>' + w.payloadVersion + '</integer>\n' +
      '\t<key>PayloadRemovable</key>\n\t<' + (w.payloadRemovable ? 'true' : 'false') + '/>\n' +
      '</dict>\n</plist>';
  }

  /* ---------------------- Policy → plain-language summary ---------------------- */
  function ruleSummary(rule, policy) {
    const groupName = function (id) { const g = (policy.groups || []).find(function (x) { return x.id === id; }); return g ? g.name : shortId(id); };
    const inc = (rule.includeGroups || []).map(groupName);
    const exc = (rule.excludeGroups || []).map(groupName);
    let s = '';
    if (inc.length) s += 'Applies to devices in ' + inc.join(' AND ');
    else s += 'Applies to all devices';
    if (exc.length) s += ', except ' + exc.join(' or ');
    return s;
  }

  window.PG = {
    uuid: uuid, UUID_RE: UUID_RE, HEX4_RE: HEX4_RE,
    PRIMARY_IDS: PRIMARY_IDS, CLAUSE_TYPES: CLAUSE_TYPES, ENUM_VALUES: ENUM_VALUES,
    BINARY_OPS: BINARY_OPS, ENTRY_CATEGORIES: ENTRY_CATEGORIES, ENFORCEMENTS: ENFORCEMENTS,
    FEATURE_KEYS: FEATURE_KEYS, accessLabel: accessLabel, shortId: shortId,
    createNewPolicy: createNewPolicy, defaultWrapper: defaultWrapper, sampleData: sampleData,
    validatePolicy: validatePolicy, regenerateUUID: regenerateUUID,
    parseMobileconfig: parseMobileconfig, buildMobileconfig: buildMobileconfig,
    ruleSummary: ruleSummary,
  };
})();
