/* editors.jsx — Groups editor + Rules/Entries enforcement editor */

/* ============ GROUPS ============ */
function GroupsView({ policy, setPolicy, selectedId, onSelect, flagsFor, openInspector }) {
  const groups = policy.groups || [];

  const addGroup = () => {
    const g = { $type: 'device', id: PG.uuid(), name: 'New Group', query: newQuery() };
    setPolicy({ ...policy, groups: [...groups, g] });
    onSelect(g.id);
  };
  const update = (id, patch) => setPolicy({ ...policy, groups: groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
  const remove = (id) => setPolicy({ ...policy, groups: groups.filter((g) => g.id !== id) });
  const regen = (id) => { const r = PG.regenerateUUID(policy, id); setPolicy(r.policy); onSelect(r.newId); };

  const usageCount = (gid) => (policy.rules || []).filter((r) =>
    (r.includeGroups || []).includes(gid) || (r.excludeGroups || []).includes(gid)).length;

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div>
          <div className="ch-title">Device Groups</div>
          <div className="ch-sub">Reusable device matchers — referenced by rules and nested in other groups</div>
        </div>
        <div className="ch-actions">
          <Btn kind="primary" icon="plus" onClick={addGroup}>New group</Btn>
        </div>
      </div>
      <div className="pad">
        {groups.length === 0 && <EmptyHint icon="group" title="No device groups yet" body="Groups describe which physical devices a rule targets. Create one to begin." action={<Btn kind="primary" icon="plus" onClick={addGroup}>New group</Btn>} />}
        {groups.map((g) => {
          const flags = flagsFor('groups', g.id);
          const sel = selectedId === g.id;
          const used = usageCount(g.id);
          return (
            <div key={g.id} className={'card entity' + (sel ? ' sel' : '')}>
              <div className="entity-head" onClick={() => onSelect(sel ? null : g.id)}>
                <div className="entity-glyph"><Icon name="group" /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="entity-title">{g.name || <span className="muted">Untitled group</span>}</div>
                  <div className="entity-meta">
                    <span className="entity-id">{PG.shortId(g.id)}</span>
                    <span>·</span><span>{used} rule{used !== 1 ? 's' : ''}</span>
                    <span>·</span><span style={{ textTransform: 'uppercase', letterSpacing: '.5px', fontSize: 11 }}>{queryKindLabel(g.query)}</span>
                    {flags.error > 0 && <span className="inline-flag error"><Icon name="alert" />{flags.error}</span>}
                    {flags.warning > 0 && <span className="inline-flag warning"><Icon name="warn" />{flags.warning}</span>}
                  </div>
                </div>
                <Icon name={sel ? 'chevdown' : 'chevright'} style={{ width: 16, height: 16, color: 'var(--ink-mid)' }} />
              </div>
              {sel && (
                <div className="entity-body">
                  <div style={{ display: 'flex', gap: 12, margin: '14px 0' }}>
                    <Field label="Group name"><input className="input" value={g.name || ''} onChange={(e) => update(g.id, { name: e.target.value })} /></Field>
                  </div>
                  <div className="subhead">Match conditions</div>
                  <QueryBuilder query={g.query || newQuery()} selfGroupId={g.id} groups={groups}
                    onChange={(q) => update(g.id, { query: q })} />
                  <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <Btn kind="ghost" size="sm" icon="refresh" onClick={() => regen(g.id)} title="Regenerate UUID and update all references">Regenerate UUID</Btn>
                    <div style={{ flex: 1 }}></div>
                    <Btn kind="ghost danger" size="sm" icon="trash" onClick={() => { remove(g.id); onSelect(null); }} disabled={used > 0} title={used > 0 ? 'Remove from rules first' : 'Delete group'}>Delete</Btn>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function queryKindLabel(q) {
  if (!q) return 'empty';
  if (q.$type === 'not') return 'NOT';
  const n = (q.clauses || []).length;
  return (q.$type || '').toUpperCase() + ' · ' + n + ' cond';
}

/* ============ RULES + ENTRIES ============ */
function RulesView({ policy, setPolicy, selectedId, onSelect, flagsFor }) {
  const rules = policy.rules || [];
  const groups = policy.groups || [];

  const addRule = () => {
    const r = { id: PG.uuid(), name: 'New Rule', includeGroups: [], excludeGroups: [],
      entries: [{ $type: 'removableMedia', id: PG.uuid(), enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] }] };
    setPolicy({ ...policy, rules: [...rules, r] });
    onSelect(r.id);
  };
  const update = (id, patch) => setPolicy({ ...policy, rules: rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const remove = (id) => { setPolicy({ ...policy, rules: rules.filter((r) => r.id !== id) }); onSelect(null); };
  const move = (idx, dir) => {
    const j = idx + dir; if (j < 0 || j >= rules.length) return;
    const next = rules.slice(); const t = next[idx]; next[idx] = next[j]; next[j] = t;
    setPolicy({ ...policy, rules: next });
  };

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div>
          <div className="ch-title">Enforcement Rules</div>
          <div className="ch-sub">Evaluated top-to-bottom · first matching entry wins · ordering matters</div>
        </div>
        <div className="ch-actions"><Btn kind="primary" icon="plus" onClick={addRule}>New rule</Btn></div>
      </div>
      <div className="pad">
        {rules.length === 0 && <EmptyHint icon="rules" title="No rules yet" body="A rule binds device groups to enforcement actions (allow / deny / audit) per access type." action={<Btn kind="primary" icon="plus" onClick={addRule}>New rule</Btn>} />}
        {rules.map((r, idx) => {
          const flags = flagsFor('rules', r.id);
          const sel = selectedId === r.id;
          return (
            <div key={r.id} className={'card entity' + (sel ? ' sel' : '')}>
              <div className="entity-head" onClick={() => onSelect(sel ? null : r.id)}>
                <div className="entity-glyph" style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', top: -7, left: -7, width: 18, height: 18, borderRadius: 5, background: 'var(--bg-4)', color: 'var(--ink-mid)', fontSize: 10, fontFamily: 'var(--mono)', display: 'grid', placeItems: 'center', border: '1px solid var(--line)' }}>{idx + 1}</span>
                  <Icon name="rules" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="entity-title">{r.name || <span className="muted">Untitled rule</span>}</div>
                  <div className="entity-meta">
                    <span>{(r.entries || []).length} entr{(r.entries || []).length === 1 ? 'y' : 'ies'}</span>
                    <span>·</span>
                    <span style={{ display: 'inline-flex', gap: 4 }}>
                      {summarizeEnforcement(r).map((t, i) => <span key={i} className={'pdot-inline ' + t} style={{ width: 8, height: 8, borderRadius: 2, background: enfColor(t) }}></span>)}
                    </span>
                    <span className="muted">{(r.includeGroups || []).length} incl · {(r.excludeGroups || []).length} excl</span>
                    {flags.error > 0 && <span className="inline-flag error"><Icon name="alert" />{flags.error}</span>}
                    {flags.warning > 0 && <span className="inline-flag warning"><Icon name="warn" />{flags.warning}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
                  <button className="qb-x" title="Move up" onClick={() => move(idx, -1)} disabled={idx === 0} style={idx === 0 ? { opacity: .3 } : null}><Icon name="chevright" style={{ width: 15, height: 15, transform: 'rotate(-90deg)' }} /></button>
                  <button className="qb-x" title="Move down" onClick={() => move(idx, 1)} disabled={idx === rules.length - 1} style={idx === rules.length - 1 ? { opacity: .3 } : null}><Icon name="chevright" style={{ width: 15, height: 15, transform: 'rotate(90deg)' }} /></button>
                </div>
                <Icon name={sel ? 'chevdown' : 'chevright'} style={{ width: 16, height: 16, color: 'var(--ink-mid)' }} />
              </div>
              {sel && <RuleBody rule={r} groups={groups} policy={policy} onUpdate={(p) => update(r.id, p)} onDelete={() => remove(r.id)} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function summarizeEnforcement(rule) {
  const s = new Set();
  (rule.entries || []).forEach((e) => { if (e.enforcement) s.add(e.enforcement.$type); });
  return Array.from(s);
}
function enfColor(t) {
  if (t === 'allow') return 'var(--allow)';
  if (t === 'deny') return 'var(--deny)';
  return 'var(--audit)';
}
function enfTone(t) { return t === 'allow' ? 'allow' : t === 'deny' ? 'deny' : 'audit'; }

function GroupRefPicker({ label, ids, groups, onChange, exclude }) {
  const [open, setOpen] = useState(false);
  const chosen = (ids || []);
  const avail = groups.filter((g) => !chosen.includes(g.id) && !(exclude || []).includes(g.id));
  return (
    <div className="field">
      <label className="field-label">{label}</label>
      <div className="tag-row">
        {chosen.map((id) => {
          const g = groups.find((x) => x.id === id);
          return (
            <span key={id} className="chip">
              <Icon name="group" style={{ width: 13, height: 13, color: 'var(--ink-mid)' }} />
              {g ? g.name : <span style={{ color: 'var(--deny)' }}>{PG.shortId(id)} (missing)</span>}
              <span className="x" onClick={() => onChange(chosen.filter((x) => x !== id))}>×</span>
            </span>
          );
        })}
        <span className="chip add" onClick={() => setOpen(!open)}><Icon name="plus" style={{ width: 13, height: 13 }} />add group</span>
      </div>
      {open && (
        <div className="card" style={{ marginTop: 8, padding: 6, maxHeight: 200, overflow: 'auto' }}>
          {avail.length === 0 && <div className="muted" style={{ padding: 8, fontSize: 12.5 }}>No more groups available.</div>}
          {avail.map((g) => (
            <div key={g.id} className="tree-node" onClick={() => { onChange([...chosen, g.id]); setOpen(false); }}>
              <span className="dot" style={{ background: 'var(--y)' }}></span>
              <span className="t-name">{g.name}</span>
              <span className="t-meta">{PG.shortId(g.id)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RuleBody({ rule, groups, policy, onUpdate, onDelete }) {
  const entries = rule.entries || [];
  const updEntry = (i, patch) => onUpdate({ entries: entries.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  const addEntry = () => onUpdate({ entries: [...entries, { $type: 'removableMedia', id: PG.uuid(), enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] }] });
  const delEntry = (i) => onUpdate({ entries: entries.filter((_, j) => j !== i) });

  return (
    <div className="entity-body">
      <div style={{ margin: '14px 0' }}>
        <Field label="Rule name"><input className="input" value={rule.name || ''} onChange={(e) => onUpdate({ name: e.target.value })} /></Field>
      </div>
      <div className="summary-line">
        <Icon name="info" style={{ width: 13, height: 13, verticalAlign: -2, marginRight: 6, color: 'var(--y)' }} />
        {PG.ruleSummary(rule, policy)}.
      </div>

      <div className="subhead"><Icon name="filter" style={{ width: 13, height: 13 }} />Targeting</div>
      <GroupRefPicker label="Include groups" ids={rule.includeGroups} groups={groups} exclude={rule.excludeGroups} onChange={(v) => onUpdate({ includeGroups: v })} />
      <GroupRefPicker label="Exclude groups (exceptions)" ids={rule.excludeGroups} groups={groups} exclude={rule.includeGroups} onChange={(v) => onUpdate({ excludeGroups: v })} />

      <div className="subhead"><Icon name="bolt" style={{ width: 13, height: 13 }} />Enforcement entries</div>
      {entries.map((e, i) => <EntryEditor key={i} entry={e} onChange={(p) => updEntry(i, p)} onDelete={() => delEntry(i)} canDelete={entries.length > 1} />)}
      <button className="qb-addbtn" style={{ marginTop: 4 }} onClick={addEntry}><Icon name="plus" style={{ width: 12, height: 12 }} />add entry</button>

      <div style={{ display: 'flex', marginTop: 18 }}>
        <div style={{ flex: 1 }}></div>
        <Btn kind="ghost danger" size="sm" icon="trash" onClick={onDelete}>Delete rule</Btn>
      </div>
    </div>
  );
}

function EntryEditor({ entry, onChange, onDelete, canDelete }) {
  const cat = PG.ENTRY_CATEGORIES.find((c) => c.type === entry.$type) || PG.ENTRY_CATEGORIES[0];
  const enf = entry.enforcement || { $type: 'deny' };
  const enfMeta = PG.ENFORCEMENTS.find((x) => x.type === enf.$type) || PG.ENFORCEMENTS[0];
  const access = entry.access || [];

  const setCat = (type) => {
    const c = PG.ENTRY_CATEGORIES.find((x) => x.type === type);
    onChange({ $type: type, access: access.filter((a) => c.access.includes(a)) });
  };
  const setEnf = (type) => {
    const m = PG.ENFORCEMENTS.find((x) => x.type === type);
    const next = { $type: type };
    if (m.optionsRequired) next.options = m.optionsEnum.slice(0, 1);
    onChange({ enforcement: next });
  };
  const toggleAccess = (a) => onChange({ access: access.includes(a) ? access.filter((x) => x !== a) : [...access, a] });
  const toggleOpt = (o) => {
    const cur = enf.options || [];
    onChange({ enforcement: { ...enf, options: cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o] } });
  };

  return (
    <div className="card" style={{ background: 'var(--bg-1)', padding: 13, marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div className="entity-glyph" style={{ width: 26, height: 26, background: 'var(--bg-3)' }}><Icon name={CAT_ICON[cat.type]} style={{ width: 14, height: 14 }} /></div>
        <select className="select" style={{ width: 180, height: 32 }} value={entry.$type} onChange={(e) => setCat(e.target.value)}>
          {PG.ENTRY_CATEGORIES.map((c) => <option key={c.type} value={c.type}>{c.label}</option>)}
        </select>
        <span className="muted" style={{ fontSize: 12 }}>{cat.short}</span>
        <div style={{ flex: 1 }}></div>
        {canDelete && <button className="qb-x" onClick={onDelete} title="Remove entry"><Icon name="trash" style={{ width: 14, height: 14 }} /></button>}
      </div>

      <div className="field" style={{ marginBottom: 12 }}>
        <label className="field-label">Enforcement</label>
        <Segmented value={enf.$type}
          options={PG.ENFORCEMENTS.map((x) => ({ value: x.type, label: x.label }))}
          toneFor={(v) => enfTone(v)}
          onChange={setEnf} />
      </div>

      {enfMeta.optionsEnum.length > 0 && (
        <div className="field" style={{ marginBottom: 12 }}>
          <label className="field-label">Options {enfMeta.optionsRequired && <span style={{ color: 'var(--warn)' }}>· at least one required</span>}</label>
          <div className="tag-row">
            {enfMeta.optionsEnum.map((o) => {
              const on = (enf.options || []).includes(o);
              return <span key={o} className={'chip' + (on ? '' : ' add')} style={on ? { borderColor: 'var(--y-line)', background: 'var(--y-soft)', color: 'var(--ink-hi)' } : null} onClick={() => toggleOpt(o)}>{on && <Icon name="check" style={{ width: 12, height: 12, color: 'var(--y)' }} />}{o.replace(/_/g, ' ')}</span>;
            })}
          </div>
        </div>
      )}

      <div className="field" style={{ marginBottom: 0 }}>
        <label className="field-label">Applies to access types</label>
        <div className="check-grid">
          {cat.access.map((a) => (
            <Check key={a} on={access.includes(a)} onClick={() => toggleAccess(a)}>{PG.accessLabel(a)}</Check>
          ))}
        </div>
      </div>
    </div>
  );
}

function EmptyHint({ icon, title, body, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '60px 30px', color: 'var(--ink-mid)' }}>
      <div style={{ width: 52, height: 52, borderRadius: 13, background: 'var(--bg-2)', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', margin: '0 auto 16px', color: 'var(--ink-dim)' }}><Icon name={icon} style={{ width: 24, height: 24 }} /></div>
      <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink-hi)', marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 13.5, maxWidth: 380, margin: '0 auto 20px', lineHeight: 1.5 }}>{body}</div>
      {action}
    </div>
  );
}

Object.assign(window, { GroupsView, RulesView, EmptyHint, enfTone, enfColor });
