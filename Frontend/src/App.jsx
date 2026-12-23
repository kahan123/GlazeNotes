import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './state.jsx';
import Landing from './ui/Landing.jsx';
import Toasts from './ui/Toasts.jsx';

const Shell = lazy(() => import('./ui/Shell.jsx'));
const Shelf = lazy(() => import('./ui/Shelf.jsx'));
const Editor = lazy(() => import('./ui/Editor.jsx'));
const Auth = lazy(() => import('./ui/Auth.jsx'));
const PublicNote = lazy(() => import('./ui/PublicNote.jsx'));

const Private = ({ children }) => (useApp().user ? children : <Navigate to="/auth" replace />);

export default function App() {
  return (
    <>
      <Suspense fallback={<div className="wait" role="status"><i /><span className="sr">Loading</span></div>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/public/:id" element={<PublicNote />} />
          <Route element={<Private><Shell /></Private>}>
            <Route path="/app" element={<Shelf />} />
            <Route path="/note/:id" element={<Editor />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toasts />
    </>
  );
}
