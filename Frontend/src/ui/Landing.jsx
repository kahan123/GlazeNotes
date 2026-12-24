import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUp, Bookmark, Check, FileText, Folder, Globe, Mail, Search, Sparkles } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Busy, Logo, still } from './bits.jsx';

gsap.registerPlugin(ScrollTrigger);

const SEARCHES = [
  ['workout', ['Leg day, week three', 'Protein shopping list'], ['Goa in January', 'Dijkstra, step by step']],
  ['cheap holiday', ['Goa in January', 'Trains worth booking early'], ['Leg day, week three', 'Launch checklist']],
  ['what I promised', ['Notes from the client call', 'Launch checklist'], ['Dijkstra, step by step', 'Goa in January']],
];
const REWRITES = [['Fix spelling', 'i has went to goa with my freind last yer', 'I went to Goa with my friend last year.'], ['Shorten', 'We had a long discussion about it and in the end everybody agreed that Friday would be best', 'We all agreed on Friday.'], ['Simplify', 'Isolation guarantees concurrent transactions do not interfere', 'Two people can use the database at once without getting in each other’s way.']];

/** The hero card writes a note, then GlazeAI answers a question about it. Over and over. */
function HeroCard() {
  const box = useRef();
  useEffect(() => {
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(box.current), typed = (sel) => { const el = q(sel)[0], t = el.dataset.text; return { el, t }; };
      if (still()) { q('[data-text]').forEach((e) => { e.textContent = e.dataset.text; }); return; }
      gsap.from('.hero-note', { rotate: -14, scale: 0.8, y: 90, autoAlpha: 0, duration: 1.4, ease: 'elastic.out(1,0.75)', delay: 0.35 });
      gsap.from('.hero-ai', { x: -60, y: 60, autoAlpha: 0, duration: 1, ease: 'power3.out', delay: 0.9 });
      gsap.to('.hero-ai', { y: -12, duration: 3, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 2 });
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 3.4, delay: 1.5 });
      const type = (sel, speed = 0.032) => { const { el, t } = typed(sel), o = { n: 0 }; tl.call(() => { el.textContent = ''; }).to(o, { n: t.length, duration: t.length * speed, ease: 'none', onUpdate: () => { el.textContent = t.slice(0, Math.round(o.n)); } }); };
      tl.set('.hero-line', { autoAlpha: 0, x: -14 }).set('.hero-tags', { autoAlpha: 0 }).call(() => q('.hero-ai [data-text]').forEach((e) => { e.textContent = ''; }));
      type('.hero-title');
      tl.to('.hero-line', { autoAlpha: 1, x: 0, stagger: 0.32, duration: 0.4, ease: 'power2.out' }).fromTo('.hero-tick path', { strokeDasharray: 30, strokeDashoffset: 30 }, { strokeDashoffset: 0, duration: 0.4 }, '-=0.6').to('.hero-tags', { autoAlpha: 1, duration: 0.4 });
      type('.hero-q', 0.04); type('.hero-a', 0.022);
    }, box);
    return () => ctx.revert();
  }, []);
  return (
    <div className="hero-card" ref={box} aria-hidden="true">
      <div className="hero-note panel">
        <header><b className="hero-title" data-text="Launch checklist" /><small>Just now</small></header>
        <p className="hero-line done"><span className="hero-tick"><Check size={13} /></span>Test the payment page</p>
        <p className="hero-line"><span />Ask Priya for the logo by Wednesday</p>
        <p className="hero-line"><span />Book the client call for Monday</p>
        <div className="hero-tags"><i>#launch</i><i>#todo</i></div>
      </div>
      <div className="hero-ai panel"><b><span className="led" />GlazeAI</b><p className="hero-q" data-text="Who am I waiting for?" /><p className="hero-a" data-text="Priya. She owes you the logo by Wednesday." /></div>
    </div>
  );
}

function SearchDemo() {
  const [i, setI] = useState(0), [q, hit, miss] = SEARCHES[i];
  return (
    <div className="demo"><div className="field"><Search size={16} aria-hidden="true" /><span>{q}</span></div>
      <ul>{[...hit.map((t, k) => [t, 94 - k * 17]), ...miss.map((t) => [t, 0])].map(([t, n]) => <li key={t} className={n ? 'on' : ''}><FileText size={14} /><b>{t}</b>{n > 0 && <small>{n}%</small>}</li>)}</ul>
      <div className="row">{SEARCHES.map(([s], k) => <button key={s} type="button" className="chip" aria-pressed={k === i} onClick={() => setI(k)}>{s}</button>)}</div></div>
  );
}
function RewriteDemo() {
  const [i, setI] = useState(0), out = useRef(), [, before, after] = REWRITES[i];
  useEffect(() => {
    if (still()) { out.current.textContent = after; return; }
    const o = { n: 0 }, t = gsap.to(o, { n: after.length, duration: 0.9, ease: 'none', delay: 0.35, onUpdate: () => { if (out.current) out.current.textContent = after.slice(0, Math.round(o.n)); } });
    return () => t.kill();
  }, [after]);
  return <div className="demo"><p className="was">{before}</p><p className="now"><Sparkles size={15} /><span ref={out} /></p><div className="row">{REWRITES.map(([l], k) => <button key={l} type="button" className="chip" aria-pressed={k === i} onClick={() => setI(k)}>{l}</button>)}</div></div>;
}

