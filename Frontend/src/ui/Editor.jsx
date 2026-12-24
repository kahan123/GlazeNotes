import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/mantine/style.css';
import { ArrowUp, Bookmark, ChevronDown, ChevronLeft, Copy, Download, Folder, Globe, Link2, Sparkles, Trash2, X } from 'lucide-react';
import { api, streamAI } from '../lib/api.js';
import { exportNote } from '../lib/export.js';
import Markdown from '../lib/markdown.jsx';
import { useApp } from '../state.jsx';
import { Busy, cx, Dots, Modal } from './bits.jsx';

/** A small menu under a button. Closes on a click anywhere else and on Escape. */
function Drop({ label, icon: Icon, tint, children }) {
  const [open, setOpen] = useState(false), box = useRef();
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current.contains(e.target)) setOpen(false); };
    addEventListener('pointerdown', away); addEventListener('keydown', away);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away); };
  }, [open]);
  return (
    <div className="drop" ref={box}>
      <button type="button" className="btn soft" aria-expanded={open} onClick={() => setOpen(!open)}><Icon size={15} color={tint} /><span className="wide-only">{label}</span><ChevronDown size={14} className="wide-only" /></button>
      {open && <div className="drop-menu" role="menu" onClick={() => setOpen(false)}>{children}</div>}
    </div>
  );
}

const QUICK = ['Summarise this note', 'What are the next steps?', 'Quiz me on this', 'Explain it simply'];
const WRITE = [['improve', 'Improve'], ['fix', 'Fix spelling'], ['shorter', 'Shorten'], ['longer', 'Expand'], ['bullets', 'Make a list'], ['simple', 'Simplify']];
const LANGS = ['English', 'Hindi', 'Gujarati', 'Spanish', 'French', 'German'];

