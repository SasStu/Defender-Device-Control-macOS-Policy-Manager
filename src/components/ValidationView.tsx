import type { ValidationError } from '../lib/types'
import { Icon } from './icons'
import { ValItem } from './SourceHelper'

interface ValidationViewProps {
  errors: ValidationError[]
  onJump: (item: ValidationError) => void
}

export function ValidationView({ errors, onJump }: ValidationViewProps) {
  const errs  = errors.filter(e => e.severity === 'error')
  const warns = errors.filter(e => e.severity === 'warning')

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div>
          <div className="ch-title">Validation</div>
          <div className="ch-sub">Schema conformance + semantic checks (dangling refs, duplicate UUIDs)</div>
        </div>
        <div className="ch-actions">
          <span className={`status-item ${errs.length ? 'err' : 'ok'}`} style={{ height: 32 }}>
            <Icon name={errs.length ? 'alert' : 'check'} />{errs.length} error{errs.length !== 1 ? 's' : ''}
          </span>
          <span className="status-item warnc" style={{ height: 32 }}>
            <Icon name="warn" />{warns.length} warning{warns.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>
      <div className="pad" style={{ maxWidth: 760 }}>
        {errors.length === 0 && (
          <div className="val-clean">
            <div className="big"><Icon name="shieldcheck" /></div>
            <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--ink-hi)' }}>Policy is valid</div>
            <div style={{ fontSize: 13.5, maxWidth: 380 }}>
              No schema violations, dangling references, or duplicate identifiers. Ready to export as{' '}
              <span style={{ fontFamily: 'var(--mono)' }}>.mobileconfig</span>.
            </div>
          </div>
        )}
        {errs.length > 0 && (
          <>
            <div className="subhead" style={{ marginTop: 0 }}>
              <Icon name="alert" style={{ width: 13, height: 13, color: 'var(--deny)' }} />
              Errors · must fix before export
            </div>
            <div className="val-list">{errs.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div>
          </>
        )}
        {warns.length > 0 && (
          <>
            <div className="subhead">
              <Icon name="warn" style={{ width: 13, height: 13, color: 'var(--warn)' }} />Warnings
            </div>
            <div className="val-list">{warns.map((e, i) => <ValItem key={i} item={e} onJump={onJump} />)}</div>
          </>
        )}
      </div>
    </div>
  )
}
