import { useRef } from 'react';
import { Pin, Trash2 } from 'lucide-react';
import gsap from 'gsap';
import { drip, glazeOf, paint } from '../lib/glaze.js';

const when = (d) => { const n = Math.floor((new Date().setHours(23, 59, 59, 999) - new Date(d)) / 864e5); return n < 1 ? 'Today' : n < 2 ? 'Yesterday' : n < 7 ? `${n} days ago` : new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: n > 330 ? 'numeric' : undefined }); };

/** A note as a glazed tile. The light on it follows the pointer. */
export default function Tile({ note, folders, onOpen, onPin, onDelete, score, still }) {
  const root = useRef(), move = useRef();
  const light = (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = root.current, b = el.getBoundingClientRect();
    move.current ||= [gsap.quickTo(el, '--lx', { duration: 0.5, ease: 'power3' }), gsap.quickTo(el, '--ly', { duration: 0.5, ease: 'power3' })];
    move.current[0](((e.clientX - b.left) / b.width) * 100); move.current[1](((e.clientY - b.top) / b.height) * 100);
  };
  const leave = () => { move.current?.[0](16); move.current?.[1](0); };
  return (
    <article ref={root} className="tile" style={paint(glazeOf(note, folders))} data-flip-id={note._id} data-id={note._id} onPointerMove={light} onPointerLeave={leave}
      draggable={!still} onDragStart={(e) => { e.dataTransfer.setData('text/note', note._id); e.dataTransfer.effectAllowed = 'move'; document.body.dataset.dragging = ''; }} onDragEnd={() => delete document.body.dataset.dragging}>
      <button type="button" className="tile-face" onClick={() => onOpen?.(note, root.current)}>
        <h3>{note.title || 'Untitled'}</h3>
        <p>{note.contentPreview || 'Nothing written yet.'}</p>
      </button>
      <svg className="drip" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={drip(note._id)} /></svg>
      <footer>
        <span className="tile-meta">{score ? `${Math.round(score * 100)}% match` : when(note.updatedAt)}</span>
        <span className="tile-tags">{(note.tags || []).slice(0, 2).map((t) => <i key={t}>{t}</i>)}</span>
      </footer>
      {!still && (
        <div className="tile-tools">
          <button type="button" aria-pressed={!!note.isPinned} aria-label={note.isPinned ? 'Unpin' : 'Pin to the top'} onClick={() => onPin(note)}><Pin size={16} fill={note.isPinned ? 'currentColor' : 'none'} /></button>
          <button type="button" aria-label={`Delete ${note.title}`} onClick={() => onDelete(note)}><Trash2 size={16} /></button>
        </div>
      )}
    </article>
  );
}
