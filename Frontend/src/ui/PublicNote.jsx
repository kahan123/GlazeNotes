import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import api, { why } from '../lib/api.js';
import { drip, paint } from '../lib/glaze.js';
import Mark from './Mark.jsx';

/** A shared note. What other people wrote is cleaned before it touches the page. */
export default function PublicNote() {
  const { id } = useParams(), [note, setNote] = useState(null), [error, setError] = useState('');
  useEffect(() => { api.get(`/notes/public/${id}`).then(({ data }) => { setNote(data); document.title = `${data.title}, GlazeNotes`; }).catch((e) => setError(why(e, 'This note is private or no longer exists.'))); return () => { document.title = 'GlazeNotes'; }; }, [id]);
  const html = useMemo(() => (note ? DOMPurify.sanitize(note.content, { FORBID_TAGS: ['style', 'form', 'input', 'iframe'], FORBID_ATTR: ['style'] }) : ''), [note]);
  return (
    <main className="page public" style={paint('#3E9C7C')}>
      <header className="band"><div className="band-row"><Link to="/" className="brand"><Mark />GlazeNotes</Link></div><h1>{note ? note.title : error ? 'You can’t open this one' : 'Opening the note'}</h1><svg className="drip" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={drip(id, 9)} /></svg></header>
      <div className="desk"><section className="paper">{error ? <><p>{error}</p><Link className="btn" to="/">Go to GlazeNotes</Link></> : <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />}</section></div>
    </main>
  );
}
