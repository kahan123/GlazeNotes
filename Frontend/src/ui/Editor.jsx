import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Link2, MessageSquareText, Pin, Trash2, X } from 'lucide-react';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import gsap from 'gsap';
import { useApp } from '../state.jsx';
import api, { why } from '../lib/api.js';
import { related } from '../lib/search.js';
import { drip, glazeOf, paint, BARE } from '../lib/glaze.js';
import { exportNote } from '../lib/export.js';
import Assistant from './Assistant.jsx';

export default function Editor() { const { id } = useParams(); return <Page key={id} id={id} />; }

function Page({ id }) {
  const { notes, folders, patchLocal, patchNote, removeNote, toast, theme } = useApp();
  const go = useNavigate(), fresh = useLocation().state?.fresh;
  const [note, setNote] = useState(null), [gone, setGone] = useState(''), [title, setTitle] = useState(''), [saved, setSaved] = useState('saved'), [chat, setChat] = useState(false), [stats, setStats] = useState({ words: 0 });
  const editor = useCreateBlockNote();
  const live = useRef({ ready: false, dirty: false, timer: 0, title: '' });
  const root = useRef(), head = useRef();
  const here = notes.find((n) => n._id === id), meta = { ...note, ...here };

  const count = useCallback(() => { const t = editor._tiptapEditor?.getText({ blockSeparator: ' ' }) || ''; setStats({ words: t.trim() ? t.trim().split(/\s+/).length : 0 }); return t; }, [editor]);
  const save = useCallback(async () => {
    const s = live.current; clearTimeout(s.timer);
    if (!s.ready || !s.dirty) return;
    s.dirty = false; setSaved('saving');
    const text = editor._tiptapEditor?.getText({ blockSeparator: ' ' }) || '';
    const patch = { title: s.title.trim() || 'Untitled', content: await editor.blocksToFullHTML(editor.document), contentPreview: text.replace(/\s+/g, ' ').trim().slice(0, 220) };
    try { const { data } = await api.put(`/notes/${id}`, patch); patchLocal(id, { ...patch, tags: data.tags, updatedAt: data.updatedAt }); setSaved(s.dirty ? 'typing' : 'saved'); } catch (err) { s.dirty = true; setSaved('failed'); toast(why(err, 'This note isn’t saved yet.'), { action: 'Try again', run: () => live.current.save() }); }
  }, [editor, id, patchLocal, toast]);
  useEffect(() => { live.current.save = save; }, [save]);
  const touched = useCallback(() => { const s = live.current; if (!s.ready) return; s.dirty = true; setSaved('typing'); clearTimeout(s.timer); s.timer = setTimeout(save, 900); }, [save]);

  useEffect(() => {
    let off = false;
    api.get(`/notes/${id}`).then(async ({ data }) => {
      if (off) return;
      const blocks = await editor.tryParseHTMLToBlocks(data.content || '<p></p>');
      editor.replaceBlocks(editor.document, blocks);
      live.current.title = data.title === 'Untitled' ? '' : data.title; setTitle(live.current.title); setNote(data); count();
      setTimeout(() => { live.current.ready = true; if (fresh) head.current?.querySelector('textarea')?.focus(); }, 60);
    }).catch((err) => !off && setGone(why(err, 'This note didn’t open.')));
    return () => { off = true; };
  }, [id, editor, count, fresh]);
  // leaving the page, the tab or the note always saves first
  useEffect(() => {
    const flush = () => document.visibilityState === 'hidden' && save();
    const key = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); live.current.dirty = true; save(); } };
    document.addEventListener('visibilitychange', flush); addEventListener('keydown', key);
    return () => { document.removeEventListener('visibilitychange', flush); removeEventListener('keydown', key); save(); };
  }, [save]);

  useLayoutEffect(() => {
    if (!note || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = gsap.context(() => {
      gsap.timeline().from('.band .drip', { scaleY: 0, duration: 1.3, ease: 'elastic.out(1,.65)' }, 0.05).from('.band textarea, .band-row > *', { y: 20, opacity: 0, duration: 0.5, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }, 0.1).from('.paper, .beside > *', { y: 26, autoAlpha: 0, duration: 0.6, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }, 0.18);
    }, root);
    return () => c.revert();
  }, [note]);
  const grow = (el) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } };
  useLayoutEffect(() => { const f = () => grow(head.current?.querySelector('textarea')); f(); document.fonts?.ready.then(f); addEventListener('resize', f); return () => removeEventListener('resize', f); }, [title, note]);

  const near = useMemo(() => { const n = notes.find((x) => x._id === id); return n ? related(n, notes, 3) : []; }, [id, notes]);
  if (gone) return <div className="empty"><h2>This note didn’t open</h2><p>{gone}</p><button type="button" className="btn" onClick={() => go('/app')}>Back to all notes</button></div>;
  const share = async () => {
    const on = !meta.isPublic; const done = await patchNote(id, { isPublic: on }); if (!done) return; setNote((n) => ({ ...n, isPublic: on }));
    if (!on) { toast('Only you can open this note now'); return; }
    const url = `${location.origin}/public/${id}`;
    try { await navigator.clipboard.writeText(url); toast('Link copied. Anyone with it can read this note.'); } catch { toast(url, { ms: 9000 }); }
  };
  const setTags = (tags) => { patchNote(id, { tags }); setNote((n) => ({ ...n, tags })); };
  return (
    <div className="page" ref={root} style={paint(glazeOf(meta, folders))} aria-busy={!note}>
      <header className="band" ref={head}>
        <div className="band-row">
          <button type="button" className="ico" aria-label="Back to the shelf" onClick={() => go(meta.folder ? `/app?shelf=${meta.folder}` : '/app')}><ArrowLeft size={20} /></button>
          <span className="saved" role="status">{{ saved: 'Saved', saving: 'Saving', typing: 'Editing', failed: 'Not saved' }[saved]}</span>
          <label className="on-shelf"><span className="sr">Shelf</span><select value={meta.folder || ''} onChange={(e) => { const folder = e.target.value || null; patchNote(id, { folder }); setNote((n) => ({ ...n, folder })); }}><option value="">No shelf</option>{folders.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}</select></label>
          <button type="button" className="ico" aria-pressed={!!meta.isPinned} aria-label={meta.isPinned ? 'Unpin' : 'Pin to the top'} onClick={() => { patchNote(id, { isPinned: !meta.isPinned }); setNote((n) => ({ ...n, isPinned: !meta.isPinned })); }}><Pin size={18} fill={meta.isPinned ? 'currentColor' : 'none'} /></button>
          <button type="button" className="ico" aria-pressed={!!meta.isPublic} aria-label={meta.isPublic ? 'Stop sharing' : 'Share a public link'} onClick={share}><Link2 size={18} /></button>
          <label className="ico save-as"><Download size={18} aria-hidden="true" /><span className="sr">Save a copy as</span><select value="" onChange={(e) => exportNote(e.target.value, title, editor).catch(() => toast('The file wasn’t made. Try another format.'))}><option value="" disabled>Save a copy as</option><option value="pdf">PDF</option><option value="docx">Word (.docx)</option><option value="md">Markdown</option><option value="txt">Plain text</option></select></label>
          <button type="button" className="ico" aria-label="Delete this note" onClick={() => { live.current.dirty = false; live.current.ready = false; removeNote(here || note); go('/app'); }}><Trash2 size={18} /></button>
        </div>
        <textarea rows={1} value={title} placeholder="Untitled" aria-label="Title" onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); setTitle(v); live.current.title = v; touched(); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor.focus(); } }} />
        <svg className="drip" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={drip(id, 9)} /></svg>
      </header>
      <div className="desk">
        <section className="paper" aria-label="Note"><BlockNoteView editor={editor} theme={theme} onChange={() => { count(); touched(); }} /></section>
        <aside className="beside">
          <div><h2>Tags</h2><Tags tags={meta.tags || []} set={setTags} /></div>
          <div><h2>Length</h2><p>{stats.words} {stats.words === 1 ? 'word' : 'words'}, {Math.max(1, Math.round(stats.words / 200))} min to read</p></div>
          {near.length > 0 && <div><h2>Close to this</h2><ul className="near">{near.map(({ note: n }) => <li key={n._id}><button type="button" style={{ '--g': folders.find((f) => f._id === n.folder)?.color || BARE }} onClick={() => go(`/note/${n._id}`)}><i className="chip" />{n.title}</button></li>)}</ul></div>}
        </aside>
      </div>
      <button type="button" className="btn ask-note" aria-expanded={chat} onClick={() => setChat(!chat)}>{chat ? <X size={18} /> : <MessageSquareText size={18} />}{chat ? 'Close' : 'Ask this note'}</button>
      {chat && <Assistant id={id} read={() => editor._tiptapEditor.getText({ blockSeparator: '\n' })} insert={async (md) => { const b = await editor.tryParseMarkdownToBlocks(md); editor.insertBlocks(b, editor.document.at(-1), 'after'); toast('Added to the end of the note'); }} />}
    </div>
  );
}

function Tags({ tags, set }) {
  const [v, setV] = useState('');
  const add = () => { const t = v.trim().replace(/^#/, '').toLowerCase().slice(0, 24); if (t && !tags.includes(t)) set([...tags, t]); setV(''); };
  return <div className="tag-edit">{tags.map((t) => <button key={t} type="button" aria-label={`Remove the tag ${t}`} onClick={() => set(tags.filter((x) => x !== t))}>{t}<X size={12} /></button>)}<input value={v} placeholder="Add a tag" aria-label="Add a tag" onChange={(e) => setV(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } else if (e.key === 'Backspace' && !v && tags.length) set(tags.slice(0, -1)); }} /></div>;
}
