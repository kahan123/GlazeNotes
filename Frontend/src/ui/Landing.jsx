import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Search } from 'lucide-react';
import { useApp } from '../state.jsx';
import { hasServer } from '../lib/api.js';
import { rank } from '../lib/search.js';
import { seed } from '../lib/seed.js';
import { answerFrom } from '../lib/assistant.js';
import { drip, paint } from '../lib/glaze.js';
import Markdown from '../lib/markdown.jsx';
import Tile from './Tile.jsx';
import Mark from './Mark.jsx';

gsap.registerPlugin(Flip, ScrollTrigger, SplitText);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const { notes, folders } = seed();
const ASKS = ['how hot should the water be?', 'gym plan', 'what stops a deadlock?', 'cheap holiday', 'why is react slow'];

/** The front page is the product: a real shelf, searched by the same code the app uses. */
export default function Landing() {
  const { user, tryDemo } = useApp(), go = useNavigate();
  const [q, setQ] = useState(''), root = useRef(), grid = useRef(), before = useRef(), touched = useRef(false);
  const shown = useMemo(() => { const r = q.trim().length > 2 ? rank(q, notes) : []; const top = new Set(r.map((x) => x.note._id)); return [...r, ...notes.filter((n) => !top.has(n._id)).map((note) => ({ note, score: 0, dim: r.length > 0 }))].slice(0, 8); }, [q]);
  const order = shown.map((s) => s.note._id + !!s.dim).join();
  const type = (v) => { if (grid.current && !calm()) before.current = Flip.getState(grid.current.querySelectorAll('.tile')); setQ(v); };
  useLayoutEffect(() => { if (before.current) Flip.from(before.current, { targets: grid.current.querySelectorAll('.tile'), duration: 0.7, ease: 'power3.inOut', stagger: 0.015 }); before.current = null; }, [order]);

  // types a few questions by itself until somebody takes over
  const typeRef = useRef(type); useEffect(() => { typeRef.current = type; });
  useEffect(() => {
    if (calm()) return;
    let i = 0, t; const wait = (ms) => new Promise((r) => { t = setTimeout(r, ms); }); let off = false;
    (async () => { await wait(2600); while (!off && !touched.current) { const s = ASKS[i++ % ASKS.length]; for (let k = 1; k <= s.length && !off && !touched.current; k++) { typeRef.current(s.slice(0, k)); await wait(46); } await wait(2900); if (off || touched.current) break; typeRef.current(''); await wait(900); } })();
    return () => { off = true; clearTimeout(t); };
  }, []);

  useLayoutEffect(() => {
    if (calm()) return;
    const c = gsap.context(() => {
      const st = SplitText.create('.hero h1', { type: 'lines,words', mask: 'lines' });
      gsap.timeline({ defaults: { ease: 'power4.out' } }).from(st.words, { yPercent: 110, duration: 1, stagger: 0.06 }).from('.hero-side > *', { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.08 }, 0.35)
        .from('.plank .tile', { y: 120, rotation: () => gsap.utils.random(-7, 7), autoAlpha: 0, duration: 1, stagger: 0.07, clearProps: 'transform,opacity,visibility' }, 0.4).from('.plank .tile .drip', { scaleY: 0, duration: 1.5, stagger: 0.07, ease: 'elastic.out(1,.6)' }, 0.75);
      gsap.utils.toArray('.step').forEach((s) => gsap.timeline({ scrollTrigger: { trigger: s, start: 'top 72%' } }).from(s.querySelectorAll('h2, .step-txt p'), { y: 40, autoAlpha: 0, duration: 0.8, stagger: 0.1, ease: 'power4.out' }).from(s.querySelector('.step-pic'), { y: 70, autoAlpha: 0, duration: 0.9, ease: 'power4.out' }, 0.1));
      gsap.from('.end .drip', { scaleY: 0.05, scrollTrigger: { trigger: '.end', start: 'top bottom', end: 'top 25%', scrub: 0.6 } });
    }, root);
    return () => c.revert();
  }, []);
  const start = () => { if (!user) tryDemo(); go('/app'); };
  const ans = useMemo(() => answerFrom('what does durability mean?', notes), []);
  return (
    <div className="land" ref={root}>
      <header className="land-top"><Link to="/" className="brand"><Mark />GlazeNotes</Link>{user ? <Link className="btn small" to="/app">Open my notes</Link> : hasServer ? <Link className="btn small plain" to="/auth">Sign in</Link> : null}</header>
      <main>
        <section className="hero"><h1>Write it down. Ask for it back.</h1>
          <div className="hero-side"><p>GlazeNotes finds a note by what it’s about, not only by the words in it, and answers questions with a quote from your own writing.</p><button type="button" className="btn big" onClick={start}>{user ? 'Open my notes' : 'Try it, no account'}</button></div></section>
        <section className="plank" aria-label="A shelf to try">
          <label className="ask"><Search size={20} aria-hidden="true" /><input value={q} placeholder="Ask this shelf something" aria-label="Ask this shelf something" onFocus={() => { if (!touched.current) { touched.current = true; type(''); } }} onChange={(e) => type(e.target.value)} /></label>
          <div className="grid" ref={grid}>{shown.map(({ note, score, dim }) => <div key={note._id} className={dim ? 'dim' : ''}><Tile note={note} folders={folders} score={score} still onOpen={start} /></div>)}</div>
        </section>
        <section className="step"><div className="step-txt"><h2>It answers, and shows its source.</h2><p>Every line of an answer points at the note it came from. If your notes don’t know, it says so.</p></div>
          <div className="step-pic answer"><h2>What does durability mean?</h2><Markdown text={ans.answer} /><div className="src"><span>From</span>{ans.sources.map((s, i) => <button key={s._id} type="button" onClick={start}><b>{i + 1}</b>{s.title}</button>)}</div></div></section>
        <section className="step flip"><div className="step-txt"><h2>Each shelf has its own glaze.</h2><p>Give a subject a colour and drag notes onto it. A year later you still know where the blue ones are.</p></div>
          <div className="step-pic pots-big">{folders.map((f) => <div key={f._id} className="pot" style={paint(f.color)}><b>{f.name}</b><span>{notes.filter((n) => n.folder === f._id).length} notes</span><svg className="drip" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={drip(f._id, 4)} /></svg></div>)}</div></section>
        <section className="step"><div className="step-txt"><h2>Leave whenever you like.</h2><p>Any note saves as Word, PDF, Markdown or plain text. Press Ctrl K to get anywhere without the mouse.</p></div>
          <div className="step-pic files">{['notes.docx', 'notes.pdf', 'notes.md', 'notes.txt'].map((f) => <span key={f}>{f.split('.')[0]}<b>.{f.split('.')[1]}</b></span>)}</div></section>
      </main>
      <footer className="end" style={paint('#3E9C7C')}><svg className="drip" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={drip('the end', 11)} /></svg><h2>Your next idea needs somewhere to set.</h2><button type="button" className="btn big" onClick={start}>Start writing</button><p>Made by <a href="https://kahan-sanghani.me">Kahan Sanghani</a>. <a href="https://github.com/kahan123/GlazeNotes">Read the code</a></p></footer>
    </div>
  );
}
