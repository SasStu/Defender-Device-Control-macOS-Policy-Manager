/* ui-core.jsx — shared primitives + icon set. Exported to window. */
const { useState, useEffect, useRef, useCallback, useMemo } = React;

/* ---------------- Icons (stroke, 24 viewbox) ---------------- */
function Icon({ name, className, style }) {
  const p = ICONS[name] || ICONS.dot;
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: p }} />
  );
}
const ICONS = {
  dot: '<circle cx="12" cy="12" r="3"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/>',
  shieldcheck: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 16l9 5 9-5"/>',
  rules: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  group: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="14" r="3"/><path d="M3 19c0-2.2 2.2-4 5-4M21 19c0-2.2-2.2-4-5-4"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h7M15 18h5"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',
  braces: '<path d="M8 4c-2 0-2 2-2 4s0 3-2 4c2 1 2 2 2 4s0 4 2 4M16 4c2 0 2 2 2 4s0 3 2 4c-2 1-2 2-2 4s0 4-2 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 13h10l1-13"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h8"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>',
  refresh: '<path d="M4 12a8 8 0 0114-5l2 2M20 12a8 8 0 01-14 5l-2-2"/><path d="M18 4v5h-5M6 20v-5h5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12l5 5 9-11"/>',
  chevdown: '<path d="M6 9l6 6 6-6"/>',
  chevright: '<path d="M9 6l6 6-6 6"/>',
  alert: '<path d="M12 3l9 16H3l9-16z"/><path d="M12 10v4M12 17v.5"/>',
  warn: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16v.3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.3"/>',
  doc: '<path d="M6 3h8l4 4v14H6V3z"/><path d="M14 3v4h4"/>',
  file: '<path d="M6 3h8l4 4v14H6V3z"/><path d="M14 3v4h4"/>',
  usb: '<circle cx="12" cy="19" r="2"/><path d="M12 17V5M12 5l-2 3h4l-2-3zM9 12l-3 2v2M9 12l3 0M15 10l3-1v3"/>',
  apple: '<path d="M16 13c0 3-2 6-4 6s-2-1-4 0-3-3-3-6 2-5 4-5c1 0 2 1 3 1s2-1 3-1c1 0 2 1 1 2"/><path d="M13 5c1-1 1-2 1-2s-2 0-2 2"/>',
  bluetooth: '<path d="M8 7l8 10-4 3V4l4 3-8 10"/>',
  device: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
  link: '<path d="M10 14a4 4 0 005.6 0l3-3a4 4 0 00-5.6-5.6l-1 1M14 10a4 4 0 00-5.6 0l-3 3a4 4 0 005.6 5.6l1-1"/>',
  unlink: '<path d="M9 15l-2 2a3.5 3.5 0 01-5-5l2-2M15 9l2-2a3.5 3.5 0 015 5l-2 2M8 4V2M4 8H2M20 16h2M16 20v2"/>',
  bolt: '<path d="M13 3L5 13h6l-1 8 8-10h-6l1-8z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  play: '<path d="M7 4l13 8-13 8V4z"/>',
  beaker: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/><path d="M7 15h10"/>',
  hash: '<path d="M5 9h14M5 15h14M9 4l-2 16M17 4l-2 16"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18"/>',
  filter: '<path d="M4 5h16l-6 7v6l-4 2v-8L4 5z"/>',
  folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/>',
  power: '<path d="M12 3v9M6.5 7a8 8 0 1011 0"/>',
};

function Btn({ kind, size, icon, children, onClick, disabled, title, className }) {
  const cls = ['btn', kind || '', size || '', className || ''].filter(Boolean).join(' ');
  return (
    <button className={cls} onClick={onClick} disabled={disabled} title={title}>
      {icon && <Icon name={icon} />}{children}
    </button>
  );
}

function Pill({ tone, children, mono }) {
  return <span className={'pill ' + (tone || '') + (mono ? ' mono' : '')}>{children}</span>;
}

function Switch({ checked, onChange }) {
  return (
    <label className="switch" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="track"></span><span className="knob"></span>
    </label>
  );
}

function Check({ on, onClick, children }) {
  return (
    <button className={'check' + (on ? ' on' : '')} onClick={onClick} type="button">
      <span className="box"><Icon name="check" /></span>
      <span>{children}</span>
    </button>
  );
}

function Field({ label, hint, children }) {
  return (
    <div className="field">
      {label && <label className="field-label">{label}</label>}
      {children}
      {hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}

function Segmented({ value, options, onChange, toneFor }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.value}
          className={(value === o.value ? 'on ' : '') + (value === o.value && toneFor ? toneFor(o.value) : '')}
          onClick={() => onChange(o.value)} title={o.desc || ''}>
          {o.icon && <Icon name={o.icon} />}{o.label}
        </button>
      ))}
    </div>
  );
}

function Modal({ title, sub, icon, onClose, children, foot, wide }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'modal' + (wide ? ' wide' : '')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          {icon && <div className="hh-icn" style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--y-soft)', color: 'var(--y)', display: 'grid', placeItems: 'center' }}><Icon name={icon} /></div>}
          <div>
            <div className="mh-title">{title}</div>
            {sub && <div className="mh-sub">{sub}</div>}
          </div>
          <button className="x-btn" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  );
}

/* device category → icon */
const CAT_ICON = {
  removableMedia: 'usb', appleDevice: 'apple', portableDevice: 'device',
  bluetoothDevice: 'bluetooth', generic: 'cube',
};
const PRIMARY_ICON = {
  removable_media_devices: 'usb', apple_devices: 'apple',
  bluetooth_devices: 'bluetooth', portable_devices: 'device',
};

Object.assign(window, {
  Icon, ICONS, Btn, Pill, Switch, Check, Field, Segmented, Modal,
  CAT_ICON, PRIMARY_ICON,
  useState, useEffect, useRef, useCallback, useMemo,
});
