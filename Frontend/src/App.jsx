import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './state.jsx';
import { Busy, Safe, Toasts } from './ui/bits.jsx';
import Landing from './ui/Landing.jsx';
import Auth from './ui/Auth.jsx';
import Shell from './ui/Shell.jsx';
import Home from './ui/Home.jsx';
import Ask from './ui/Ask.jsx';
import Bin from './ui/Bin.jsx';

// The editor is the heaviest part, so it loads when the first note opens.
const Editor = lazy(() => import('./ui/Editor.jsx'));
const PublicNote = lazy(() => import('./ui/PublicNote.jsx'));

function Private({ children }) {
  const { user } = useApp(), at = useLocation();
  return user ? <Shell>{children}</Shell> : <Navigate to="/auth" state={{ from: at.pathname }} replace />;
}
const Lost = () => (
  <main className="lost"><div className="panel"><h1>This page faded</h1><p>There is nothing at this address.</p><Link className="btn" to="/">Back to GlazeNotes</Link></div></main>
);

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Safe><Suspense fallback={<Busy text="Opening" />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/app" element={<Private><Home /></Private>} />
            <Route path="/ask" element={<Private><Ask /></Private>} />
            <Route path="/bin" element={<Private><Bin /></Private>} />
            <Route path="/note/:id" element={<Private><Editor /></Private>} />
            <Route path="/public/:id" element={<PublicNote />} />
            <Route path="*" element={<Lost />} />
          </Routes>
        </Suspense></Safe>
        <Toasts />
      </BrowserRouter>
    </AppProvider>
  );
}
