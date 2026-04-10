import { useEffect } from 'react';
import { themeParams, useSignal } from '@telegram-apps/sdk-react';

type TelegramTheme = {
  bg_color?: string;
  text_color?: string;
  hint_color?: string;
  link_color?: string;
  button_color?: string;
  button_text_color?: string;
  secondary_bg_color?: string;
};

const themeMap: Array<[keyof TelegramTheme, string]> = [
  ['bg_color', '--tg-theme-bg-color'],
  ['text_color', '--tg-theme-text-color'],
  ['hint_color', '--tg-theme-hint-color'],
  ['link_color', '--tg-theme-link-color'],
  ['button_color', '--tg-theme-button-color'],
  ['button_text_color', '--tg-theme-button-text-color'],
  ['secondary_bg_color', '--tg-theme-secondary-bg-color'],
];

export function isDarkBackground(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L < 0.5;
}

export function ThemeBridge() {
  const currentTheme = useSignal(themeParams.state) as TelegramTheme | undefined;

  useEffect(() => {
    const root = document.documentElement;
    for (const [themeKey, cssVar] of themeMap) {
      const value = currentTheme?.[themeKey];
      if (value) root.style.setProperty(cssVar, value);
    }

    const bg = currentTheme?.bg_color;
    if (bg && /^#[0-9a-f]{6}$/i.test(bg)) {
      root.classList.toggle('dark', isDarkBackground(bg));
    }
  }, [currentTheme]);

  return null;
}
