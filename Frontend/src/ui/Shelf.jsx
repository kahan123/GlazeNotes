import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowUp, Search, X } from 'lucide-react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { useApp } from '../state.jsx';
import api, { why } from '../lib/api.js';
import { rank } from '../lib/search.js';
import { glazeOf, paint } from '../lib/glaze.js';
import Tile from './Tile.jsx';
import Markdown from '../lib/markdown.jsx';

gsap.registerPlugin(Flip);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isQuestion = (s) => /\?\s*$|^(what|when|where|who|why|how|which|do|does|did|is|are|can|should|kya|kab|kahan|kaise)\b/i.test(s.trim());

export default function Shelf() {
  const { user, notes, folders, status, problem, refresh, patchNote, removeNote } = useApp();
  const { create } = useOutletContext();
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const shelf = params.get('shelf'), pinned = params.get('pinned'), tag = params.get('tag');
  const [text, setText] = useState(''), [sort, setSort] = useState('new'), [remote, setRemote] = useState(null), [answer, setAnswer] = useState(null);
  const grid = useRef(), before = useRef(null), entered = useRef(false);
  const q = text.trim();

  const pool = useMemo(() => notes.filter((n) => (!shelf || (shelf === 'loose' ? !n.folder : n.folder === shelf)) && (!pinned || n.isPinned) && (!tag || n.tags?.includes(tag))), [notes, shelf, pinned, tag]);
  const tags = useMemo(() => { const m = new Map(); notes.forEach((n) => (!shelf || n.folder === shelf) && n.tags?.forEach((t) => m.set(t, (m.get(t) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => t); }, [notes, shelf]);
  // results appear at once from what is loaded; the server then refines them for signed-in people
  const shown = useMemo(() => {
    if (q) { const local = rank(q, pool), r = remote?.q === q ? remote.results.filter((x) => pool.some((n) => n._id === x._id)) : null; return r?.length ? r.map((x) => ({ note: pool.find((n) => n._id === x._id), score: Math.min(1, x.similarityScore) })) : local; }
    const s = [...pool]; if (sort === 'az') s.sort((a, b) => a.title.localeCompare(b.title)); if (sort === 'old') s.sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));
    return s.map((note) => ({ note }));
  }, [q, pool, remote, sort]);
  useEffect(() => { if (!q || user.demo) return; const t = setTimeout(() => api.get(`/notes/search?q=${encodeURIComponent(q)}`).then(({ data }) => setRemote({ q, results: data.results })).catch(() => {}), 380); return () => clearTimeout(t); }, [q, user.demo]);

  // the editor is big: fetch it before anyone needs it
  useEffect(() => { const t = setTimeout(() => import('./Editor.jsx'), 1200); return () => clearTimeout(t); }, []);

  // tiles slide to their new places whenever the order changes
  const order = shown.map((s) => s.note._id).join();
  const capture = () => { if (grid.current && !calm()) before.current = Flip.getState(grid.current.querySelectorAll('.tile')); };
  useLayoutEffect(() => {
    const tiles = grid.current?.querySelectorAll('.tile'); if (!tiles?.length || calm()) return;
    if (!entered.current) {
      entered.current = true;
      gsap.timeline().from(tiles, { y: 46, autoAlpha: 0, duration: 0.7, stagger: { each: 0.045, from: 'start' }, ease: 'power4.out', clearProps: 'transform,opacity,visibility' })
        .from([...tiles].map((t) => t.querySelector('.drip')), { scaleY: 0, duration: 1.1, stagger: 0.045, ease: 'elastic.out(1,.7)' }, 0.25); // the glaze runs
    } else if (before.current) Flip.from(before.current, { targets: tiles, duration: 0.55, ease: 'power3.inOut', stagger: 0.012, absolute: false, onEnter: (e) => gsap.fromTo(e, { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.4, clearProps: 'transform,opacity,visibility' }) });
    before.current = null;
  }, [order]);

  const open = (note, el) => {
    if (!el || calm()) { go(`/note/${note._id}`); return; }
    const a = el.getBoundingClientRect(), b = document.getElementById('main').getBoundingClientRect(), pour = document.createElement('div');
    pour.className = 'pour'; Object.entries(paint(glazeOf(note, folders))).forEach(([k, v]) => pour.style.setProperty(k, v)); document.body.append(pour);
    gsap.set(pour, { left: a.left, top: a.top, width: a.width, height: a.height - 46, borderRadius: 18 });
    gsap.timeline({ onComplete: () => pour.remove() }).to(pour, { left: b.left, top: 0, width: b.width, height: Math.min(innerHeight * 0.36, 300), borderRadius: 0, duration: 0.55, ease: 'expo.inOut' }).add(() => go(`/note/${note._id}`), 0.42).to(pour, { autoAlpha: 0, duration: 0.3 }, 0.78);
  };
  const ask = async (e) => {
    e?.preventDefault(); if (!q) return; setAnswer({ q, busy: true });
    try { const { data } = await api.post('/ai/ask', { question: q }); setAnswer({ q, ...data }); } catch (err) { setAnswer({ q, error: why(err, 'The question didn’t go through. Try again.') }); }
  };
  const change = (v) => { capture(); setText(v); if (!v.trim()) setAnswer(null); };
  const setTag = (t) => { capture(); const p = new URLSearchParams(params); if (t && t !== tag) p.set('tag', t); else p.delete('tag'); setParams(p); };
  const name = shelf === 'loose' ? 'No shelf' : shelf ? folders.find((f) => f._id === shelf)?.name || 'Shelf' : pinned ? 'Pinned' : 'All notes';

  return (
    <div className="shelf">
      <header className="shelf-head"><h1>{name}</h1>
        <label className="sort"><span className="sr">Order</span><select value={sort} onChange={(e) => { capture(); setSort(e.target.value); }}><option value="new">Newest first</option><option value="old">Oldest first</option><option value="az">A to Z</option></select></label></header>
      <form className="ask" onSubmit={ask} role="search">
        <Search size={20} aria-hidden="true" />
        <input value={text} onChange={(e) => change(e.target.value)} placeholder="Search, or ask your notes a question" aria-label="Search, or ask your notes a question" onKeyDown={(e) => e.key === 'Escape' && change('')} />
        {text && <button type="button" className="ico" aria-label="Clear" onClick={() => change('')}><X size={18} /></button>}
        <button type="submit" className="btn small" data-hot={isQuestion(q) || undefined} disabled={!q}>Ask<ArrowUp size={16} /></button>
      </form>
      {answer && <Answer a={answer} open={(id) => go(`/note/${id}`)} close={() => setAnswer(null)} />}
      {tags.length > 0 && <div className="tags" role="group" aria-label="Filter by tag">{tags.map((t) => <button key={t} type="button" aria-pressed={t === tag} onClick={() => setTag(t)}>{t}</button>)}</div>}
      {status === 'loading' && <div className="grid" aria-busy="true">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="tile blank" />)}</div>}
      {status === 'error' && <div className="empty"><h2>Your notes didn’t load</h2><p>{problem}</p><button type="button" className="btn" onClick={refresh}>Try again</button></div>}
      {status === 'ready' && shown.length > 0 && <div className="grid" ref={grid}>{shown.map(({ note, score }) => <Tile key={note._id} note={note} folders={folders} score={q ? score : 0} onOpen={open} onPin={(n) => { capture(); patchNote(n._id, { isPinned: !n.isPinned }); }} onDelete={(n) => { capture(); removeNote(n); }} />)}</div>}
      {status === 'ready' && !shown.length && (q
        ? <div className="empty"><h2>No note mentions that</h2><p>Try fewer words, or a different one. Search also understands related words.</p><button type="button" className="btn" onClick={() => change('')}>Clear the search</button></div>
        : <div className="empty"><h2>This shelf is empty</h2><p>{pinned ? 'Pin a note and it stays here, on top.' : 'Write the first note, or drag one here from another shelf.'}</p>{!pinned && <button type="button" className="btn" onClick={create}>Write a note</button>}</div>)}
    </div>
  );
}

function Answer({ a, open, close }) {
  const box = useRef();
  useEffect(() => { if (!a.busy && !calm()) gsap.from(box.current.querySelectorAll('.md > *, .md li, .src button'), { y: 14, autoAlpha: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out' }); }, [a]);
  return (
    <section className="answer" ref={box} aria-live="polite" aria-label="Answer">
      <button type="button" className="ico" aria-label="Close the answer" onClick={close}><X size={18} /></button>
      <h2>{a.q}</h2>
      {a.busy ? <p className="reading">Reading your notes<i /><i /><i /></p> : a.error ? <p>{a.error}</p> : <Markdown text={a.answer} cite={(i) => a.sources[i] && open(a.sources[i]._id)} />}
      {a.sources?.length > 0 && <div className="src"><span>From</span>{a.sources.map((s, i) => <button key={s._id} type="button" onClick={() => open(s._id)}><b>{i + 1}</b>{s.title}</button>)}</div>}
      {a.engine === 'local' && <small>Quoted word for word from your notes, on this device.</small>}
    </section>
  );
}
