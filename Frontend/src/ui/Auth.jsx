import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import gsap from 'gsap';
import { useApp } from '../state.jsx';
import api, { hasServer, why } from '../lib/api.js';
import { drip, paint } from '../lib/glaze.js';
import Mark from './Mark.jsx';

const google = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function Auth() {
  const { signIn, tryDemo } = useApp(), go = useNavigate(), [p] = useSearchParams();
  const [fresh, setFresh] = useState(!!p.get('new')), [error, setError] = useState(''), [busy, setBusy] = useState(''), [show, setShow] = useState(false);
  const root = useRef();
  useEffect(() => { const c = gsap.context(() => gsap.timeline().from('.auth-card', { y: 60, autoAlpha: 0, duration: 0.8, ease: 'power4.out' }).from('.auth-card .drip', { scaleY: 0, duration: 1.4, ease: 'elastic.out(1,.6)' }, 0.3).from('.auth-card form > *', { y: 16, autoAlpha: 0, stagger: 0.05, duration: 0.45, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }, 0.35), root); return () => c.revert(); }, []);
  const enter = async (path, body) => {
    setError(''); setBusy('Signing in'); const slow = setTimeout(() => setBusy('Waking the server, up to a minute'), 3500);
    try { const { data } = await api.post(path, body); signIn(data); go('/app'); } catch (err) { setError(why(err, 'That didn’t work. Try again.')); gsap.fromTo('.auth-card', { x: -9 }, { x: 0, duration: 0.6, ease: 'elastic.out(1.2,.25)' }); } finally { clearTimeout(slow); setBusy(''); }
  };
  const demo = () => { tryDemo(); go('/app'); };
  return (
    <main className="auth" ref={root}>
      <Link to="/" className="brand"><Mark />GlazeNotes</Link>
      <div className="auth-card" style={paint('#3E9C7C')}>
        <div className="auth-top"><h1>{!hasServer ? 'Try it right here' : fresh ? 'Create your account' : 'Welcome back'}</h1><p>{hasServer ? 'Your notes follow you to every device.' : 'No account needed. Your notes stay in this browser.'}</p><svg className="drip" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={drip('welcome', 7)} /></svg></div>
        {hasServer ? (
          <form onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); enter(fresh ? '/auth/register' : '/auth/login', f); }}>
            {fresh && <label>Name<input name="name" required autoComplete="name" maxLength={80} /></label>}
            <label>Email<input name="email" type="email" required autoComplete="email" /></label>
            <label>Password<span className="pw"><input name="password" type={show ? 'text' : 'password'} required minLength={fresh ? 8 : undefined} autoComplete={fresh ? 'new-password' : 'current-password'} /><button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></span>{fresh && <small>8 characters or more</small>}</label>
            {error && <p className="err" role="alert">{error}</p>}
            <button type="submit" className="btn" disabled={!!busy}>{busy || (fresh ? 'Create account' : 'Sign in')}</button>
            {google && <GoogleOAuthProvider clientId={google}><Google onToken={(token) => enter('/auth/google', { token })} onFail={() => setError('Google sign-in was closed before it finished.')} /></GoogleOAuthProvider>}
            <p className="swap">{fresh ? 'Already have an account?' : 'New here?'} <button type="button" className="link" onClick={() => { setFresh(!fresh); setError(''); }}>{fresh ? 'Sign in' : 'Create an account'}</button></p>
            <button type="button" className="link center" onClick={demo}>Try it without an account</button>
          </form>
        ) : <form onSubmit={(e) => { e.preventDefault(); demo(); }}><button type="submit" className="btn">Open the demo</button></form>}
      </div>
    </main>
  );
}
function Google({ onToken, onFail }) { const start = useGoogleLogin({ onSuccess: (r) => onToken(r.access_token), onError: onFail }); return <button type="button" className="btn plain" onClick={() => start()}>Continue with Google</button>; }
