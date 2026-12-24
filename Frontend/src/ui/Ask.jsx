import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUp, Copy, FileText, Sparkles, Trash2 } from 'lucide-react';
import { api, streamAI } from '../lib/api.js';
import Markdown from '../lib/markdown.jsx';
import { useApp } from '../state.jsx';
import { Dots } from './bits.jsx';

const IDEAS = ['What do I have to finish this week?', 'Quiz me on what I am studying', 'What did the client worry about?', 'Summarise my last three notes'];

/** One conversation with everything you have written. Each answer names the notes it came from. */
export default function Ask() {
  const { user, notes, fail, toast } = useApp(), go = useNavigate(), [params, setParams] = useSearchParams();
  const [list, setList] = useState(null), [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const end = useRef(), first = useRef(params.get('q')), stop = useRef(null);

  const ask = useCallback(async (question) => {
    const q = question.trim();
    if (!q || busy) return;
    setText(''); setBusy(true);
    setList((l) => [...(l || []), { role: 'user', text: q }, { role: 'ai', text: '', live: true }]);
    const last = (change) => setList((l) => l.map((m, i) => (i === l.length - 1 ? { ...m, ...change } : m)));
    stop.current = new AbortController();
    try { const r = await streamAI('/ai/ask', { question: q }, (t) => last({ text: t }), stop.current.signal); last({ text: r.text, sources: r.sources, live: false }); }
    catch (err) { if (err.name === 'AbortError') return; setList((l) => l.slice(0, -2)); setText(q); fail(err); }
    setBusy(false);
  }, [busy, fail]);

  useEffect(() => { api.get('/ai/ask').then((r) => { setList(r.messages); if (first.current) { const q = first.current; first.current = null; setParams({}, { replace: true }); ask(q); } }).catch((err) => { setList([]); fail(err); }); return () => stop.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [list]);
  const clear = async () => { try { await api.del('/ai/ask'); setList([]); } catch (err) { fail(err); } };

  return (
    <div className="page ask">
      <header className="page-head"><div><h1>Ask GlazeAI</h1><p>It reads your {notes.length} notes and shows where each answer comes from.</p></div>{list?.length > 0 && <button type="button" className="btn soft" onClick={clear} disabled={busy}><Trash2 size={15} />Clear</button>}</header>
      <div className="talk" aria-live="polite">
        {list && !list.length && <div className="ideas"><span className="orb"><Sparkles size={26} /></span><h2>What do you want to know, {user.name.split(' ')[0]}?</h2><div>{IDEAS.map((i) => <button key={i} type="button" className="start" onClick={() => ask(i)}>{i}</button>)}</div></div>}
        {(list || []).map((m, i) => (
          <div key={i} className={`say ${m.role}`}>
            {m.role === 'user' ? m.text : m.text ? <Markdown text={m.text} cite={(n) => { const s = m.sources?.find((x) => x.n === n + 1); if (s) go(`/note/${s._id}`); }} /> : <Dots />}
            {m.role === 'ai' && !m.live && <div className="say-foot">{(m.sources || []).map((s) => <button key={s._id} type="button" className="source" onClick={() => go(`/note/${s._id}`)}><FileText size={13} /><b>{s.n}</b>{s.title}</button>)}<button type="button" className="icon bare" onClick={() => navigator.clipboard.writeText(m.text).then(() => toast('Copied'))} aria-label="Copy this answer"><Copy size={14} /></button></div>}
          </div>
        ))}
        <div ref={end} className="talk-end" />
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); ask(text); }}><Sparkles size={18} aria-hidden="true" /><input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask anything you have written down" aria-label="Your question" maxLength={1000} /><button className="btn round" disabled={!text.trim() || busy} aria-label="Ask"><ArrowUp size={18} /></button></form>
    </div>
  );
}
