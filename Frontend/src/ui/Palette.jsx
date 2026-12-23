import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { useApp } from '../state.jsx';
import { rank } from '../lib/search.js';
import { BARE } from '../lib/glaze.js';

/** Ctrl K: go anywhere from the keyboard. */
export default function Palette({ close, create }) {
  const { notes, folders, theme, setTheme } = useApp();
  const [q, setQ] = useState(''), [i, setI] = useState(0);
  const go = useNavigate(), box = useRef(), back = useRef(document.activeElement);
  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    const found = s ? [...new Set([...notes.filter((n) => n.title.toLowerCase().includes(s)), ...rank(s, notes).map((r) => r.note)])] : notes;
    const acts = [['Write a new note', create], ['Switch to ' + (theme === 'dark' ? 'light' : 'dark'), () => setTheme(theme === 'dark' ? 'light' : 'dark')], ...folders.map((f) => [`Open the ${f.name} shelf`, () => go(`/app?shelf=${f._id}`)])].filter(([t]) => !s || t.toLowerCase().includes(s));
    return [...found.slice(0, 7).map((n) => ({ k: n._id, t: n.title || 'Untitled', c: folders.find((f) => f._id === n.folder)?.color || BARE, run: () => go(`/note/${n._id}`) })), ...acts.slice(0, s ? 4 : 2).map(([t, run]) => ({ k: t, t, run }))];
  }, [q, notes, folders, theme, create, go, setTheme]);
  useEffect(() => { gsap.from(box.current, { y: -26, scale: 0.97, autoAlpha: 0, duration: 0.35, ease: 'back.out(1.6)' }); const b = back.current; return () => b?.focus?.(); }, []);
  const run = (x) => { close(); x?.run(); };
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % items.length || 0); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + items.length) % items.length || 0); } else if (e.key === 'Enter') { e.preventDefault(); run(items[i]); } else if (e.key === 'Tab') e.preventDefault();
  };
  return (
    <div className="pal" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="pal-box" ref={box} role="dialog" aria-modal="true" aria-label="Jump to a note" onKeyDown={key}>
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Jump to a note, a shelf or an action" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-activedescendant={items[i] ? `pal-${i}` : undefined} />
        <ul id="pal-list" role="listbox">{items.map((x, n) => <li key={x.k} id={`pal-${n}`} role="option" aria-selected={n === i} style={{ '--g': x.c || 'transparent' }} onPointerMove={() => setI(n)} onClick={() => run(x)}><i className="chip" />{x.t}</li>)}{!items.length && <li className="none">Nothing matches “{q}”.</li>}</ul>
      </div>
    </div>
  );
}
