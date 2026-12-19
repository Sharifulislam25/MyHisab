import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ensureSeeded } from './database/seed';
import './styles/index.css';
import { installIOSKeyboardFix } from './utils/iosKeyboard';

installIOSKeyboardFix();

// Ask the browser to keep IndexedDB data even under storage pressure (important on iOS).
if (navigator.storage?.persist) navigator.storage.persist().catch(() => undefined);

ensureSeeded()
  .catch((e) => console.error('Seeding failed', e))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
