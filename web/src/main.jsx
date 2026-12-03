import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { registerServiceWorker } from './lib/pwa';

registerServiceWorker();

// Sanitize any legacy dark/obsidian theme before first React paint
try {
  const savedTheme = String(localStorage.getItem('life_os_theme_v3') || '').trim().toLowerCase();
  const safeTheme = savedTheme === 'ceramic' || savedTheme === 'blush' ? savedTheme : 'ceramic';
  localStorage.setItem('life_os_theme_v3', safeTheme);
  document.documentElement.setAttribute('data-theme', safeTheme);
  document.documentElement.classList.remove('dark', 'theme-dark');
  document.body?.classList.remove('dark', 'theme-dark');
} catch {
  // Ignore storage restrictions
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
