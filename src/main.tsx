import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register relative Service Worker for GitHub Pages subdirectory offline support
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .catch(() => {
        // Gracefully ignore if SW registration is blocked in sandboxed preview iframes
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
