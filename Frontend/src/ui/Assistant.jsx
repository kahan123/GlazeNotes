import { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import gsap from 'gsap';
import api, { why } from '../lib/api.js';
import Markdown from '../lib/markdown.jsx';

const START = ['Summarise it', 'What do I need to do?', 'Quiz me on it'];
export default function Assistant({ id, read, insert }) {
  const [msgs, setMsgs] = useState([]), [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const box = useRef(), list = useRef();
  useEffect(() => { api.get(`/ai/chat/${id}`).then(({ data }) => setMsgs(data.messages || [])).catch(() => {}); gsap.from(box.current, { y: 40, autoAlpha: 0, duration: 0.45, ease: 'back.out(1.4)', clearProps: 'transform,opacity,visibility' }); }, [id]);
  useEffect(() => { const l = list.current; gsap.to(l, { scrollTop: l.scrollHeight, duration: 0.4, ease: 'power2.out' }); }, [msgs, busy]);
  const send = async (m) => {
    if (!m.trim() || busy) return; setText(''); setBusy(true); setMsgs((x) => [...x, { role: 'user', text: m }]);
    try { const { data } = await api.post(`/ai/chat/${id}`, { message: m, context: read() }); setMsgs((x) => [...x, { role: 'ai', text: data.reply }]); } catch (err) { setMsgs((x) => [...x, { role: 'ai', text: why(err, 'That didn’t go through. Try again.'), bad: true }]); } finally { setBusy(false); }
  };
  return (
    <section className="chat" ref={box} aria-label="Ask this note">
      <div className="chat-list" ref={list} aria-live="polite">
        {!msgs.length && <div className="chat-start"><p>Ask anything about what’s written here.</p>{START.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}</div>}
        {msgs.map((m, i) => <div key={i} className={`msg ${m.role}`}><Markdown text={m.text} />{m.role === 'ai' && !m.bad && <button type="button" className="link" onClick={() => insert(m.text)}>Add to note</button>}</div>)}
        {busy && <div className="msg ai"><p className="reading">Reading<i /><i /><i /></p></div>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(text); }}><input value={text} autoFocus onChange={(e) => setText(e.target.value)} placeholder="Ask about this note" aria-label="Ask about this note" /><button type="submit" className="ico" aria-label="Send" disabled={!text.trim() || busy}><ArrowUp size={18} /></button></form>
      {msgs.length > 0 && <button type="button" className="link clear" onClick={() => { api.delete(`/ai/chat/${id}`).catch(() => {}); setMsgs([]); }}>Clear this conversation</button>}
    </section>
  );
}
