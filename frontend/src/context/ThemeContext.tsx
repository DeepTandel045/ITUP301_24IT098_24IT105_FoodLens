import React, { useEffect, useState } from 'react';
import { ThemeContext, type ThemeMode } from './themeContextObject';

const STORAGE_KEY = 'foodlens_theme';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Safe fallback
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    const isDarkMode = theme === 'dark';
    root.classList.toggle('dark', isDarkMode);
    root.style.colorScheme = isDarkMode ? 'dark' : 'light';

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDarkMode ? '#0B1120' : '#ffffff');
    }

    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Safe ignore
    }
  }, [theme]);

  const toggleTheme = () => setThemeState(prev => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', toggleTheme, setTheme: setThemeState }}>
      {children}
    </ThemeContext.Provider>
  );
};
