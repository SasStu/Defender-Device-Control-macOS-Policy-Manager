/* query-builder.jsx — recursive device-matching query builder */

const QB_NEST = ['any', 'or', 'all', 'and', 'not'];
function isQueryNode(n) { return n && QB_NEST.indexOf(n.$type) !== -1; }
function isAllType(t) { return t === 'all' || t === 'and'; }

function newClause(type) {
  const meta = PG.CLAUSE_TYPES.find((c) => c.type === type) || PG.CLAUSE_TYPES[0];
  let value = '';
  if (meta.valueKind === 'enum') value = (PG.ENUM_VALUES[meta.enumKey][0] || {}).value || '';
  if (meta.valueKind === 'number') value = 0;
  return { $type: type, value: value };
}
function newQuery() { return { $type: 'all', clauses: [newClause('primaryId')] }; }
function newNot() { return { $type: 'not', query: { $type: 'any', clauses: [newClause('vendorId')] } }; }

function ClauseValue({ clause, onChange, groups, selfGroupId }) {
  const meta = PG.CLAUSE_TYPES.find((c) => c.type === clause.$type);
  if (!meta) return null;
  if (meta.valueKind === 'enum') {
    const opts = PG.ENUM_VALUES[meta.enumKey] || [];
    return (
      <select className="csel" value={clause.value} onChange={(e) => onChange({ ...clause, value: e.target.value })} style={{ maxWidth: 170 }}>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (meta.valueKind === 'groupRef') {
    const others = (groups || []).filter((g) => g.id !== selfGroupId);
    return (
      <select className="csel" value={clause.value} onChange={(e) => onChange({ ...clause, value: e.target.value })} style={{ maxWidth: 200 }}>
        <option value="">— select group —</option>
        {others.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
    );
  }
  const isHex = meta.valueKind === 'hex4';
  const bad = isHex && clause.value && !PG.HEX4_RE.test(String(clause.value));
  return (
    <input
      className="cval" value={clause.value}
      placeholder={meta.hint}
      maxLength={isHex ? 4 : undefined}
      type={meta.valueKind === 'number' ? 'number' : 'text'}
      style={bad ? { borderColor: 'var(--deny)' } : null}
      onChange={(e) => {
        let v = e.target.value;
        if (meta.valueKind === 'number') v = e.target.value === '' ? '' : Number(e.target.value);
        onChange({ ...clause, value: v });
      }}
    />
  );
}

function ClauseRow({ clause, onChange, onDelete, groups, selfGroupId }) {
  return (
    <div className="qb-clause">
      {clause.$type === 'primaryId' && PRIMARY_ICON[clause.value] &&
        <Icon name={PRIMARY_ICON[clause.value]} style={{ width: 14, height: 14, color: 'var(--ink-mid)', flex: 'none' }} />}
      <select className="csel ckey" value={clause.$type}
        onChange={(e) => onChange(newClause(e.target.value))} style={{ color: 'var(--y)' }}>
        {PG.CLAUSE_TYPES.map((c) => (
          <option key={c.type} value={c.type}>{c.label}{c.schema ? '' : ' (ext)'}</option>
        ))}
      </select>
      <span className="qb-conn">is</span>
      <ClauseValue clause={clause} onChange={onChange} groups={groups} selfGroupId={selfGroupId} />
      <div className="qb-spacer"></div>
      <span className="qb-x" title="Remove condition" onClick={onDelete}><Icon name="x" style={{ width: 14, height: 14 }} /></span>
    </div>
  );
}

function QueryNode({ node, onChange, onDelete, depth, groups, selfGroupId, root }) {
  depth = depth || 0;

  // NOT wrapper
  if (node.$type === 'not') {
    return (
      <div className={'qb-group not'}>
        <div className="qb-grouphead">
          <span className="qb-not-badge">NOT</span>
          <span className="qb-conn">none of the following may match</span>
          <div className="qb-spacer"></div>
          {!root && <span className="qb-x" title="Remove NOT" onClick={onDelete}><Icon name="x" style={{ width: 14, height: 14 }} /></span>}
        </div>
        <div className="qb-children">
          <QueryNode node={node.query} depth={depth + 1} groups={groups} selfGroupId={selfGroupId}
            onChange={(q) => onChange({ ...node, query: q })} />
        </div>
      </div>
    );
  }

  // binary node
  const clauses = node.clauses || [];
  const setClause = (i, c) => onChange({ ...node, clauses: clauses.map((x, j) => (j === i ? c : x)) });
  const delAt = (i) => onChange({ ...node, clauses: clauses.filter((_, j) => j !== i) });
  const add = (c) => onChange({ ...node, clauses: [...clauses, c] });
  const all = isAllType(node.$type);

  return (
    <div className={'qb-group depth' + Math.min(depth, 2)}>
      <div className="qb-grouphead">
        <div className="qb-op">
          <button className={all ? 'on' : ''} onClick={() => onChange({ ...node, $type: 'all' })}>ALL</button>
          <button className={!all ? 'on' : ''} onClick={() => onChange({ ...node, $type: 'any' })}>ANY</button>
        </div>
        <span className="qb-conn">{all ? 'of these must match (AND)' : 'of these may match (OR)'}</span>
        <div className="qb-spacer"></div>
        {!root && <span className="qb-x" title="Remove group" onClick={onDelete}><Icon name="x" style={{ width: 14, height: 14 }} /></span>}
      </div>
      <div className="qb-children">
        {clauses.map((c, i) => (
          <div key={i}>
            {i > 0 && <div className="qb-conn" style={{ margin: '1px 0 1px 6px' }}>{all ? 'and' : 'or'}</div>}
            {isQueryNode(c)
              ? <QueryNode node={c} depth={depth + 1} groups={groups} selfGroupId={selfGroupId}
                  onChange={(q) => setClause(i, q)} onDelete={() => delAt(i)} />
              : <ClauseRow clause={c} groups={groups} selfGroupId={selfGroupId}
                  onChange={(nc) => setClause(i, nc)} onDelete={() => delAt(i)} />}
          </div>
        ))}
        {clauses.length === 0 && <div className="muted" style={{ fontSize: 11.5, padding: '4px 6px' }}>No conditions — this group matches nothing.</div>}
        <div className="qb-add">
          <button className="qb-addbtn" onClick={() => add(newClause('primaryId'))}><Icon name="plus" style={{ width: 12, height: 12 }} />condition</button>
          <button className="qb-addbtn" onClick={() => add(newQuery())}><Icon name="layers" style={{ width: 12, height: 12 }} />nested group</button>
          <button className="qb-addbtn" onClick={() => add(newNot())}><Icon name="unlink" style={{ width: 12, height: 12 }} />NOT group</button>
        </div>
      </div>
    </div>
  );
}

function QueryBuilder({ query, onChange, groups, selfGroupId }) {
  return (
    <div className="qb">
      <QueryNode node={query} root onChange={onChange} groups={groups} selfGroupId={selfGroupId} depth={0} />
    </div>
  );
}

Object.assign(window, { QueryBuilder, QueryNode, newQuery, newNot, newClause });
