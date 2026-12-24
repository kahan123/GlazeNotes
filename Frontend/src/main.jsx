import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import '@fontsource-variable/manrope';
import './app.css';
import App from './App.jsx';

const google = import.meta.env.VITE_GOOGLE_CLIENT_ID;
createRoot(document.getElementById('root')).render(<StrictMode>{google ? <GoogleOAuthProvider clientId={google}><App /></GoogleOAuthProvider> : <App />}</StrictMode>);
