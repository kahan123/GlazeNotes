import axios from 'axios';
import demoAdapter from './demo.js';

const base = import.meta.env.VITE_API_BASE_URL;
export const hasServer = !!base;
/** Is there a server with a working database behind it? Accounts are offered only then. */
export const serverUp = () => (base ? fetch(`${base}/health`, { signal: AbortSignal.timeout(60000) }).then((r) => r.ok, () => false) : Promise.resolve(false));
export const session = {
  get() { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } },
  set(u) { if (u) localStorage.setItem('user', JSON.stringify(u)); else localStorage.removeItem('user'); },
};
export const GUEST = { _id: 'guest', name: 'Guest', demo: true };

const api = axios.create({ baseURL: base, timeout: 45000 });
api.interceptors.request.use((config) => {
  const user = session.get();
  if (user?.token) config.headers.Authorization = `Bearer ${user.token}`;
  const signIn = config.url.startsWith('/auth/') && config.url !== '/auth/avatar';
  // no server configured, or a guest: the demo answers instead
  if (!hasServer || (user?.demo && !signIn) || config.local) { config.adapter = demoAdapter; config.baseURL = ''; }
  return config;
});
api.interceptors.response.use((r) => r, (err) => {
  if (err.response?.status === 401 && session.get()?.token) { session.set(null); dispatchEvent(new Event('glaze:signed-out')); }
  return Promise.reject(err);
});
export const why = (err, otherwise) => err.response?.data?.message || (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED' ? 'The server didn’t answer. Check your connection and try again.' : otherwise);
export default api;
