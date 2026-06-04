/* iox.jsx — Import / Export .mobileconfig + Welcome screen */

function ExportModal({ policy, wrapper, setWrapper, errors, onClose, toast }) {
  const errCount = errors.filter((e) => e.severity === 'error').length;
  const xml = useMemo(() => {
    try { return PG.buildMobileconfig(policy, wrapper); } catch (e) { return '<!-- ' + e.message + ' -->'; }
  }, [policy, wrapper]);

  const download = () => {
    const blob = new Blob([xml], { type: 'application/x-apple-aspen-config' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (wrapper.payloadIdentifier || 'device-control').split('.').slice(-1)[0] + '.mobileconfig';
    a.click(); URL.revokeObjectURL(a.href);
    toast('Exported .mobileconfig', 'ok');
  };

  return (
    <Modal wide icon="download" title="Export .mobileconfig" sub="Apple Configuration Profile · com.microsoft.wdav" onClose={onClose}
      foot={<>
        <span className={'status-item ' + (errCount ? 'err' : 'ok')} style={{ height: 30, padding: 0 }}>
          <Icon name={errCount ? 'alert' : 'check'} />{errCount ? errCount + ' error(s) — fix before deploying' : 'Validation passed'}
        </span>
        <div className="spacer"></div>
        <Btn kind="ghost" onClick={onClose}>Close</Btn>
        <Btn kind="ghost" icon="copy" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(xml); toast('XML copied', 'ok'); }}>Copy XML</Btn>
        <Btn kind="primary" icon="download" onClick={download}>Download profile</Btn>
      </>}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        <Field label="Display name"><input className="input" value={wrapper.payloadDisplayName} onChange={(e) => setWrapper({ ...wrapper, payloadDisplayName: e.target.value })} /></Field>
        <Field label="Organization"><input className="input" value={wrapper.payloadOrganization} onChange={(e) => setWrapper({ ...wrapper, payloadOrganization: e.target.value })} /></Field>
        <Field label="Payload identifier"><input className="input mono" value={wrapper.payloadIdentifier} onChange={(e) => setWrapper({ ...wrapper, payloadIdentifier: e.target.value })} /></Field>
        <Field label="Scope">
          <select className="select" value={wrapper.payloadScope} onChange={(e) => setWrapper({ ...wrapper, payloadScope: e.target.value })}>
            <option>System</option><option>User</option>
          </select>
        </Field>
      </div>
      <div className="subhead" style={{ marginTop: 4 }}><Icon name="code" style={{ width: 13, height: 13 }} />Generated profile preview</div>
      <pre className="code-block">{xml}</pre>
    </Modal>
  );
}

function ImportModal({ onClose, onImport, toast }) {
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState(null);
  const fileRef = useRef(null);

  const handleText = (text, name) => {
    try {
      const result = PG.parseMobileconfig(text);
      onImport(result, name);
      toast('Imported ' + (name || 'profile'), 'ok');
      onClose();
    } catch (e) { setErr(e.message); }
  };
  const onFile = (file) => { if (!file) return; const r = new FileReader(); r.onload = () => handleText(String(r.result), file.name); r.readAsText(file); };

  return (
    <Modal icon="upload" title="Import .mobileconfig" sub="Round-trip an existing Defender device-control profile" onClose={onClose}
      foot={<><div className="spacer"></div><Btn kind="ghost" onClick={onClose}>Cancel</Btn><Btn kind="primary" icon="upload" onClick={() => fileRef.current.click()}>Choose file</Btn></>}>
      <div className={'dropzone' + (drag ? ' drag' : '')}
        onClick={() => fileRef.current.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}>
        <Icon name="upload" />
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-hi)' }}>Drop a .mobileconfig file here</div>
        <div style={{ fontSize: 12.5, marginTop: 4 }}>or click to browse · we'll parse the embedded policy JSON</div>
        <input ref={fileRef} type="file" accept=".mobileconfig,.xml,.plist" style={{ display: 'none' }} onChange={(e) => onFile(e.target.files[0])} />
      </div>
      {err && <div className="val-item error" style={{ marginTop: 14, cursor: 'default' }}><Icon name="alert" className="vicn" /><div className="val-msg">{err}</div></div>}
      <div className="muted" style={{ fontSize: 12, marginTop: 14, lineHeight: 1.5 }}>Importing replaces the current policy. The wrapper metadata (UUID, identifier, organization) is preserved for re-export.</div>
    </Modal>
  );
}

function Welcome({ onNew, onSample, onImport }) {
  return (
    <div className="welcome">
      <div className="welcome-inner">
        <div className="welcome-mark"><Icon name="shieldcheck" /></div>
        <h1>Device Control Policy Editor</h1>
        <p>Author, validate, and export Microsoft Defender for Endpoint device-control policies for macOS — code-first, with form helpers and live validation.</p>
        <div className="welcome-actions">
          <button className="wcard" onClick={onNew}>
            <div className="wc-icn"><Icon name="plus" /></div>
            <h3>Start from blank</h3><p>A minimal deny-all baseline you can build on.</p>
          </button>
          <button className="wcard" onClick={onSample}>
            <div className="wc-icn"><Icon name="beaker" /></div>
            <h3>Open sample policy</h3><p>A managed baseline with groups, rules & audit entries.</p>
          </button>
          <button className="wcard" onClick={onImport}>
            <div className="wc-icn"><Icon name="upload" /></div>
            <h3>Import .mobileconfig</h3><p>Round-trip an existing configuration profile.</p>
          </button>
          <button className="wcard" onClick={onSample}>
            <div className="wc-icn"><Icon name="braces" /></div>
            <h3>Paste JSON</h3><p>Drop raw policy JSON into the source editor.</p>
          </button>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { ExportModal, ImportModal, Welcome });
