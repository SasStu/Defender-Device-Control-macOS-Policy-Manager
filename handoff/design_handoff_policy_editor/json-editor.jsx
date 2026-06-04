/* json-editor.jsx — code-first JSON editor with highlight + gutter */

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function highlightJSON(code) {
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?/g;
  let out = '', last = 0, m;
  while ((m = re.exec(code))) {
    out += escHtml(code.slice(last, m.index));
    last = re.lastIndex;
    if (m[1] !== undefined) {
      if (m[2] !== undefined) out += '<span class="tk-key">' + escHtml(m[1]) + '</span><span class="tk-punc">' + escHtml(m[2]) + '</span>';
      else out += '<span class="tk-str">' + escHtml(m[1]) + '</span>';
    } else if (m[3] !== undefined) out += '<span class="tk-bool">' + escHtml(m[0]) + '</span>';
    else if (m[0] === 'null') out += '<span class="tk-null">null</span>';
    else out += '<span class="tk-num">' + escHtml(m[0]) + '</span>';
  }
  out += escHtml(code.slice(last));
  return out;
}

function JsonEditor({ text, onChange, errors, parseError, onFormat }) {
  const scrollRef = useRef(null);
  const gutterRef = useRef(null);
  const taRef = useRef(null);

  const lines = useMemo(() => text.split('\n'), [text]);

  // map errors → line numbers by locating refId / id strings
  const errorLines = useMemo(() => {
    const set = new Set();
    if (parseError && parseError.line) set.add(parseError.line);
    (errors || []).forEach((e) => {
      if (e.refId) {
        const idx = text.indexOf(e.refId);
        if (idx !== -1) set.add(text.slice(0, idx).split('\n').length);
      }
    });
    return set;
  }, [errors, parseError, text]);

  const onScroll = useCallback(() => {
    const s = scrollRef.current;
    if (gutterRef.current && s) gutterRef.current.style.transform = `translateX(${s.scrollLeft}px)`;
  }, []);

  const handleKey = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = taRef.current;
      const s = ta.selectionStart, en = ta.selectionEnd;
      const nv = text.slice(0, s) + '  ' + text.slice(en);
      onChange(nv);
      requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = s + 2; });
    }
  };

  const errCount = (errors || []).filter((e) => e.severity === 'error').length;

  return (
    <div className="json-wrap">
      <div className="json-toolbar">
        <Icon name="braces" style={{ width: 15, height: 15, color: 'var(--y)' }} />
        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-hi)' }}>policy</span>
        <span className="muted" style={{ fontSize: 11.5, fontFamily: 'var(--mono)' }}>· JSON source</span>
        <div style={{ flex: 1 }}></div>
        <Btn kind="ghost" size="sm" icon="refresh" onClick={onFormat} title="Reformat (2-space)">Format</Btn>
        <Btn kind="ghost" size="sm" icon="copy" onClick={() => navigator.clipboard && navigator.clipboard.writeText(text)} title="Copy JSON">Copy</Btn>
      </div>

      <div className="code-scroll" ref={scrollRef} onScroll={onScroll}>
        <div className="code-host">
          <pre className="gutter" ref={gutterRef} aria-hidden="true">
            {lines.map((_, i) => (
              <span key={i} className={'gl' + (errorLines.has(i + 1) ? ' err' : '')}>{i + 1}{'\n'}</span>
            ))}
          </pre>
          <pre className="code-pre code-pad" dangerouslySetInnerHTML={{ __html: highlightJSON(text) + '\n' }} />
          <textarea
            ref={taRef} className="code-ta code-pad" value={text} spellCheck={false}
            onChange={(e) => onChange(e.target.value)} onKeyDown={handleKey}
            wrap="off" autoCapitalize="off" autoCorrect="off"
          />
        </div>
      </div>

      <div className={'json-status ' + (parseError ? 'bad' : 'ok')}>
        {parseError ? (
          <><Icon name="alert" style={{ width: 14, height: 14 }} /> Parse error{parseError.line ? ' · line ' + parseError.line : ''}: {parseError.message}</>
        ) : errCount > 0 ? (
          <span style={{ color: 'var(--warn)' }}><Icon name="warn" style={{ width: 14, height: 14, verticalAlign: -2 }} /> Valid JSON · {errCount} policy error{errCount > 1 ? 's' : ''} — see Validation</span>
        ) : (
          <><Icon name="check" style={{ width: 14, height: 14 }} /> Valid JSON · schema OK · {lines.length} lines</>
        )}
      </div>
    </div>
  );
}

Object.assign(window, { JsonEditor, highlightJSON });
