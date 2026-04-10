import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

vi.stubEnv('VITE_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');

const defaultTheme = {
  bg_color: '#ffffff',
  text_color: '#000000',
  hint_color: '#71717a',
  link_color: '#0088cc',
  button_color: '#0088cc',
  button_text_color: '#ffffff',
  secondary_bg_color: '#f4f4f5',
};

vi.mock('@telegram-apps/sdk-react', () => ({
  retrieveLaunchParams: vi.fn(() => ({
    initDataRaw: 'test-init-data',
    initData: {},
    themeParams: defaultTheme,
  })),
  themeParams: { state: () => defaultTheme },
  viewport: { height: 700, stableHeight: 700 },
  useSignal: vi.fn((signal: unknown) => signal),
  hapticFeedback: {
    impactOccurred: vi.fn(),
    notificationOccurred: vi.fn(),
    selectionChanged: vi.fn(),
  },
  backButton: {
    show: vi.fn(),
    hide: vi.fn(),
    onClick: vi.fn(),
  },
  mainButton: {
    hide: vi.fn(),
  },
  postEvent: vi.fn(),
}));
