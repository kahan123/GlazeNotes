import { useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Confirm, Rise, when } from './bits.jsx';

export default function Bin() {
  const { setNotes, toast, fail } = useApp();
  const [list, setList] = useState(null), [sure, setSure] = useState(null);
  useEffect(() => { api.get('/notes?trash=1&limit=200').then((r) => setList(r.notes)).catch((err) => { setList([]); fail(err); }); }, [fail]);
  const drop = (n) => setList((l) => l.filter((x) => x._id !== n._id));
  const back = async (n) => { try { const note = await api.post(`/notes/${n._id}/restore`); drop(n); setNotes((l) => [note, ...l]); toast(`“${n.title}” is back`); } catch (err) { fail(err); } };
  const gone = async (n) => { try { await api.del(`/notes/${n._id}`); drop(n); } catch (err) { fail(err); } };
  return (
    <div className="page">
      <header className="page-head"><div><h1>Bin</h1><p>Notes stay here for 30 days, then they are deleted.</p></div></header>
      {list && !list.length && <div className="empty panel"><h2>The bin is empty</h2><p>Deleted notes wait here in case you change your mind.</p></div>}
      <Rise className="rows" deps={[!!list]}>
        {(list || []).map((n) => (
          <article key={n._id} className="line"><div><h2>{n.title}</h2><p>{n.contentPreview || 'Nothing written'}</p></div><small className="dim">{when(n.deletedAt)}</small>
            <button type="button" className="btn soft" onClick={() => back(n)}><RotateCcw size={15} />Put back</button><button type="button" className="icon red" onClick={() => setSure(n)} aria-label={`Delete ${n.title} for good`}><Trash2 size={16} /></button></article>
        ))}
      </Rise>
      {sure && <Confirm title="Delete for good?" text={`“${sure.title}” can’t be brought back after this.`} yes="Delete for good" onYes={() => gone(sure)} onClose={() => setSure(null)} />}
    </div>
  );
}
