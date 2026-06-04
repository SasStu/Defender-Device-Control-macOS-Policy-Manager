/* panels.jsx — Settings, Validation, Simulator, Import/Export, Welcome */

/* ============ SETTINGS ============ */
function SettingsView({ policy, setPolicy }) {
  const s = policy.settings || {};
  const features = s.features || {};
  const global = s.global || {};
  const ux = s.ux || {};
  const setS = (patch) => setPolicy({ ...policy, settings: { ...s, ...patch } });
  const setFeature = (k, disable) => setS({ features: { ...features, [k]: { disable } } });

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div><div className="ch-title">Policy Settings</div><div className="ch-sub">Global enforcement defaults, device-family toggles, and user experience</div></div>
      </div>
      <div className="pad" style={{ maxWidth: 720 }}>
        <div className="subhead"><Icon name="power" style={{ width: 13, height: 13 }} />Global default enforcement</div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: 13, color: 'var(--ink-mid)', marginBottom: 12 }}>Applied to any device that no rule matches. The safe baseline is <b style={{ color: 'var(--ink-hi)' }}>deny</b>.</div>
          <Segmented value={global.defaultEnforcement || 'deny'}
            options={[{ value: 'allow', label: 'Allow by default' }, { value: 'deny', label: 'Deny by default' }]}
            toneFor={(v) => (v === 'allow' ? 'allow' : 'deny')}
            onChange={(v) => setS({ global: { ...global, defaultEnforcement: v } })} />
        </div>

        <div className="subhead"><Icon name="sliders" style={{ width: 13, height: 13 }} />Device family enforcement</div>
        <div className="card" style={{ padding: 6 }}>
          {PG.FEATURE_KEYS.map((f, i) => {
            const disabled = (features[f.key] || {}).disable;
            return (
              <div key={f.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 12px', borderBottom: i < PG.FEATURE_KEYS.length - 1 ? '1px solid var(--line)' : 'none' }}>
                <div className="entity-glyph" style={{ width: 28, height: 28, background: 'var(--bg-3)' }}><Icon name={CAT_ICON[f.key] || 'cube'} style={{ width: 15, height: 15 }} /></div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, color: 'var(--ink-hi)', fontSize: 13.5 }}>{f.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-mid)' }}>{disabled ? 'Device control disabled — devices unaffected' : 'Enforced by matching rules'}</div>
                </div>
                <span style={{ fontSize: 12, color: disabled ? 'var(--ink-dim)' : 'var(--allow)', fontWeight: 600 }}>{disabled ? 'OFF' : 'ON'}</span>
                <Switch checked={!disabled} onChange={(on) => setFeature(f.key, !on)} />
              </div>
            );
          })}
        </div>

        <div className="subhead"><Icon name="globe" style={{ width: 13, height: 13 }} />User experience</div>
        <div className="card" style={{ padding: 16 }}>
          <Field label="Navigation target URL" hint="Where users are sent when they click a blocked-device notification.">
            <input className="input mono" placeholder="https://…" value={ux.navigationTarget || ''} onChange={(e) => setS({ ux: { ...ux, navigationTarget: e.target.value } })} />
          </Field>
        </div>
      </div>
    </div>
  );
}

