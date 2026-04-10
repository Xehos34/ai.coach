import { hapticFeedback, retrieveLaunchParams } from '@telegram-apps/sdk-react';

export function getLaunchParams() {
  return retrieveLaunchParams();
}

export function impactMedium() {
  hapticFeedback.impactOccurred('medium');
}

export function selectionChanged() {
  hapticFeedback.selectionChanged();
}

export function notifySuccess() {
  hapticFeedback.notificationOccurred('success');
}

export function notifyError() {
  hapticFeedback.notificationOccurred('error');
}

export function showConfirm(message: string): Promise<boolean> {
  const webApp = window.Telegram?.WebApp;
  const confirm = webApp?.showConfirm;
  if (confirm) {
    return new Promise((resolve) => confirm(message, resolve));
  }
  return Promise.resolve(window.confirm(message));
}
