import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Folder, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { cx, Modal } from './bits.jsx';

/** Ctrl K: jump to any note, workspace or action from the keyboard. */
export default function Palette({ onClose, onNew }) {
  const { notes, folders } = useApp(), go = useNavigate();
  const [q, setQ] = useState(''), [deep, setDeep] = useState([]), [at, setAt] = useState(0), list = useRef();
  useEffect(() => {
    setAt(0); if (q.trim().length < 3) { setDeep([]); return; }
    const id = setTimeout(() => api.get(`/notes/search?q=${encodeURIComponent(q)}`).then((r) => setDeep(r.results)).catch(() => {}), 280);
    return () => clearTimeout(id);
  }, [q]);
  const items = useMemo(() => {
    const t = q.trim().toLowerCase(), has = (s) => s.toLowerCase().includes(t);
    const near = notes.filter((n) => has(n.title) || n.tags.some(has)), more = deep.filter((d) => !near.some((n) => n._id === d._id));
    return [
      ...[...near, ...more].slice(0, 8).map((n) => ({ key: n._id, Icon: FileText, label: n.title, hint: more.includes(n) ? 'Close in meaning' : n.contentPreview, run: () => go(`/note/${n._id}`) })),
      ...folders.filter((f) => t && has(f.name)).map((f) => ({ key: f._id, Icon: Folder, label: f.name, hint: 'Workspace', run: () => go(`/app?in=${f._id}`) })),
      ...(t ? [{ key: 'ask', Icon: Sparkles, label: `Ask GlazeAI: ${q}`, hint: '', run: () => go(`/ask?q=${encodeURIComponent(q)}`) }] : []),
      ...[{ key: 'new', Icon: Plus, label: 'New note', run: onNew }, { key: 'bin', Icon: Trash2, label: 'Open the bin', run: () => go('/bin') }].filter((x) => !t || has(x.label)),
    ];
  }, [q, notes, folders, deep, go, onNew]);
  const pick = (i) => { onClose(); i?.run(); };
  const key = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); const next = (at + step + items.length) % items.length; setAt(next); list.current.children[next]?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); pick(items[at]); }
  };
  return (
    <Modal title="Go to" onClose={onClose} width={600}>
      <label className="field"><Search size={18} aria-hidden="true" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder="A note, a workspace or a question" aria-label="Go to" role="combobox" aria-expanded="true" aria-controls="goto" aria-activedescendant={items[at] && `go-${items[at].key}`} /></label>
      <ul className="goto" id="goto" role="listbox" ref={list}>{items.map(({ key: k, Icon, label, hint }, i) => <li key={k} id={`go-${k}`} role="option" aria-selected={i === at} className={cx(i === at && 'on')} onPointerMove={() => setAt(i)} onClick={() => pick(items[i])}><Icon size={16} /><b>{label}</b><span>{hint}</span></li>)}</ul>
    </Modal>
  );
}
