import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, store, whenSignedOut } from './lib/api.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

/** Who is signed in, their notes and workspaces, and the small messages at the bottom of the screen. */
export function AppProvider({ children }) {
  const [user, setUser] = useState(() => store.get('user'));
  // The last known list shows at once; the server's list replaces it a moment later.
  const [notes, setNotes] = useState(() => store.get('notes') || []);
  const [folders, setFolders] = useState(() => store.get('folders') || []);
  const [ready, setReady] = useState(() => !!store.get('notes'));
  const [error, setError] = useState('');
  const [toasts, setToasts] = useState([]);
  const seq = useRef(0);

  const toast = useCallback((text, action) => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 7000 : 3600);
  }, []);
  const fail = useCallback((err) => toast(err.message), [toast]);

  const signIn = useCallback((u) => { store.set('user', u); store.set('notes', null); store.set('folders', null); setNotes([]); setFolders([]); setReady(false); setUser(u); }, []);
  const signOut = useCallback(() => { for (const k of ['user', 'notes', 'folders']) store.set(k, null); setUser(null); setNotes([]); setFolders([]); setReady(false); }, []);
  const patchUser = useCallback((u) => setUser((old) => { const next = { ...old, ...u }; store.set('user', next); return next; }), []);
  useEffect(() => whenSignedOut(() => { signOut(); toast('Your sign-in has ended. Sign in again.'); }), [signOut, toast]);

  const id = user?._id;
  const load = useCallback(async () => {
    setError('');
    try {
      const [n, f] = await Promise.all([api.get('/notes?limit=200'), api.get('/folders')]);
      setNotes(n.notes); setFolders(f); setReady(true);
    } catch (err) { setError(err.message); }
  }, []);
  useEffect(() => { if (id) load(); }, [id, load]);
  useEffect(() => { if (id && ready) { store.set('notes', notes.map((n) => ({ ...n, content: undefined }))); store.set('folders', folders); } }, [id, ready, notes, folders]);

  const patchNote = useCallback((noteId, change) => setNotes((l) => l.map((n) => (n._id === noteId ? { ...n, ...change } : n))), []);
  const act = useMemo(() => ({
    async createNote(fields = {}) { const n = await api.post('/notes', fields); setNotes((l) => [n, ...l]); return n; },
    async pin(n) { patchNote(n._id, { isPinned: !n.isPinned }); try { await api.put(`/notes/${n._id}`, { isPinned: !n.isPinned }); } catch (err) { patchNote(n._id, { isPinned: n.isPinned }); fail(err); } },
    async move(n, folder) { const was = n.folder; patchNote(n._id, { folder }); try { await api.put(`/notes/${n._id}`, { folder }); } catch (err) { patchNote(n._id, { folder: was }); fail(err); } },
    async bin(n) {
      setNotes((l) => l.filter((x) => x._id !== n._id));
      try {
        await api.del(`/notes/${n._id}`);
        toast(`“${n.title}” is in the bin`, { label: 'Undo', run: async () => { const back = await api.post(`/notes/${n._id}/restore`); setNotes((l) => [back, ...l]); } });
      } catch (err) { setNotes((l) => [n, ...l]); fail(err); }
    },
    async addFolder(name, color) { const f = await api.post('/folders', { name, color }); setFolders((l) => [...l, f]); return f; },
    async editFolder(f, change) { const next = await api.put(`/folders/${f._id}`, change); setFolders((l) => l.map((x) => (x._id === f._id ? next : x))); },
    async removeFolder(f) { await api.del(`/folders/${f._id}`); setFolders((l) => l.filter((x) => x._id !== f._id)); setNotes((l) => l.map((n) => (n.folder === f._id ? { ...n, folder: null } : n))); },
  }), [patchNote, fail, toast]);

  const tags = useMemo(() => { const m = new Map(); for (const n of notes) for (const t of n.tags) m.set(t, (m.get(t) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [notes]);
  const value = { user, signIn, signOut, patchUser, notes, setNotes, folders, tags, ready, error, load, patchNote, ...act, toast, fail, toasts };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
