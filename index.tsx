
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Enable smooth scrolling globally
if (typeof document !== 'undefined') {
  document.documentElement.style.scrollBehavior = 'smooth';
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ('serviceWorker' in navigator && (import.meta as any).env?.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
