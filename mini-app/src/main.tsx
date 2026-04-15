import React from 'react';
import ReactDOM from 'react-dom/client';
import { retrieveLaunchParams } from '@telegram-apps/sdk-react';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { validateAndGetSession, installSession } from './lib/auth';
import './styles/globals.css';

async function bootstrap() {
  try {
    // E2E tests pre-seed this flag to bypass Telegram SDK initialization
    const e2eAuth = sessionStorage.getItem('e2e-auth');
    if (!e2eAuth) {
      const { initDataRaw } = retrieveLaunchParams();
      if (!initDataRaw) throw new Error('No initData - not inside Telegram');
      const tokens = await validateAndGetSession(initDataRaw);
      await installSession(tokens);
    } else {
      const tokens = JSON.parse(e2eAuth);
      await installSession(tokens);
    }
  } catch (error) {
    console.error('Bootstrap failed', error);
    const root = document.getElementById('root');
    if (root) {
      const msg = error instanceof Error ? error.message : String(error);
      root.innerHTML = `<div style="padding:16px;color:#111;background:#fff;min-height:100vh;font-family:system-ui"><h2 style="font-size:18px;font-weight:700;margin-bottom:8px">Authentication failed</h2><p style="font-size:14px;margin-bottom:8px">${msg}</p><p style="font-size:12px;color:#666">Reopen from Telegram.</p></div>`;
    }
    return;
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}

bootstrap();