/** GlazeAI at the foot of the note: a chat that remembers, and tools for the text you have selected. */
function Glaze({ noteId, editor, picked, ask }) {
  const { toast, fail } = useApp();
  const [open, setOpen] = useState(false), [list, setList] = useState([]), [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(null); // a rewrite waiting for a yes or no
  const end = useRef(), stop = useRef(null);
  useEffect(() => { api.get(`/ai/chat/${noteId}`).then((r) => setList(r.messages)).catch(() => {}); return () => stop.current?.abort(); }, [noteId]);
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: 'end' }); }, [list, open]);

  const send = useCallback(async (message) => {
    if (!message.trim() || busy) return;
    setText(''); setOpen(true); setBusy(true); setDraft(null);
    setList((l) => [...l, { role: 'user', text: message }, { role: 'ai', text: '', live: true }]);
    const last = (change) => setList((l) => l.map((m, i) => (i === l.length - 1 ? { ...m, ...change } : m)));
    stop.current = new AbortController();
    try { const r = await streamAI(`/ai/chat/${noteId}`, { message, context: editor._tiptapEditor.getText({ blockSeparator: '\n' }) }, (t) => last({ text: t }), stop.current.signal); last({ text: r.text, live: false }); }
    catch (err) { if (err.name === 'AbortError') return; setList((l) => l.slice(0, -2)); setText(message); fail(err); }
    setBusy(false);
  }, [busy, noteId, editor, fail]);
  useEffect(() => { ask.current = send; }, [ask, send]);

  const rewrite = async (action, language) => {
    if (busy) return;
    const { from, to } = editor._tiptapEditor.state.selection, blocks = editor.getSelection()?.blocks || [editor.getTextCursorPosition().block];
    const source = picked || (action === 'continue' && editor._tiptapEditor.getText({ blockSeparator: '\n' }).slice(-3000));
    if (!source) return;
    setBusy(true); setDraft({ text: '', from, to, blocks, live: true, add: action === 'continue' });
    stop.current = new AbortController();
    try { const r = await streamAI('/ai/write', { action, language, text: source }, (t) => setDraft((d) => d && { ...d, text: t }), stop.current.signal); setDraft((d) => d && { ...d, text: r.text, live: false }); }
    catch (err) { if (err.name !== 'AbortError') { setDraft(null); fail(err); } }
    setBusy(false);
  };
  const place = async (md, after) => { const blocks = await editor.tryParseMarkdownToBlocks(md); editor.insertBlocks(blocks, after || editor.document.at(-1), 'after'); };
  const accept = async (below) => {
    const d = draft; setDraft(null);
    try {
      if (below || d.add) await place(d.text, d.blocks.at(-1));
      else if (d.blocks.length === 1 && !/\n|^[-#\d]/.test(d.text)) editor._tiptapEditor.chain().focus().insertContentAt({ from: d.from, to: d.to }, d.text.replace(/\*\*/g, '')).run();
      else editor.replaceBlocks(d.blocks, await editor.tryParseMarkdownToBlocks(d.text));
    } catch { await place(d.text); }
  };
  const clear = async () => { try { await api.del(`/ai/chat/${noteId}`); setList([]); setOpen(false); } catch (err) { fail(err); } };

  return (
    <aside className="glaze" aria-label="GlazeAI">
      {draft && (
        <div className="glaze-box panel draft">
          <header><b><Sparkles size={15} />{draft.add ? 'Next lines' : 'New version'}</b><button type="button" className="icon bare" onClick={() => { stop.current?.abort(); setDraft(null); setBusy(false); }} aria-label="Throw away"><X size={16} /></button></header>
          <div className="draft-text">{draft.text ? <Markdown text={draft.text} /> : <Dots />}</div>
          <footer className="row end"><button type="button" className="btn soft" disabled={draft.live} onClick={() => accept(true)}>Put below</button>{!draft.add && <button type="button" className="btn" disabled={draft.live} onClick={() => accept(false)}>Replace</button>}</footer>
        </div>
      )}
      {open && !draft && (
        <div className="glaze-box panel">
          <header><b><Sparkles size={15} />GlazeAI</b><span className="row">{list.length > 0 && <button type="button" className="icon bare" onClick={clear} aria-label="Clear this chat"><Trash2 size={15} /></button>}<button type="button" className="icon bare" onClick={() => setOpen(false)} aria-label="Close the chat"><ChevronDown size={17} /></button></span></header>
          <div className="talk" aria-live="polite">
            {!list.length && <p className="dim">Ask about this note. GlazeAI remembers the conversation.</p>}
            {list.map((m, i) => (
              <div key={i} className={`say ${m.role}`}>{m.role === 'user' ? m.text : m.text ? <Markdown text={m.text} /> : <Dots />}
                {m.role === 'ai' && m.text && !m.live && <div className="say-foot"><button type="button" className="source" onClick={() => place(m.text).then(() => toast('Added to the end of the note'))}>Add to note</button><button type="button" className="icon bare" onClick={() => navigator.clipboard.writeText(m.text).then(() => toast('Copied'))} aria-label="Copy"><Copy size={14} /></button></div>}
              </div>
            ))}
            <div ref={end} />
          </div>
        </div>
      )}
      <div className="glaze-tools">
        {picked ? <>{WRITE.map(([k, l]) => <button key={k} type="button" className="chip" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={() => rewrite(k)}>{l}</button>)}
          <select className="chip" value="" disabled={busy} onChange={(e) => rewrite('translate', e.target.value)} aria-label="Translate the selection"><option value="" disabled>Translate</option>{LANGS.map((l) => <option key={l}>{l}</option>)}</select></>
          : <>{QUICK.map((s) => <button key={s} type="button" className="chip" disabled={busy} onClick={() => send(s)}>{s}</button>)}<button type="button" className="chip" disabled={busy} onClick={() => rewrite('continue')}>Keep writing</button></>}
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}><Sparkles size={18} aria-hidden="true" /><input value={text} onChange={(e) => setText(e.target.value)} onFocus={() => list.length && setOpen(true)} placeholder={picked ? 'Ask about the selected text, or pick a tool above' : 'Ask GlazeAI about this note'} aria-label="Ask GlazeAI" maxLength={2000} /><button className="btn round" disabled={!text.trim() || busy} aria-label="Send"><ArrowUp size={18} /></button></form>
    </aside>
  );
}

