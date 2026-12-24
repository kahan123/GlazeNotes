import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { Bookmark, Check, ChevronLeft, ChevronRight, FileText, Folder, FolderPlus, Hash, LogOut, Menu, Moon, Pencil, Plus, Search, Sparkles, Sun, Trash2, UserRound, X } from 'lucide-react';
import { BuiltBy } from './Maker.jsx';
import { api, store } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Confirm, cx, Logo, Modal, still } from './bits.jsx';
import Palette from './Palette.jsx';

const COLORS = ['#4ce092', '#38bdf8', '#a78bfa', '#f472b6', '#f59e0b', '#f87171'];
const FACES = ['Felix', 'Aneka', 'Zoe', 'Jack', 'Bella', 'Leo', 'Willow', 'Max', 'Luna', 'Oliver'].map((s) => `https://api.dicebear.com/7.x/avataaars/svg?seed=${s}`);

function FolderForm({ folder, onClose }) {
  const { addFolder, editFolder, fail } = useApp();
  const [name, setName] = useState(folder?.name || ''), [color, setColor] = useState(folder?.color || COLORS[0]);
  const save = async (e) => { e.preventDefault(); try { await (folder ? editFolder(folder, { name, color }) : addFolder(name, color)); onClose(); } catch (err) { fail(err); } };
  return (
    <form className="folder-form" onSubmit={save}>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Workspace name" aria-label="Workspace name" maxLength={40} onKeyDown={(e) => e.key === 'Escape' && onClose()} />
      <div className="row between">
        <span className="swatches" role="radiogroup" aria-label="Colour">{COLORS.map((c) => <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={c} style={{ '--c': c }} onClick={() => setColor(c)} />)}</span>
        <span className="row"><button type="button" className="icon bare" onClick={onClose} aria-label="Cancel"><X size={15} /></button><button className="icon bare mint" aria-label="Save workspace" disabled={!name.trim()}><Check size={16} /></button></span>
      </div>
    </form>
  );
}

function Profile({ onClose }) {
  const { user, patchUser, signOut, fail, toast } = useApp(), go = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' }), [error, setError] = useState('');
  const face = async (avatar) => { const was = user.avatar; patchUser({ avatar }); try { await api.put('/auth/avatar', { avatar }); } catch (err) { patchUser({ avatar: was }); fail(err); } };
  const keep = async (e) => { e.preventDefault(); try { patchUser(await api.post('/auth/keep', form)); toast('It’s yours. All your notes came along.'); onClose(); } catch (err) { setError(err.message); } };
  return (
    <Modal title={user.isGuest ? 'You’re looking around as a guest' : user.name} onClose={onClose} width={520}>
      {user.isGuest ? (
        <form className="stack" onSubmit={keep}>
          <p>Guest notes are deleted after three days. Add an email and a password to keep them.</p>
          {[['name', 'Your name', 'text', 'name'], ['email', 'Email', 'email', 'email'], ['password', 'Password, 8 characters or more', 'password', 'new-password']].map(([k, l, type, auto]) => <label key={k} className="field"><input type={type} placeholder={l} aria-label={l} autoComplete={auto} required value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>)}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn wide">Keep my notes</button>
        </form>
      ) : <p className="dim">{user.email}</p>}
      <h3>Your picture</h3>
      <div className="faces">{FACES.map((f) => <button key={f} type="button" aria-pressed={f === user.avatar} aria-label="Use this picture" onClick={() => face(f)}><img src={f} alt="" loading="lazy" /></button>)}</div>
      <button type="button" className="btn soft wide" onClick={() => { signOut(); go('/'); }}><LogOut size={16} />{user.isGuest ? 'Leave and lose these notes' : 'Sign out'}</button>
    </Modal>
  );
}

