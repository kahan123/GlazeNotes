import { useApp } from '../state.jsx';

export default function Toasts() {
  const { toasts, drop } = useApp();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className="toast"><span>{t.text}</span>{t.action && <button type="button" onClick={() => { t.run(); drop(t.id); }}>{t.action}</button>}</div>)}
    </div>
  );
}
