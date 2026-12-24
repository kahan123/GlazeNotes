import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, CalendarCheck, FileText, GraduationCap, ListChecks, Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { cx, Rise, when } from './bits.jsx';

const START = [
  ['Blank', FileText, {}],
  ['Meeting', CalendarCheck, { title: `Meeting, ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`, content: '<h2>Who was there</h2><ul><li><p></p></li></ul><h2>What we decided</h2><ul><li><p></p></li></ul><h2>Next steps</h2><ul><li><p></p></li></ul>', tags: ['meeting'] }],
  ['Study', GraduationCap, { title: 'Study notes', content: '<h2>The idea in one line</h2><p></p><h2>How it works</h2><p></p><h2>An example</h2><p></p><h2>What I still don’t get</h2><p></p>', tags: ['study'] }],
  ['To do', ListChecks, { title: 'To do', content: '<h2>Today</h2><ul><li><p></p></li></ul><h2>This week</h2><ul><li><p></p></li></ul>', tags: ['todo'] }],
];

export default function Home() {
  const { user, notes, folders, ready, error, load, createNote, pin, bin, fail } = useApp();
  const go = useNavigate(), [params, setParams] = useSearchParams();
  const [q, setQ] = useState(''), [found, setFound] = useState(null), [finding, setFinding] = useState(false), [sort, setSort] = useState('new');
  const folder = params.get('in'), tag = params.get('tag'), pinned = params.has('pinned');

  // The server searches by meaning; it is asked once the typing pauses.
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) { setFound(null); setFinding(false); return; }
    let live = true; setFinding(true);
    const id = setTimeout(async () => {
      try { const r = await api.get(`/notes/search?q=${encodeURIComponent(text)}`); if (live) setFound(r.results); }
      catch { const t = text.toLowerCase(); if (live) setFound(notes.filter((n) => `${n.title} ${n.contentPreview} ${n.tags.join(' ')}`.toLowerCase().includes(t))); }
      if (live) setFinding(false);
    }, 320);
    return () => { live = false; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const name = folders.find((f) => f._id === folder)?.name;
  let list = (found || notes).filter((n) => (!folder || (folder === 'none' ? !n.folder : n.folder === folder)) && (!tag || n.tags.includes(tag)) && (!pinned || n.isPinned));
  if (!found) list = [...list].sort((a, b) => b.isPinned - a.isPinned || (sort === 'title' ? a.title.localeCompare(b.title) : new Date(b.updatedAt) - new Date(a.updatedAt)));
  const add = async (fields) => { try { go(`/note/${(await createNote({ ...fields, folder: name ? folder : undefined }))._id}`); } catch (err) { fail(err); } };
  const hour = new Date().getHours(), hello = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const heading = name || (tag ? `#${tag}` : pinned ? 'Bookmarked' : folder === 'none' ? 'No workspace' : `${hello}, ${user.name.split(' ')[0]}`);

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>{heading}</h1><p>{name || tag || pinned || folder ? `${list.length} ${list.length === 1 ? 'note' : 'notes'}` : 'Write it down here. Ask GlazeAI for it later.'}{(tag || pinned || folder) && <button type="button" className="link" onClick={() => setParams({})}> Show all</button>}</p></div>
        <button type="button" className="btn" onClick={() => add({})}><Plus size={18} />New note</button>
      </header>
      <label className="field search">
        {finding ? <i className="spin" /> : <Search size={19} aria-hidden="true" />}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by meaning. Try “exercise” or “cheap holiday”" aria-label="Search your notes" />
        {q ? <button type="button" className="icon bare" onClick={() => setQ('')} aria-label="Clear search"><X size={17} /></button> : <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by"><option value="new">Newest first</option><option value="title">By title</option></select>}
      </label>
      {!q && !folder && !tag && !pinned && (
        <div className="starts">{START.map(([label, Icon, f]) => <button key={label} type="button" className="start" onClick={() => add(f)}><Icon size={17} />{label}</button>)}</div>
      )}
      {error && !notes.length ? <div className="empty panel"><h2>Your notes didn’t load</h2><p>{error}</p><button type="button" className="btn" onClick={load}>Try again</button></div>
        : !ready ? <div className="grid" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="card ghost"><i /><i /><i /></div>)}</div>
          : list.length ? (
            <Rise className="grid" deps={[folder, tag, pinned, !!found]}>
              {list.map((n) => (
                <article key={n._id} className="card" style={{ '--c': folders.find((f) => f._id === n.folder)?.color || 'transparent' }}>
                  <Link to={`/note/${n._id}`} className="card-open"><h2>{n.title}</h2><p>{n.contentPreview || 'Nothing written yet'}</p></Link>
                  <div className="card-foot">
                    <span className="dim small">{found && n.similarityScore ? `${Math.round(n.similarityScore * 100)}% match` : when(n.updatedAt)}</span>
                    <span className="tags">{n.tags.slice(0, 2).map((t) => <button key={t} type="button" onClick={() => setParams({ tag: t })}>#{t}</button>)}</span>
                  </div>
                  <div className="card-tools">
                    <button type="button" className={cx('icon', n.isPinned && 'on')} aria-pressed={n.isPinned} onClick={() => pin(n)} aria-label={n.isPinned ? `Remove the bookmark from ${n.title}` : `Bookmark ${n.title}`}><Bookmark size={15} fill={n.isPinned ? 'currentColor' : 'none'} /></button>
                    <button type="button" className="icon red" onClick={() => bin(n)} aria-label={`Move ${n.title} to the bin`}><Trash2 size={15} /></button>
                  </div>
                </article>
              ))}
            </Rise>
          ) : <div className="empty panel"><h2>{q ? 'No note is about that' : 'Nothing here yet'}</h2><p>{q ? 'Try other words, or ask GlazeAI.' : 'Your first note is one click away.'}</p>{q ? <Link className="btn" to={`/ask?q=${encodeURIComponent(q)}`}>Ask GlazeAI</Link> : <button type="button" className="btn" onClick={() => add({})}><Plus size={18} />New note</button>}</div>}
    </div>
  );
}
