import { create } from 'zustand';

export type ThemePref = 'dark' | 'light' | 'system';

function apply(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.classList.toggle('light', !dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#07080A' : '#F6F7F4');
}

function read(): ThemePref {
  try {
    return (localStorage.getItem('ff-theme') as ThemePref) || 'dark';
  } catch {
    return 'dark';
  }
}

export const useTheme = create<{ pref: ThemePref; set: (p: ThemePref) => void }>((set) => ({
  pref: read(),
  set: (pref) => {
    try {
      localStorage.setItem('ff-theme', pref);
    } catch {
      /* storage unavailable */
    }
    apply(pref);
    set({ pref });
  },
}));

if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useTheme.getState().pref === 'system') apply('system');
  });
}
