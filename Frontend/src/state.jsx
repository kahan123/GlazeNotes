import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api, { GUEST, serverUp, session, why } from './lib/api.js';

const Ctx = createContext(null);
// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => useContext(Ctx);
const newest = (a, b) => (!!b.isPinned - !!a.isPinned) || (new Date(b.updatedAt) - new Date(a.updatedAt));

export function AppProvider({ children }) {
  const [user, setUser] = useState(session.get);
  const [notes, setNotes] = useState([]);
  const [folders, setFolders] = useState([]);
  const [status, setStatus] = useState('idle'); // idle, loading, ready, error
  const [problem, setProblem] = useState('');
  const [toasts, setToasts] = useState([]);
  const [accounts, setAccounts] = useState(false);
  useEffect(() => { serverUp().then(setAccounts); }, []);
  const [theme, setTheme] = useState(() => localStorage.getItem('glaze:theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const going = useRef(new Map()); // notes waiting to be deleted, still undoable

  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('glaze:theme', theme); }, [theme]);

  const drop = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((text, extra = {}) => {
    const id = Math.random(); setToasts((t) => [...t.slice(-2), { id, text, ...extra }]);
    setTimeout(() => drop(id), extra.ms || 4200); return id;
  }, [drop]);

  const signIn = useCallback((u) => { session.set(u); setNotes([]); setFolders([]); setStatus('idle'); setUser(u); }, []);
  const tryDemo = useCallback(() => signIn(GUEST), [signIn]);
  const signOut = useCallback(() => signIn(null), [signIn]);
  useEffect(() => { const f = () => { signIn(null); toast('You were signed out. Sign in again to carry on.'); }; addEventListener('glaze:signed-out', f); return () => removeEventListener('glaze:signed-out', f); }, [signIn, toast]);

  const refresh = useCallback(async () => {
    if (!session.get()) return;
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    try {
      const [f, first] = await Promise.all([api.get('/folders'), api.get('/notes?page=1&limit=100')]);
      let all = first.data.notes, more = first.data.pagination?.hasMore;
      for (let page = 2; more; page++) { const { data } = await api.get(`/notes?page=${page}&limit=100`); all = [...all, ...data.notes]; more = data.pagination?.hasMore; }
      setFolders(f.data); setNotes(all.filter((n) => !going.current.has(n._id))); setStatus('ready');
    } catch (err) { setProblem(why(err, 'Your notes didn’t load.')); setStatus('error'); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (user) refresh(); }, [user, refresh]);

  const patchLocal = useCallback((id, patch) => setNotes((ns) => ns.map((n) => (n._id === id ? { ...n, ...patch } : n))), []);
  const patchNote = useCallback(async (id, patch) => {
    let before; setNotes((ns) => ns.map((n) => { if (n._id !== id) return n; before = n; return { ...n, ...patch }; }));
    try { return (await api.put(`/notes/${id}`, patch)).data; } catch (err) { if (before) patchLocal(id, before); toast(why(err, 'That change wasn’t saved.')); return null; }
  }, [patchLocal, toast]);
  const addNote = useCallback(async (seed = {}) => {
    try { const { data } = await api.post('/notes', { title: 'Untitled', content: '<p></p>', ...seed }); setNotes((ns) => [data, ...ns]); return data; } catch (err) { toast(why(err, 'The note wasn’t created.')); return null; }
  }, [toast]);

  const finish = useCallback((id) => { const g = going.current.get(id); if (!g) return; clearTimeout(g.timer); going.current.delete(id); api.delete(`/notes/${id}`).catch(() => { setNotes((ns) => [g.note, ...ns]); toast('The note wasn’t deleted.'); }); }, [toast]);
  const removeNote = useCallback((note) => {
    setNotes((ns) => ns.filter((n) => n._id !== note._id));
    going.current.set(note._id, { note, timer: setTimeout(() => finish(note._id), 6000) });
    toast(`Deleted “${note.title || 'Untitled'}”`, { ms: 6000, action: 'Undo', run: () => { const g = going.current.get(note._id); if (!g) return; clearTimeout(g.timer); going.current.delete(note._id); setNotes((ns) => [note, ...ns]); } });
  }, [finish, toast]);
  useEffect(() => { const f = () => [...going.current.keys()].forEach(finish); addEventListener('pagehide', f); return () => removeEventListener('pagehide', f); }, [finish]);

  const addFolder = useCallback(async (name, color) => { try { const { data } = await api.post('/folders', { name, color }); setFolders((f) => [...f, data]); return data; } catch (err) { toast(why(err, 'The shelf wasn’t created.')); return null; } }, [toast]);
  const removeFolder = useCallback(async (id) => { try { await api.delete(`/folders/${id}`); setFolders((f) => f.filter((x) => x._id !== id)); setNotes((ns) => ns.map((n) => (n.folder === id ? { ...n, folder: null } : n))); } catch (err) { toast(why(err, 'The shelf wasn’t removed.')); } }, [toast]);

  const sorted = useMemo(() => [...notes].sort(newest), [notes]);
  return <Ctx.Provider value={{ user, accounts, signIn, signOut, tryDemo, notes: sorted, folders, status, problem, refresh, patchLocal, patchNote, addNote, removeNote, addFolder, removeFolder, toast, toasts, drop, theme, setTheme }}>{children}</Ctx.Provider>;
}