function Tags({ tags, onChange }) {
  const { tags: known } = useApp(), [text, setText] = useState('');
  const add = (t) => { const v = t.trim().toLowerCase().replace(/^#/, ''); if (v && !tags.includes(v)) onChange([...tags, v].slice(0, 12)); setText(''); };
  return (
    <div className="tag-edit">
      {tags.map((t) => <span key={t} className="tag">#{t}<button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove tag ${t}`}><X size={12} /></button></span>)}
      <input list="known-tags" value={text} onChange={(e) => (/[ ,]$/.test(e.target.value) ? add(e.target.value.slice(0, -1)) : setText(e.target.value))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text); } if (e.key === 'Backspace' && !text) onChange(tags.slice(0, -1)); }} onBlur={() => add(text)} placeholder={tags.length ? 'Add a tag' : 'Add tags'} aria-label="Add a tag" maxLength={24} />
      <datalist id="known-tags">{known.map(([t]) => <option key={t} value={t} />)}</datalist>
    </div>
  );
}

function Page({ note }) {
  const { folders, patchNote, pin, bin, move, toast, fail } = useApp(), go = useNavigate(), id = note._id;
  const editor = useCreateBlockNote();
  const [title, setTitle] = useState(note.title === 'Untitled' ? '' : note.title), [tags, setTags] = useState(note.tags), [folder, setFolder] = useState(note.folder), [pinned, setPinned] = useState(note.isPinned), [open, setOpen] = useState(note.isPublic);
  const [state, setState] = useState('Saved'), [stats, setStats] = useState([0, 0]), [picked, setPicked] = useState(''), [share, setShare] = useState(false), [loaded, setLoaded] = useState(false);
  const [light, setLight] = useState(() => document.documentElement.classList.contains('light-theme'));
  const timer = useRef(0), waiting = useRef(null), asked = useRef(note.tags.length > 0), ask = useRef(() => {});

  const count = useCallback(() => { const t = editor._tiptapEditor.getText({ blockSeparator: '\n' }); setStats([t.trim() ? t.trim().split(/\s+/).length : 0, t.length]); return t; }, [editor]);
  /** Sends whatever is waiting. `leaving` keeps the request alive while the page closes. */
  const flush = useCallback(async (leaving) => {
    clearTimeout(timer.current);
    const body = waiting.current; if (!body) return;
    waiting.current = null; setState('Saving');
    try {
      const saved = await api.put(`/notes/${id}`, body, leaving === true && JSON.stringify(body).length < 60000 ? { keepalive: true } : {});
      patchNote(id, { title: saved.title, contentPreview: saved.contentPreview, tags: saved.tags, updatedAt: saved.updatedAt });
      setState(waiting.current ? 'Saving' : 'Saved');
    } catch (err) { waiting.current = { ...body, ...waiting.current }; setState('Not saved yet'); if (err.status) fail(err); else timer.current = setTimeout(flush, 5000); }
  }, [id, patchNote, fail]);
  const later = useCallback((change) => { waiting.current = { ...waiting.current, ...change }; setState('Saving'); clearTimeout(timer.current); timer.current = setTimeout(flush, 800); }, [flush]);

  useEffect(() => {
    let live = true;
    (async () => { const blocks = await editor.tryParseHTMLToBlocks(note.content); if (!live) return; editor.replaceBlocks(editor.document, blocks.length ? blocks : [{ type: 'paragraph' }]); count(); setTimeout(() => live && setLoaded(true), 60); })();
    return () => { live = false; };
  }, [editor, note, count]);
  useEffect(() => { // nothing typed is lost when you leave quickly
    const hide = () => document.visibilityState === 'hidden' && flush(true);
    addEventListener('pagehide', flush); document.addEventListener('visibilitychange', hide);
    return () => { removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); flush(true); };
  }, [flush]);
  useEffect(() => { const key = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); flush().then(() => toast('Saved')); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [flush, toast]);
  useEffect(() => editor.onSelectionChange(() => { const t = editor.getSelectedText(); setPicked(t.trim().length > 2 ? t : ''); }), [editor]);
  useEffect(() => { const o = new MutationObserver(() => setLight(document.documentElement.classList.contains('light-theme'))); o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); return () => o.disconnect(); }, []);

  const changed = async () => {
    if (!loaded) return;
    const text = count();
    later({ content: await editor.blocksToFullHTML(editor.document), contentPreview: text.replace(/\s+/g, ' ').trim().slice(0, 180) });
    if (!asked.current && text.length > 160) { // tags once, when a note has grown and has none
      asked.current = true;
      setTimeout(async () => { try { await flush(); const s = await api.post(`/ai/suggest/${id}`); setTags((t) => { if (t.length || !s.tags.length) return t; later({ tags: s.tags }); return s.tags; }); setTitle((t) => { if (t.trim() || !s.title) return t; later({ title: s.title }); return s.title; }); } catch { /* only a nicety */ } }, 1500);
    }
  };
  const publish = async (yes) => { setOpen(yes); try { await api.put(`/notes/${id}`, { isPublic: yes }); patchNote(id, { isPublic: yes }); } catch (err) { setOpen(!yes); fail(err); } };
  const link = `${location.origin}/public/${id}`, place = folders.find((f) => f._id === folder);

  return (
    <div className="page editor">
      <header className="bar panel">
        <button type="button" className="icon" onClick={() => go(-1)} aria-label="Back"><ChevronLeft size={18} /></button>
        <span className="dim small saved" role="status">{state}</span>
        <span className="row bar-tools">
          <button type="button" className="btn soft mint" onClick={() => ask.current('Summarise this note')}><Sparkles size={15} /><span className="wide-only">Summarise</span></button>
          <button type="button" className={cx('icon', pinned && 'on')} aria-pressed={pinned} onClick={() => { setPinned(!pinned); pin({ _id: id, isPinned: pinned }); }} aria-label="Bookmark"><Bookmark size={16} fill={pinned ? 'currentColor' : 'none'} /></button>
          <button type="button" className={cx('btn soft', open && 'mint')} onClick={() => setShare(true)}>{open ? <Globe size={15} /> : <Link2 size={15} />}<span className="wide-only">{open ? 'Shared' : 'Share'}</span></button>
          <Drop label={place?.name || 'No workspace'} icon={Folder} tint={place?.color}>{[{ _id: null, name: 'No workspace' }, ...folders].map((f) => <button key={f._id || 0} type="button" role="menuitem" className={cx(f._id === folder && 'on')} onClick={() => { setFolder(f._id); move({ _id: id, folder }, f._id); }}><Folder size={14} color={f.color} />{f.name}</button>)}</Drop>
          <Drop label="Export" icon={Download}>{[['pdf', 'PDF'], ['docx', 'Word (.docx)'], ['md', 'Markdown (.md)'], ['txt', 'Plain text (.txt)']].map(([k, l]) => <button key={k} type="button" role="menuitem" onClick={() => exportNote(k, title, editor).catch(() => toast('That file couldn’t be made.'))}>{l}</button>)}</Drop>
          <button type="button" className="icon red" onClick={() => { waiting.current = null; clearTimeout(timer.current); bin({ ...note, title: title || 'Untitled', tags, folder }); go('/app'); }} aria-label="Move to the bin"><Trash2 size={16} /></button>
        </span>
      </header>
      <section className="sheet panel">
        <textarea className="title" rows={1} value={title} onChange={(e) => { setTitle(e.target.value.replace(/\n/g, '')); later({ title: e.target.value }); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor.focus(); } }} placeholder="Give it a title" aria-label="Title" maxLength={300} autoFocus={!note.title || note.title === 'Untitled'} />
        <Tags tags={tags} onChange={(t) => { setTags(t); asked.current = true; later({ tags: t }); }} />
        <BlockNoteView editor={editor} theme={light ? 'light' : 'dark'} onChange={changed} />
      </section>
      <p className="stats dim small">{stats[0]} words, {stats[1]} characters, {Math.max(1, Math.ceil(stats[0] / 200))} min to read</p>
      <Glaze noteId={id} editor={editor} picked={picked} ask={ask} />
      {share && (
        <Modal title="Share this note" onClose={() => setShare(false)}>
          <label className="switch"><span><b>Anyone with the link can read it</b><small className="dim">They can’t change it, and they see your name.</small></span><input type="checkbox" role="switch" checked={open} onChange={(e) => publish(e.target.checked)} /></label>
          {open && <div className="field"><input readOnly value={link} aria-label="Public link" onFocus={(e) => e.target.select()} /><button type="button" className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copied'))}>Copy</button></div>}
        </Modal>
      )}
    </div>
  );
}

export default function Editor() {
  const { id } = useParams(), [note, setNote] = useState(null), [error, setError] = useState(''), go = useNavigate();
  useEffect(() => { let live = true; setNote(null); setError(''); api.get(`/notes/${id}`).then((n) => live && setNote(n)).catch((err) => live && setError(err.message)); return () => { live = false; }; }, [id]);
  if (error) return <div className="page"><div className="empty panel"><h2>This note didn’t open</h2><p>{error}</p><button type="button" className="btn" onClick={() => go('/app')}>All notes</button></div></div>;
  return note ? <Page key={note._id} note={note} /> : <Busy text="Opening the note" />;
}