export default function Shell({ children }) {
  const { user, notes, folders, tags, createNote, removeFolder, fail } = useApp();
  const go = useNavigate(), at = useLocation(), [params] = useSearchParams();
  const [small, setSmall] = useState(() => !!store.get('sidebar')), [open, setOpen] = useState(false);
  const [light, setLight] = useState(() => document.documentElement.classList.contains('light-theme'));
  const [form, setForm] = useState(null), [gone, setGone] = useState(null), [profile, setProfile] = useState(false), [palette, setPalette] = useState(false);
  const main = useRef(), here = at.pathname + at.search;

  useEffect(() => { setOpen(false); }, [here]);
  useEffect(() => { store.set('sidebar', small || null); }, [small]);
  useEffect(() => { if (!still()) gsap.fromTo(main.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, clearProps: 'opacity,visibility' }); }, [at.pathname]);
  useEffect(() => {
    const key = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  const theme = () => { const l = !light; setLight(l); document.documentElement.classList.toggle('light-theme', l); localStorage.setItem('theme', l ? 'light' : 'dark'); };
  const add = async () => { try { go(`/note/${(await createNote({ folder: params.get('in') && params.get('in') !== 'none' ? params.get('in') : undefined }))._id}`); } catch (err) { fail(err); } };
  const closePalette = useCallback(() => setPalette(false), []), closeProfile = useCallback(() => setProfile(false), []), closeGone = useCallback(() => setGone(null), []);

  const count = (id) => notes.filter((n) => (id === 'none' ? !n.folder : n.folder === id)).length;
  const item = (to, Icon, label, n, extra) => (
    <NavLink to={to} end className={() => cx('side-link', here === to && 'on')} title={small ? label : undefined}><Icon size={17} {...extra} /><span>{label}</span>{n != null && <b>{n}</b>}</NavLink>
  );
  return (
    <div className={cx('shell', small && 'is-small', open && 'is-open')}>
      <header className="topbar">
        <button type="button" className="icon" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={19} /></button>
        <NavLink to="/app" className="brand"><Logo size={34} /><b>GlazeNotes</b></NavLink>
        <button type="button" className="icon" onClick={() => setPalette(true)} aria-label="Search"><Search size={18} /></button>
      </header>
      {open && <button type="button" className="shade" onClick={() => setOpen(false)} aria-label="Close menu" />}
      <nav className="side" aria-label="Notes">
        <div className="row between side-top">
          <NavLink to="/app" className="brand"><Logo size={40} /><span><b>GlazeNotes</b><small>with GlazeAI</small></span></NavLink>
          <button type="button" className="icon side-fold" onClick={() => setSmall(!small)} aria-label={small ? 'Widen the menu' : 'Fold the menu'}>{small ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>
        </div>
        <button type="button" className="btn soft wide side-new" onClick={add} title="New note"><Plus size={17} /><span>New note</span></button>
        <div className="side-scroll">
          {item('/app', FileText, 'All notes', notes.length)}
          {item('/app?pinned=1', Bookmark, 'Bookmarked', notes.filter((n) => n.isPinned).length)}
          {item('/ask', Sparkles, 'Ask GlazeAI')}
          <button type="button" className="side-link" onClick={() => setPalette(true)} title={small ? 'Search' : undefined}><Search size={17} /><span>Search</span><kbd>Ctrl K</kbd></button>
          <div className="side-head"><span>Workspaces</span><button type="button" className="icon bare" onClick={() => setForm('new')} aria-label="New workspace"><FolderPlus size={16} /></button></div>
          {form === 'new' && <FolderForm onClose={() => setForm(null)} />}
          {folders.map((f) => form === f._id ? <FolderForm key={f._id} folder={f} onClose={() => setForm(null)} /> : (
            <div key={f._id} className="side-folder">{item(`/app?in=${f._id}`, Folder, f.name, count(f._id), { color: f.color, fill: `${f.color}33` })}
              <span className="side-tools"><button type="button" className="icon bare" onClick={() => setForm(f._id)} aria-label={`Rename ${f.name}`}><Pencil size={13} /></button><button type="button" className="icon bare" onClick={() => setGone(f)} aria-label={`Delete ${f.name}`}><Trash2 size={13} /></button></span></div>
          ))}
          {item('/app?in=none', Folder, 'No workspace', count('none'))}
          {tags.length > 0 && <div className="side-head"><span>Tags</span></div>}
          {tags.slice(0, 14).map(([t, n]) => <div key={t}>{item(`/app?tag=${encodeURIComponent(t)}`, Hash, t, n)}</div>)}
          <div className="side-head" />
          {item('/bin', Trash2, 'Bin')}
        </div>
        <BuiltBy />
        <div className="side-foot">
          <button type="button" className="me" onClick={() => setProfile(true)}><img src={user.avatar} alt="" width="38" height="38" /><span><b>{user.name}</b><small>{user.isGuest ? 'Keep these notes' : user.email}</small></span></button>
          <button type="button" className="icon" onClick={theme} aria-label={light ? 'Dark theme' : 'Light theme'}>{light ? <Moon size={16} /> : <Sun size={16} />}</button>
        </div>
      </nav>
      <main className="stage" ref={main}>
        {user.isGuest && at.pathname === '/app' && <button type="button" className="guest" onClick={() => setProfile(true)}><UserRound size={16} />You’re a guest. These notes are deleted after three days. <u>Keep them</u></button>}
        {children}
      </main>
      {palette && <Palette onClose={closePalette} onNew={add} />}
      {profile && <Profile onClose={closeProfile} />}
      {gone && <Confirm title={`Delete “${gone.name}”?`} text="The workspace goes. The notes inside stay, without a workspace." onYes={() => removeFolder(gone).then(() => here.includes(gone._id) && go('/app')).catch(fail)} onClose={closeGone} />}
    </div>
  );
}
