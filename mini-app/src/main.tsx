import React from 'react';
import ReactDOM from 'react-dom/client';
import { retrieveLaunchParams } from '@telegram-apps/sdk-react';
import App from './App';
import { validateAndGetSession, installSession } from './lib/auth';
import './styles/globals.css';

async function bootstrap() {
  try {
    const { initDataRaw } = retrieveLaunchParams();
    if (!initDataRaw) throw new Error('No initData - not inside Telegram');
    const tokens = await validateAndGetSession(initDataRaw);
    await installSession(tokens);
  } catch (error) {
    console.error('Bootstrap failed', error);
    const root = document.getElementById('root');
    if (root) {
      root.innerText = 'Authentication failed. Reopen from Telegram.';
    }
    return;
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

bootstrap();