/* ============ VALIDATION ============ */
function ValidationView({ errors, onJump }) {
  const errs = errors.filter((e) => e.severity === 'error');
  const warns = errors.filter((e) => e.severity === 'warning');
  return (
    <div className="scroll-area">
      <div className="content-head">
        <div><div className="ch-title">Validation</div><div className="ch-sub">Schema conformance + semantic checks (dangling refs, duplicate UUIDs)</div></div>
        <div className="ch-actions">
          <span className={'status-item ' + (errs.length ? 'err' : 'ok')} style={{ height: 32 }}><Icon name={errs.length ? 'alert' : 'check'} />{errs.length} error{errs.length !== 1 ? 's' : ''}</span>
          <span className="status-item warnc" style={{ height: 32 }}><Icon name="warn" />{warns.length} warning{warns.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
      <div className="pad" style={{ maxWidth: 760 }}>
        {errors.length === 0 && (
          <div className="val-clean">
            <div className="big"><Icon name="shieldcheck" /></div>
            <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--ink-hi)' }}>Policy is valid</div>
            <div style={{ fontSize: 13.5, maxWidth: 380 }}>No schema violations, dangling references, or duplicate identifiers. Ready to export as <span style={{ fontFamily: 'var(--mono)' }}>.mobileconfig</span>.</div>
          </div>
        )}
        {errs.length > 0 && <><div className="subhead" style={{ marginTop: 0 }}><Icon name="alert" style={{ width: 13, height: 13, color: 'var(--deny)' }} />Errors · must fix before export</div>
          <div className="val-list">{errs.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div></>}
        {warns.length > 0 && <><div className="subhead"><Icon name="warn" style={{ width: 13, height: 13, color: 'var(--warn)' }} />Warnings</div>
          <div className="val-list">{warns.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div></>}
      </div>
    </div>
  );
}
function ValItem({ item, onJump }) {
  return (
    <div className={'val-item ' + item.severity} onClick={() => onJump && onJump(item)}>
      <Icon name={item.severity === 'error' ? 'alert' : 'warn'} className="vicn" />
      <div style={{ flex: 1 }}>
        <div className="val-msg">{item.message}</div>
        <div className="val-where">{item.scope ? 'in ' + item.scope : ''}{item.refId ? ' · ' + PG.shortId(item.refId) : ''} → click to open</div>
      </div>
      <Icon name="chevright" style={{ width: 15, height: 15, color: 'var(--ink-dim)' }} />
    </div>
  );
}

/* ============ SIMULATOR (mental model: test a device) ============ */
function clauseMatches(clause, dev) {
  switch (clause.$type) {
    case 'primaryId': return dev.primaryId === clause.value;
    case 'vendorId': return (dev.vendorId || '').toLowerCase() === String(clause.value).toLowerCase();
    case 'productId': return (dev.productId || '').toLowerCase() === String(clause.value).toLowerCase();
    case 'serialNumber': return dev.serialNumber === clause.value;
    case 'encryption': return dev.encryption === clause.value;
    default: return false;
  }
}
function queryMatches(q, dev, groups, seen) {
  if (!q) return false;
  seen = seen || new Set();
  if (q.$type === 'not') return !queryMatches(q.query, dev, groups, seen);
  const all = q.$type === 'all' || q.$type === 'and';
  const clauses = q.clauses || [];
  const test = (c) => {
    if (['any', 'or', 'all', 'and', 'not'].includes(c.$type)) return queryMatches(c, dev, groups, seen);
    if (c.$type === 'groupId') {
      if (seen.has(c.value)) return false;
      const g = groups.find((x) => x.id === c.value); if (!g) return false;
      seen.add(c.value); return queryMatches(g.query, dev, groups, seen);
    }
    return clauseMatches(c, dev);
  };
  return all ? clauses.every(test) : clauses.some(test);
}
function groupMatches(g, dev, groups) { return queryMatches(g.query, dev, groups); }

function SimulatorView({ policy }) {
  const groups = policy.groups || [];
  const [dev, setDev] = useState({ primaryId: 'removable_media_devices', vendorId: '0781', productId: '5583', serialNumber: '', encryption: 'none' });
  const [accessType, setAccessType] = useState('write');
  const set = (k, v) => setDev({ ...dev, [k]: v });

  const result = useMemo(() => {
    const matchedGroups = groups.filter((g) => groupMatches(g, dev, groups));
    const matchedIds = new Set(matchedGroups.map((g) => g.id));
    for (const rule of (policy.rules || [])) {
      const inc = rule.includeGroups || [], exc = rule.excludeGroups || [];
      const included = inc.length === 0 ? true : inc.some((id) => matchedIds.has(id));
      const excluded = exc.some((id) => matchedIds.has(id));
      if (!included || excluded) continue;
      for (const e of (rule.entries || [])) {
        const cat = PG.ENTRY_CATEGORIES.find((c) => c.type === e.$type);
        if (cat && (e.access || []).includes(accessType)) {
          const enf = (e.enforcement || {}).$type || 'deny';
          const verdict = (enf === 'allow' || enf === 'auditAllow') ? 'allow' : 'deny';
          return { verdict, rule, enf, matchedGroups, reason: 'Matched rule "' + rule.name + '"' };
        }
      }
    }
    const def = (policy.settings && policy.settings.global && policy.settings.global.defaultEnforcement) || 'deny';
    return { verdict: def, enf: def, matchedGroups, reason: 'No rule matched — global default' };
  }, [dev, accessType, policy, groups]);

  // access types available for current device family
  const accForFamily = {
    removable_media_devices: PG.ENTRY_CATEGORIES[0].access,
    apple_devices: PG.ENTRY_CATEGORIES[1].access,
    portable_devices: PG.ENTRY_CATEGORIES[2].access,
    bluetooth_devices: PG.ENTRY_CATEGORIES[3].access,
  };
  const accList = accForFamily[dev.primaryId] || PG.ENTRY_CATEGORIES[0].access;
  useEffect(() => { if (!accList.includes(accessType)) setAccessType(accList[0]); }, [dev.primaryId]);

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div><div className="ch-title">Test a Device</div><div className="ch-sub">Simulate how this policy evaluates a physical device — before you ship it</div></div>
      </div>
      <div className="pad" style={{ maxWidth: 640 }}>
        <div className="card" style={{ padding: 18 }}>
          <Field label="Device family">
            <select className="select" value={dev.primaryId} onChange={(e) => set('primaryId', e.target.value)}>
              {PG.PRIMARY_IDS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </Field>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Vendor ID"><input className="input mono" maxLength={4} value={dev.vendorId} onChange={(e) => set('vendorId', e.target.value)} /></Field>
            <Field label="Product ID"><input className="input mono" maxLength={4} value={dev.productId} onChange={(e) => set('productId', e.target.value)} /></Field>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Serial number"><input className="input mono" placeholder="(optional)" value={dev.serialNumber} onChange={(e) => set('serialNumber', e.target.value)} /></Field>
            <Field label="Encryption">
              <select className="select" value={dev.encryption} onChange={(e) => set('encryption', e.target.value)}>
                <option value="none">Not encrypted</option><option value="apfs">APFS encrypted</option>
              </select>
            </Field>
          </div>
          <Field label="Attempting to">
            <div className="seg" style={{ flexWrap: 'wrap' }}>
              {accList.map((a) => <button key={a} className={accessType === a ? 'on' : ''} onClick={() => setAccessType(a)}>{PG.accessLabel(a)}</button>)}
            </div>
          </Field>
        </div>

        <div className={'verdict ' + (result.verdict === 'allow' ? 'allow' : 'deny')}>
          <div className="verdict-head"><Icon name={result.verdict === 'allow' ? 'check' : 'lock'} style={{ width: 22, height: 22 }} />{result.verdict === 'allow' ? 'ALLOWED' : 'BLOCKED'}</div>
          <div className="verdict-trace">
            <div className="trace-row" style={{ borderTop: 'none' }}><span className="ti">verdict</span><span>{result.reason}</span></div>
            <div className="trace-row"><span className="ti">matched groups</span><span>{result.matchedGroups.length ? result.matchedGroups.map((g) => g.name).join(', ') : '— none —'}</span></div>
            <div className="trace-row"><span className="ti">enforcement</span><span>{result.enf}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { SettingsView, ValidationView, SimulatorView, groupMatches, queryMatches });
