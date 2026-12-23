import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Menu, Moon, Plus, Search, Sun, X } from 'lucide-react';
import gsap from 'gsap';
import { useApp } from '../state.jsx';
import { hasServer } from '../lib/api.js';
import { resetDemo } from '../lib/demo.js';
import { GLAZES, BARE } from '../lib/glaze.js';
import Palette from './Palette.jsx';
import Mark from './Mark.jsx';

export default function Shell() {
  const { user, signOut, notes, folders, addFolder, removeFolder, patchNote, addNote, theme, setTheme, toast, refresh } = useApp();
  const [open, setOpen] = useState(false), [finder, setFinder] = useState(false), [making, setMaking] = useState(false), [over, setOver] = useState(null);
  const [q] = useSearchParams(), go = useNavigate(), at = useLocation(), side = useRef();
  const shelf = at.pathname === '/app' ? q.get('shelf') : null;
  const create = async () => { const n = await addNote(shelf && shelf !== 'loose' ? { folder: shelf } : {}); if (n) { setOpen(false); go(`/note/${n._id}`, { state: { fresh: true } }); } };
  const latest = useRef(create);
  useEffect(() => { latest.current = create; });

  useEffect(() => {
    const key = (e) => {
      const typing = e.target.closest?.('input,textarea,[contenteditable="true"]');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFinder((v) => !v); }
      else if (location.pathname === '/app' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'n') { e.preventDefault(); latest.current(); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  useEffect(() => { const c = gsap.context(() => gsap.from('.side a, .side .shelf-row', { x: -18, autoAlpha: 0, duration: 0.5, stagger: 0.03, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }), side); return () => c.revert(); }, []);

  const dropOn = (id) => ({
    'data-over': over === id || undefined,
    onDragOver: (e) => { if (e.dataTransfer.types.includes('text/note')) { e.preventDefault(); setOver(id); } }, onDragLeave: () => setOver(null),
    onDrop: (e) => { e.preventDefault(); setOver(null); const n = e.dataTransfer.getData('text/note'); patchNote(n, { folder: id === 'loose' ? null : id }); toast(id === 'loose' ? 'Taken off its shelf' : `Moved to ${folders.find((f) => f._id === id)?.name}`); },
  });
  const count = (id) => notes.filter((n) => (id === 'loose' ? !n.folder : n.folder === id)).length;
  const cls = (id) => (at.pathname === '/app' && (shelf || '') === id ? 'on' : '');

  return (
    <div className="shell" data-open={open || undefined}>
      <header className="topbar"><button type="button" className="ico" aria-label="Open the menu" onClick={() => setOpen(true)}><Menu size={20} /></button><Link to="/app" className="brand"><Mark />GlazeNotes</Link><button type="button" className="ico" aria-label="New note" onClick={create}><Plus size={20} /></button></header>
      <div className="veil" onClick={() => setOpen(false)} />
      <aside className="side" ref={side} onClick={(e) => e.target.closest('a') && setOpen(false)}>
        <div className="side-top"><Link to="/" className="brand"><Mark />GlazeNotes</Link><button type="button" className="ico side-x" aria-label="Close the menu" onClick={() => setOpen(false)}><X size={20} /></button></div>
        <button type="button" className="btn" onClick={create}>New note<kbd>N</kbd></button>
        <button type="button" className="finder-btn" onClick={() => setFinder(true)}><Search size={16} />Jump to a note<kbd>Ctrl K</kbd></button>
        <nav aria-label="Shelves">
          <NavLink to="/app" end className={cls('')}>All notes<b>{notes.length}</b></NavLink>
          <NavLink to="/app?pinned=1" className={() => (q.get('pinned') ? 'on' : '')}>Pinned<b>{notes.filter((n) => n.isPinned).length}</b></NavLink>
          <h2>Shelves</h2>
          {folders.map((f) => (
            <div key={f._id} className="shelf-row" {...dropOn(f._id)}>
              <NavLink to={`/app?shelf=${f._id}`} className={() => cls(f._id)} style={{ '--g': f.color || BARE }}><i className="chip" />{f.name}<b>{count(f._id)}</b></NavLink>
              <button type="button" className="ico" aria-label={`Remove the shelf ${f.name}. Its notes are kept.`} onClick={() => { removeFolder(f._id); if (shelf === f._id) go('/app'); toast(`Removed ${f.name}. Its notes are still here.`); }}><X size={14} /></button>
            </div>
          ))}
          {count('loose') > 0 && folders.length > 0 && <div className="shelf-row" {...dropOn('loose')}><NavLink to="/app?shelf=loose" className={() => cls('loose')} style={{ '--g': BARE }}><i className="chip" />No shelf<b>{count('loose')}</b></NavLink></div>}
          {making ? <NewShelf done={() => setMaking(false)} add={addFolder} /> : <button type="button" className="link" onClick={() => setMaking(true)}><Plus size={15} />Add a shelf</button>}
        </nav>
        <div className="side-end">
          {user.demo && <div className="demo-note"><p>You’re trying GlazeNotes. Everything stays in this browser.</p><button type="button" className="link" onClick={() => { resetDemo(); refresh(); go('/app'); toast('The demo is back to how it started'); }}>Start over</button>{hasServer && <Link to="/auth?new=1" className="link">Create an account</Link>}</div>}
          <div className="who"><span>{user.name}</span>
            <button type="button" className="ico" aria-label={theme === 'dark' ? 'Switch to light' : 'Switch to dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
            <button type="button" className="link" onClick={() => { signOut(); go('/'); }}>{user.demo ? 'Leave' : 'Sign out'}</button></div>
        </div>
      </aside>
      <main className="main" id="main"><Outlet context={{ create }} /></main>
      {finder && <Palette close={() => setFinder(false)} create={create} />}
    </div>
  );
}

function NewShelf({ done, add }) {
  const [name, setName] = useState(''), [color, setColor] = useState(GLAZES[4][1]);
  return (
    <form className="new-shelf" onSubmit={async (e) => { e.preventDefault(); if (name.trim() && await add(name.trim(), color)) done(); }} onKeyDown={(e) => e.key === 'Escape' && done()}>
      <label><span className="sr">Shelf name</span><input autoFocus value={name} maxLength={40} placeholder="Name this shelf" onChange={(e) => setName(e.target.value)} /></label>
      <div className="pots" role="radiogroup" aria-label="Glaze">{GLAZES.map(([n, c]) => <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={n} title={n} style={{ '--g': c }} onClick={() => setColor(c)} />)}</div>
      <div className="row"><button type="submit" className="btn small" disabled={!name.trim()}>Add shelf</button><button type="button" className="link" onClick={done}>Cancel</button></div>
    </form>
  );
}
