import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

console.log('✓ main.tsx loaded');
console.log('✓ React version:', React.version);

const rootEl = document.getElementById('root');
console.log('✓ Root element found:', !!rootEl, rootEl);

if (rootEl) {
  try {
    const root = createRoot(rootEl);
    console.log('✓ React root created');
    
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
    console.log('✓ App rendered successfully');
  } catch (error) {
    console.error('✗ Error rendering app:', error);
    rootEl.innerHTML = `<div style="padding: 20px; color: red; font-family: monospace;">
      <h2>Application Error</h2>
      <pre>${error instanceof Error ? error.message : String(error)}</pre>
    </div>`;
  }
} else {
  console.error('✗ Root element not found');
}