export default function Landing() {
  const { user, signIn, fail } = useApp(), go = useNavigate(), root = useRef(), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (still()) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero h1 span', { yPercent: 110, rotate: 4, duration: 1.1, stagger: 0.12, ease: 'power4.out', delay: 0.1 });
      gsap.from('.hero-text > p, .hero-text > .row', { y: 34, autoAlpha: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out', delay: 0.45 });
      gsap.utils.toArray('.bento > *').forEach((el) => gsap.from(el, { y: 60, autoAlpha: 0, scale: 0.95, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
      gsap.from('.maker .panel', { rotate: -3, y: 50, autoAlpha: 0, duration: 1, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.maker', start: 'top 80%' } });
    }, root);
    return () => ctx.revert();
  }, []);
  const look = async () => { setBusy(true); try { signIn(await api.post('/auth/guest')); go('/app'); } catch (err) { setBusy(false); fail(err); } };
  return (
    <div className="landing" ref={root}>
      {busy && <Busy text="Laying out some notes" />}
      <nav className="nav panel"><Link to="/" className="brand"><Logo size={38} /><b>GlazeNotes</b></Link><span className="nav-links"><a href="#features">Features</a><a href="#about">About</a></span>{user ? <Link className="btn" to="/app">Open my notes</Link> : <span className="row"><Link className="link" to="/auth">Sign in</Link><Link className="btn" to="/auth?new=1">Get started</Link></span>}</nav>
      <section className="hero">
        <div className="hero-text"><h1><i><span>Capture thoughts</span></i><i><span className="glow">before they fade.</span></i></h1><p>Write it down once. GlazeNotes finds it by what it means, answers questions from it, and shows you where the answer came from.</p>
          <div className="row"><Link className="btn big" to={user ? '/app' : '/auth?new=1'}>Start writing free</Link>{!user && <button type="button" className="btn soft big" onClick={look}>Look around first</button>}</div></div>
        <HeroCard />
      </section>
      <section className="features" id="features">
        <header><h2>A second brain that answers back</h2><p>These all work here. Click around.</p></header>
        <div className="bento">
          <article className="panel wide-cell"><h3>Search by meaning</h3><p>Look for “workout” and find “Leg day”. The words don’t have to match.</p><SearchDemo /></article>
          <article className="panel"><h3>Write with help</h3><p>Select a line and let GlazeAI fix it, shorten it or translate it. You decide if it stays.</p><RewriteDemo /></article>
          <article className="panel"><h3>Ask all your notes</h3><p>Every answer names the notes it came from. One click opens them.</p><div className="demo"><p className="say user">What is due this week?</p><p className="say ai">The logo from Priya on Wednesday <b className="cite">1</b> and the estimate on Thursday <b className="cite">2</b></p><span className="source"><b>1</b>Launch checklist</span><span className="source"><b>2</b>Client call</span></div></article>
          <article className="panel"><h3>Workspaces</h3><p>Keep college, work and life apart. Bookmark what matters.</p><div className="demo folders">{[['College', '#38bdf8', 14], ['Work', '#f59e0b', 9], ['Life', '#f472b6', 21]].map(([n, c, k]) => <span key={n}><Folder size={17} color={c} fill={`${c}33`} />{n}<b>{k}</b></span>)}<span><Bookmark size={17} />Bookmarked<b>6</b></span></div></article>
          <article className="panel"><h3>Take it anywhere</h3><p>Real Word, PDF, Markdown and text files, or a link anyone can read.</p><div className="demo files">{['PDF', 'DOCX', 'MD', 'TXT'].map((f) => <i key={f}>{f}</i>)}<span className="field"><Globe size={15} />glazenotes/public/launch</span></div></article>
        </div>
      </section>
      <section className="maker" id="about"><div className="panel"><span className="face">KS</span><div><h2>Made by Kahan Sanghani</h2><p>Full stack developer in Rajkot. GlazeNotes runs on React, Express, Postgres and Gemini.</p><p className="row"><a className="btn soft" href="mailto:krishsangghani@gmail.com"><Mail size={15} />Write to me</a><a className="btn soft" href="https://www.kahan-sanghani.me">See my other work</a></p></div></div></section>
      <footer className="last"><h2>What’s on your mind?</h2><Link className="btn big" to={user ? '/app' : '/auth?new=1'}>Write it down<ArrowUp size={18} style={{ rotate: '45deg' }} /></Link></footer>
    </div>
  );
}
