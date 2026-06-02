import type { Policy } from '../lib/types'
import { FEATURE_KEYS, CAT_ICON } from '../lib/constants'
import { Icon } from './icons'
import { Field, Segmented, Switch } from './primitives'

interface SettingsViewProps {
  policy: Policy
  setPolicy: (p: Policy) => void
}

export function SettingsView({ policy, setPolicy }: SettingsViewProps) {
  const s        = policy.settings ?? {}
  const features = s.features ?? {}
  const global_  = s.global ?? {}
  const ux       = s.ux ?? {}

  const setS = (patch: Partial<typeof s>) =>
    setPolicy({ ...policy, settings: { ...s, ...patch } })

  const setFeature = (k: string, disable: boolean) =>
    setS({ features: { ...features, [k]: { disable } } })

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div>
          <div className="ch-title">Policy Settings</div>
          <div className="ch-sub">Global enforcement defaults, device-family toggles, and user experience</div>
        </div>
      </div>
      <div className="pad" style={{ maxWidth: 720 }}>

        <div className="subhead">
          <Icon name="power" style={{ width: 13, height: 13 }} />Global default enforcement
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ fontSize: 13, color: 'var(--ink-mid)', marginBottom: 12 }}>
            Applied to any device that no rule matches. The safe baseline is <b style={{ color: 'var(--ink-hi)' }}>deny</b>.
          </div>
          <Segmented
            value={global_.defaultEnforcement ?? 'deny'}
            options={[
              { value: 'allow', label: 'Allow by default' },
              { value: 'deny',  label: 'Deny by default'  },
            ]}
            toneFor={v => v === 'allow' ? 'allow' : 'deny'}
            onChange={v => setS({ global: { ...global_, defaultEnforcement: v as 'allow' | 'deny' } })}
          />
        </div>

        <div className="subhead">
          <Icon name="sliders" style={{ width: 13, height: 13 }} />Device family enforcement
        </div>
        <div className="card" style={{ padding: 6 }}>
          {FEATURE_KEYS.map((f, i) => {
            const disabled = (features[f.key as keyof typeof features] as { disable?: boolean } | undefined)?.disable ?? true
            return (
              <div key={f.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 12px', borderBottom: i < FEATURE_KEYS.length - 1 ? '1px solid var(--line)' : 'none' }}>
                <div className="entity-glyph" style={{ width: 28, height: 28, background: 'var(--bg-3)' }}>
                  <Icon name={CAT_ICON[f.key] ?? 'cube'} style={{ width: 15, height: 15 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, color: 'var(--ink-hi)', fontSize: 13.5 }}>{f.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-mid)' }}>
                    {disabled ? 'Device control disabled — devices unaffected' : 'Enforced by matching rules'}
                  </div>
                </div>
                <span style={{ fontSize: 12, color: disabled ? 'var(--ink-dim)' : 'var(--allow)', fontWeight: 600 }}>
                  {disabled ? 'OFF' : 'ON'}
                </span>
                <Switch checked={!disabled} onChange={on => setFeature(f.key, !on)} />
              </div>
            )
          })}
        </div>

        <div className="subhead">
          <Icon name="globe" style={{ width: 13, height: 13 }} />User experience
        </div>
        <div className="card" style={{ padding: 16 }}>
          <Field label="Navigation target URL"
            hint="Where users are sent when they click a blocked-device notification.">
            <input className="input mono" placeholder="https://…"
              value={ux.navigationTarget ?? ''}
              onChange={e => setS({ ux: { ...ux, navigationTarget: e.target.value } })} />
          </Field>
        </div>
      </div>
    </div>
  )
}
