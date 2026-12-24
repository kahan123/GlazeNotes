import { BuiltBy } from './Maker.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import gsap from 'gsap';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Busy, Logo, still } from './bits.jsx';

const hasGoogle = !!import.meta.env.VITE_GOOGLE_CLIENT_ID;
function GoogleButton({ onToken, onError }) {
  const open = useGoogleLogin({ onSuccess: (r) => onToken(r.access_token), onError: () => onError('Google sign-in didn’t finish.') });
  return (
    <button type="button" className="btn soft wide" onClick={() => open()}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-2 3.3-4.9 3.3-8.2z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.6l-3.6-2.8c-1 .7-2.3 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.2v2.8A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7H2.2a11 11 0 0 0 0 10z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.2 7l3.6 2.9C6.7 7.300 9.100 5.400 12 5.400z" /></svg>
      Continue with Google
    </button>
  );
}

/** Two halves: the form, and a mint panel that slides across when you switch between signing in and signing up. */
export default function Auth() {
  const { user, signIn } = useApp(), go = useNavigate(), from = useLocation().state?.from || '/app';
  const [params, setParams] = useSearchParams(), isNew = params.has('new');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState('');
  const card = useRef(), fields = useRef();

  useEffect(() => { if (still() || !card.current) return; const t = gsap.fromTo(card.current, { y: 44, scale: 0.95, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 1, ease: 'power4.out', clearProps: 'all' }); return () => t.revert(); }, []);
  useEffect(() => { if (!still() && fields.current) gsap.fromTo(fields.current.children, { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.05, ease: 'power2.out', overwrite: true }); }, [isNew]);
  if (user && !busy) return <Navigate to={from} replace />;

  const enter = async (text, path, body) => {
    setError(''); setBusy(text);
    try { signIn(await api.post(path, body)); go(from, { replace: true }); } catch (err) { setError(err.message); setBusy(''); }
  };
  const submit = (e) => { e.preventDefault(); enter(isNew ? 'Making your account' : 'Opening your notes', isNew ? '/auth/register' : '/auth/login', form); };
  const swap = () => { setError(''); setParams(isNew ? {} : { new: '1' }, { replace: true, state: { from } }); };
  const field = (key, Icon, label, props) => (
    <label className="field"><Icon size={17} aria-hidden="true" /><input name={key} aria-label={label} placeholder={label} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} required {...props} />
      {key === 'password' && <button type="button" className="icon bare" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>}
    </label>
  );
  return (
    <main className="auth">
      {busy && <Busy text={busy} />}
      <div className={`auth-card${isNew ? ' is-new' : ''}`} ref={card}>
        <form onSubmit={submit}>
          <div className="auth-fields" ref={fields}>
            <Link to="/" aria-label="GlazeNotes home"><Logo size={58} /></Link>
            <h1>{isNew ? 'Create account' : 'Sign in'}</h1>
            {hasGoogle && <GoogleButton onToken={(token) => enter('Opening your notes', '/auth/google', { token })} onError={setError} />}
            {hasGoogle && <p className="dim small">or use your email</p>}
            {isNew && field('name', User, 'Your name', { autoComplete: 'name', maxLength: 80 })}
            {field('email', Mail, 'Email', { type: 'email', autoComplete: 'email' })}
            {field('password', Lock, isNew ? 'Password, 8 characters or more' : 'Password', { type: show ? 'text' : 'password', autoComplete: isNew ? 'new-password' : 'current-password', minLength: isNew ? 8 : undefined })}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn wide">{isNew ? 'Create account' : 'Sign in'}</button>
            <button type="button" className="link only-small" onClick={swap}>{isNew ? 'I already have an account' : 'Create an account'}</button>
          </div>
        </form>
        <aside>
          <div>
            <h2>{isNew ? 'Already writing here?' : 'New to GlazeNotes?'}</h2>
            <p>{isNew ? 'Sign in and your notes are where you left them.' : 'Make an account in ten seconds. It is free.'}</p>
            <button type="button" className="btn dark big-only" onClick={swap}>{isNew ? 'Sign in' : 'Create an account'}</button>
            <hr />
            <p>Just looking? Open it with sample notes, no account needed.</p>
            <button type="button" className="btn clear" onClick={() => enter('Laying out some notes', '/auth/guest')}>Look around first</button>
          </div>
        </aside>
      </div>
      <BuiltBy />
    </main>
  );
}
