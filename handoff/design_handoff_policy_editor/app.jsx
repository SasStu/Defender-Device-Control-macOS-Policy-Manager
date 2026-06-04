/* app.jsx — App shell: titlebar, rail, routing, status bar, JSON sync */

const SECTIONS = [
{ id: 'source', label: 'JSON Source', icon: 'braces' },
{ id: 'groups', label: 'Device Groups', icon: 'group' },
{ id: 'rules', label: 'Enforcement Rules', icon: 'rules' },
{ id: 'settings', label: 'Settings', icon: 'sliders' },
{ id: 'simulator', label: 'Test a Device', icon: 'beaker' },
{ id: 'validation', label: 'Validation', icon: 'shieldcheck' }];


function stableStringify(p) {return JSON.stringify(p, null, 2);}

function App() {
  const [policy, setPolicy] = useState(null);
  const [wrapper, setWrapper] = useState(PG.defaultWrapper());
  const [jsonText, setJsonText] = useState('');
  const [parseError, setParseError] = useState(null);
  const [section, setSection] = useState('source');
  const [selectedId, setSelectedId] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [modal, setModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const lastJsonFromPolicy = useRef('');

  const toast = useCallback((msg, kind) => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, kind: kind || 'ok' }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);

  // load a policy (object) → set state + json text
  const loadPolicy = useCallback((p, w, goto) => {
    setPolicy(p);
    if (w) setWrapper(w);
    const txt = stableStringify(p);
    lastJsonFromPolicy.current = txt;
    setJsonText(txt);
    setParseError(null);
    setDirty(false);
    setSection(goto || 'source');
    setSelectedId(null);
  }, []);

  // when policy changes from form edits → regenerate JSON text
  const updatePolicy = useCallback((p) => {
    setPolicy(p);
    const txt = stableStringify(p);
    lastJsonFromPolicy.current = txt;
    setJsonText(txt);
    setDirty(true);
    setParseError(null);
  }, []);

  // when JSON text edited → try parse → update policy
  const onJsonChange = useCallback((txt) => {
    setJsonText(txt);
    setDirty(true);
    try {
      const p = JSON.parse(txt);
      setPolicy(p);
      lastJsonFromPolicy.current = txt;
      setParseError(null);
    } catch (e) {
      const m = /position (\d+)/.exec(e.message);
      let line = null;
      if (m) line = txt.slice(0, Number(m[1])).split('\n').length;
      setParseError({ message: e.message.replace(/ in JSON.*/, ''), line });
    }
  }, []);

  const errors = useMemo(() => policy ? PG.validatePolicy(policy) : [], [policy]);
  const errCount = errors.filter((e) => e.severity === 'error').length;
  const warnCount = errors.filter((e) => e.severity === 'warning').length;

  const flagsFor = useCallback((scope, refId) => {
    let error = 0,warning = 0;
    errors.forEach((e) => {
      if (e.scope === scope && e.refId === refId) {if (e.severity === 'error') error++;else warning++;}
    });
    return { error, warning };
  }, [errors]);

  const jumpTo = useCallback((item) => {
    if (item.scope === 'groups') {setSection('groups');setSelectedId(item.refId || null);} else
    if (item.scope === 'rules') {setSection('rules');setSelectedId(item.refId || null);} else
    if (item.scope === 'settings') setSection('settings');else
    setSection('source');
  }, []);

  const formatJson = useCallback(() => {
    if (policy) {const t = stableStringify(policy);setJsonText(t);lastJsonFromPolicy.current = t;toast('Reformatted', 'ok');}
  }, [policy, toast]);

  // keyboard: cmd/ctrl+S exports
  useEffect(() => {
    const h = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {e.preventDefault();if (policy) setModal('export');}
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [policy]);

  if (!policy) {
    return (
      <>
        <Welcome
          onNew={() => loadPolicy(PG.createNewPolicy(), PG.defaultWrapper(), 'groups')}
          onSample={() => {const s = PG.sampleData();loadPolicy(s.policy, s.wrapper, 'source');}}
          onImport={() => setModal('import')} />
        {modal === 'import' && <ImportModal toast={toast} onClose={() => setModal(null)} onImport={(r) => loadPolicy(r.policy, r.wrapper, 'source')} />}
        <Toasts toasts={toasts} />
      </>);

  }

  const groups = policy.groups || [];
  const rules = policy.rules || [];

  return (
    <div className="app">
      {/* Titlebar */}
      <div className="titlebar">
        <div className="brand">
          <div className="brand-mark"><Icon name="shieldcheck" /></div>
          <div>
            <div className="brand-name"><b></b>Device Control</div>
          </div>
        </div>
        <div className="doc-name">
          <Icon name="doc" className="doc-icn" style={{ width: 16, height: 16 }} />
          <span className="doc-title">{wrapper.payloadDisplayName || 'Untitled policy'}</span>
          {dirty && <span className="doc-dirty" title="Unsaved changes">•</span>}
        </div>
        <div className="bar-spacer"></div>
        <div className="bar-tools">
          <Btn kind="ghost" size="sm" icon="beaker" onClick={() => setSection('simulator')}>Test</Btn>
          <Btn kind="ghost" size="sm" icon="upload" onClick={() => setModal('import')}>Import</Btn>
          <Btn kind="primary" size="sm" icon="download" onClick={() => setModal('export')}>Export</Btn>
        </div>
      </div>

      {/* Body */}
      <div className="app-body">
        {/* Rail */}
        <div className="rail">
          <div className="nav">
            {SECTIONS.map((s) => {
              let badge = null;
              if (s.id === 'groups') badge = <span className="nav-badge">{groups.length}</span>;
              if (s.id === 'rules') badge = <span className="nav-badge">{rules.length}</span>;
              if (s.id === 'validation') badge = errCount > 0 ? <span className="nav-badge err">{errCount}</span> : warnCount > 0 ? <span className="nav-badge warnb">{warnCount}</span> : <span className="nav-badge">0</span>;
              return (
                <button key={s.id} className={'nav-item' + (section === s.id ? ' active' : '')} onClick={() => setSection(s.id)}>
                  <Icon name={s.icon} className="nav-icn" />
                  <span>{s.label}</span>
                  {badge}
                </button>);

            })}
          </div>
          <div className="rail-divider"></div>
          {/* Outline */}
          <div className="rail-head" style={{ padding: '10px 16px 7px' }}>Outline <span className="count">{groups.length + rules.length}</span></div>
          <div className="tree">
            {groups.length > 0 && <div className="rail-head" style={{ paddingTop: 4 }}>Groups</div>}
            {groups.map((g) => {
              const f = flagsFor('groups', g.id);
              return (
                <div key={g.id} className={'tree-node' + (section === 'groups' && selectedId === g.id ? ' active' : '')}
                onClick={() => {setSection('groups');setSelectedId(g.id);}}>
                  <span className="dot" style={{ background: f.error ? 'var(--deny)' : 'var(--y)' }}></span>
                  <span className="t-name">{g.name || 'Untitled'}</span>
                  {f.error > 0 && <Icon name="alert" style={{ width: 12, height: 12, color: 'var(--deny)' }} />}
                </div>);

            })}
            {rules.length > 0 && <div className="rail-head" style={{ paddingTop: 10 }}>Rules</div>}
            {rules.map((r, i) => {
              const f = flagsFor('rules', r.id);
              return (
                <div key={r.id} className={'tree-node' + (section === 'rules' && selectedId === r.id ? ' active' : '')}
                onClick={() => {setSection('rules');setSelectedId(r.id);}}>
                  <span className="t-meta" style={{ width: 14 }}>{i + 1}</span>
                  <span className="t-name">{r.name || 'Untitled'}</span>
                  {f.error > 0 && <Icon name="alert" style={{ width: 12, height: 12, color: 'var(--deny)' }} />}
                </div>);

            })}
          </div>
          <div className="rail-foot">
            <Btn kind="ghost" size="sm" icon="braces" onClick={() => {const s = PG.sampleData();loadPolicy(s.policy, s.wrapper, section);}} title="Reload sample policy">Reset to sample</Btn>
          </div>
        </div>

        {/* Main */}
        <div className="main">
          <div className="editor-col">
            {section === 'source' &&
            <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
                <div style={{ flex: 1, display: 'flex', minWidth: 0 }}>
                  <JsonEditor text={jsonText} onChange={onJsonChange} errors={errors} parseError={parseError} onFormat={formatJson} />
                </div>
              </div>
            }
            {section === 'groups' && <GroupsView policy={policy} setPolicy={updatePolicy} selectedId={selectedId} onSelect={setSelectedId} flagsFor={flagsFor} />}
            {section === 'rules' && <RulesView policy={policy} setPolicy={updatePolicy} selectedId={selectedId} onSelect={setSelectedId} flagsFor={flagsFor} />}
            {section === 'settings' && <SettingsView policy={policy} setPolicy={updatePolicy} />}
            {section === 'simulator' && <SimulatorView policy={policy} />}
            {section === 'validation' && <ValidationView errors={errors} onJump={jumpTo} />}
          </div>

          {/* Helper / Inspector column — shows on source view */}
          {section === 'source' && <SourceHelper policy={policy} errors={errors} onJump={jumpTo} parseError={parseError} />}
        </div>
      </div>

      {/* Status bar */}
      <div className="statusbar">
        <div className={'status-item btnlike ' + (errCount ? 'err' : 'ok')} onClick={() => setSection('validation')}>
          <Icon name={errCount ? 'alert' : 'check'} />{errCount} error{errCount !== 1 ? 's' : ''}
        </div>
        <div className="status-item btnlike warnc" onClick={() => setSection('validation')}>
          <Icon name="warn" />{warnCount} warning{warnCount !== 1 ? 's' : ''}
        </div>
        <div className="status-item mono">{groups.length} groups · {rules.length} rules</div>
        <div className="status-spacer"></div>
        <div className="status-item mono">{parseError ? <span style={{ color: 'var(--deny)' }}>JSON invalid</span> : 'JSON ok'}</div>
        <div className="status-item mono">com.microsoft.wdav</div>
        <div className="status-item mono" style={{ color: 'var(--y-deep)' }}>macOS · System</div>
      </div>

      {modal === 'export' && <ExportModal policy={policy} wrapper={wrapper} setWrapper={setWrapper} errors={errors} toast={toast} onClose={() => setModal(null)} />}
      {modal === 'import' && <ImportModal toast={toast} onClose={() => setModal(null)} onImport={(r) => loadPolicy(r.policy, r.wrapper, 'source')} />}
      <Toasts toasts={toasts} />
    </div>);

}

/* Inspector beside JSON source */
function SourceHelper({ policy, errors, onJump, parseError }) {
  const errs = errors.filter((e) => e.severity === 'error');
  const warns = errors.filter((e) => e.severity === 'warning');
  return (
    <div className="helper-col">
      <div className="helper-head">
        <div className="hh-icn"><Icon name="shieldcheck" /></div>
        <div><div className="helper-title">Live Validation</div><div className="helper-sub">Updates as you type</div></div>
      </div>
      <div className="helper-body">
        {parseError &&
        <div className="val-item error" style={{ cursor: 'default', marginBottom: 14 }}>
            <Icon name="alert" className="vicn" />
            <div><div className="val-msg">Invalid JSON</div><div className="val-where">{parseError.message}{parseError.line ? ' · line ' + parseError.line : ''}</div></div>
          </div>
        }
        {!parseError && errors.length === 0 &&
        <div className="val-clean" style={{ padding: '40px 10px' }}>
            <div className="big"><Icon name="shieldcheck" /></div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-hi)' }}>All checks passing</div>
            <div style={{ fontSize: 12.5 }}>Schema, references, and identifiers are valid.</div>
          </div>
        }
        {errs.length > 0 && <>
          <div className="subhead" style={{ marginTop: 0 }}><Icon name="alert" style={{ width: 13, height: 13, color: 'var(--deny)' }} />{errs.length} error{errs.length !== 1 ? 's' : ''}</div>
          <div className="val-list">{errs.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div>
        </>}
        {warns.length > 0 && <>
          <div className="subhead"><Icon name="warn" style={{ width: 13, height: 13, color: 'var(--warn)' }} />{warns.length} warning{warns.length !== 1 ? 's' : ''}</div>
          <div className="val-list">{warns.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div>
        </>}

        <div className="subhead"><Icon name="info" style={{ width: 13, height: 13 }} />Quick reference</div>
        <div className="kv">
          <span className="k">Schema</span><span className="v">device-control 2019-09</span>
          <span className="k">Payload type</span><span className="v">com.microsoft.wdav</span>
          <span className="k">Operators</span><span className="v">all · any · and · or · not</span>
          <span className="k">Enforcement</span><span className="v">allow · deny · audit</span>
        </div>
      </div>
    </div>);

}

function Toasts({ toasts }) {
  return (
    <div className="toast-wrap">
      {toasts.map((t) =>
      <div key={t.id} className={'toast ' + t.kind}>
          <Icon name={t.kind === 'err' ? 'alert' : 'check'} style={{ color: t.kind === 'err' ? 'var(--deny)' : 'var(--allow)' }} />{t.msg}
        </div>
      )}
    </div>);

}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);