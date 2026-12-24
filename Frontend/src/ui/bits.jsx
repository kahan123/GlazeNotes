import { Component, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { useApp } from '../state.jsx';

export const cx = (...a) => a.filter(Boolean).join(' ');
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const when = (d) => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return 'Yesterday';
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(s > 2.6e7 && { year: 'numeric' }) });
};

export const Logo = ({ size = 40 }) => <span className="logo" style={{ width: size, height: size }}><img src="/logo.png" alt="" width={size * 0.62} height={size * 0.62} /></span>;
export const Busy = ({ text = 'Working' }) => <div className="busy" role="status"><i /><p>{text}</p></div>;
export const Dots = () => <span className="dots" role="status" aria-label="GlazeAI is writing"><i /><i /><i /></span>;

/** Children rise in one after another, once. */
export function Rise({ children, deps = [], ...rest }) {
  const el = useRef();
  useEffect(() => {
    if (still() || !el.current.children.length) return;
    const ctx = gsap.context(() => gsap.from([...el.current.children], { y: 26, autoAlpha: 0, scale: 0.97, duration: 0.6, stagger: 0.045, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }), el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return <div ref={el} {...rest}>{children}</div>;
}

export function Modal({ title, onClose, children, width = 480 }) {
  const box = useRef(), back = useRef(document.activeElement);
  useEffect(() => {
    const opener = back.current;
    if (!still()) gsap.fromTo(box.current, { y: 30, scale: 0.94, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.45, ease: 'back.out(1.5)' });
    (box.current.querySelector('[autofocus],input,textarea') || box.current.querySelector('button')).focus();
    const key = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key !== 'Tab') return;
      const f = box.current.querySelectorAll('a[href],button:not([disabled]),input,textarea,select'), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('keydown', key, true); opener?.focus?.(); };
  }, [onClose]);
  return (
    <div className="veil" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal panel" ref={box} role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        <header><h2>{title}</h2><button type="button" className="icon" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
        {children}
      </div>
    </div>
  );
}
export function Confirm({ title, text, yes = 'Delete', onYes, onClose }) {
  return (
    <Modal title={title} onClose={onClose} width={420}>
      <p>{text}</p>
      <div className="row end"><button type="button" className="btn soft" onClick={onClose}>Cancel</button><button type="button" className="btn danger" onClick={() => { onClose(); onYes(); }}>{yes}</button></div>
    </Modal>
  );
}
/** If a page breaks, say so and offer a way out instead of showing nothing. */
export class Safe extends Component {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    if (!this.state.broke) return this.props.children;
    return <main className="lost"><div className="panel"><h1>This page broke</h1><p>Your notes are safe on the server.</p><button type="button" className="btn" onClick={() => location.assign('/app')}>Open my notes</button></div></main>;
  }
}
export function Toasts() {
  const { toasts, fail } = useApp();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className="toast">{t.text}{t.action && <button type="button" onClick={() => t.action.run().catch(fail)}>{t.action.label}</button>}</div>)}
    </div>
  );
}
