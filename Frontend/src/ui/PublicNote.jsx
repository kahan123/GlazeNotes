import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { api } from '../lib/api.js';
import { BuiltBy } from './Maker.jsx';
import { Busy, Logo, when } from './bits.jsx';

export default function PublicNote() {
  const { id } = useParams(), [note, setNote] = useState(null), [error, setError] = useState('');
  useEffect(() => { api.get(`/notes/public/${id}`).then((n) => { setNote(n); document.title = `${n.title} | GlazeNotes`; }).catch((err) => setError(err.message)); }, [id]);
  if (!note && !error) return <Busy text="Opening the note" />;
  return (
    <main className="public">
      <header><Link to="/" className="brand"><Logo size={36} /><b>GlazeNotes</b></Link><Link className="btn" to="/auth?new=1">Write your own</Link></header>
      {error ? <div className="empty panel"><h1>Nothing to see</h1><p>{error}</p></div> : <article className="panel"><h1>{note.title}</h1><p className="dim">{note.author}, {when(note.updatedAt).toLowerCase()}</p><div className="prose" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(note.content) }} /></article>}
      <BuiltBy />
    </main>
  );
}
