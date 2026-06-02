import { Icon } from './icons'
import type { ValidationError } from '../lib/types'
import { shortId } from '../lib/constants'

interface ValItemProps {
  item: ValidationError
  onJump?: (item: ValidationError) => void
}

export function ValItem({ item, onJump }: ValItemProps) {
  return (
    <div className={`val-item ${item.severity}`} onClick={() => onJump?.(item)}>
      <Icon name={item.severity === 'error' ? 'alert' : 'warn'} className="vicn" />
      <div style={{ flex: 1 }}>
        <div className="val-msg">{item.message}</div>
        <div className="val-where">
          {item.scope ? `in ${item.scope}` : ''}
          {item.refId ? ` · ${shortId(item.refId)}` : ''}
          {onJump ? ' → click to open' : ''}
        </div>
      </div>
      {onJump && <Icon name="chevright" style={{ width: 15, height: 15, color: 'var(--ink-dim)' }} />}
    </div>
  )
}

interface SourceHelperProps {
  errors: ValidationError[]
  parseError: { message: string; line: number | null } | null
  onJump: (item: ValidationError) => void
}

export function SourceHelper({ errors, parseError, onJump }: SourceHelperProps) {
  const errs  = errors.filter(e => e.severity === 'error')
  const warns = errors.filter(e => e.severity === 'warning')

  return (
    <div className="helper-col">
      <div className="helper-head">
        <div className="hh-icn"><Icon name="shieldcheck" /></div>
        <div>
          <div className="helper-title">Live Validation</div>
          <div className="helper-sub">Updates as you type</div>
        </div>
      </div>
      <div className="helper-body">
        {parseError && (
          <div className="val-item error" style={{ cursor: 'default', marginBottom: 14 }}>
            <Icon name="alert" className="vicn" />
            <div>
              <div className="val-msg">Invalid JSON</div>
              <div className="val-where">{parseError.message}{parseError.line ? ` · line ${parseError.line}` : ''}</div>
            </div>
          </div>
        )}

        {!parseError && errors.length === 0 && (
          <div className="val-clean" style={{ padding: '40px 10px' }}>
            <div className="big"><Icon name="shieldcheck" /></div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-hi)' }}>All checks passing</div>
            <div style={{ fontSize: 12.5 }}>Schema, references, and identifiers are valid.</div>
          </div>
        )}

        {errs.length > 0 && (
          <>
            <div className="subhead" style={{ marginTop: 0 }}>
              <Icon name="alert" style={{ width: 13, height: 13, color: 'var(--deny)' }} />
              {errs.length} error{errs.length !== 1 ? 's' : ''}
            </div>
            <div className="val-list">{errs.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div>
          </>
        )}

        {warns.length > 0 && (
          <>
            <div className="subhead">
              <Icon name="warn" style={{ width: 13, height: 13, color: 'var(--warn)' }} />
              {warns.length} warning{warns.length !== 1 ? 's' : ''}
            </div>
            <div className="val-list">{warns.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div>
          </>
        )}

        <div className="subhead"><Icon name="info" style={{ width: 13, height: 13 }} />Quick reference</div>
        <div className="kv">
          <span className="k">Schema</span><span className="v">device-control 2019-09</span>
          <span className="k">Payload type</span><span className="v">com.microsoft.wdav</span>
          <span className="k">Operators</span><span className="v">all · any · and · or · not</span>
          <span className="k">Enforcement</span><span className="v">allow · deny · audit</span>
        </div>
      </div>
    </div>
  )
}
