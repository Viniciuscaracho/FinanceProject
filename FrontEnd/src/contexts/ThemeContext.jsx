import { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      return savedTheme === 'dark';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const root = document.documentElement;
    
    // A loja pública é sempre clara: a cliente não escolheu o tema do painel.
    if (isDarkMode && !window.location.pathname.startsWith('/loja/')) {
      // Aplicar modo escuro - usar classe 'dark' do Tailwind
      root.classList.add('dark');
      root.classList.remove('light-mode');
      root.setAttribute('data-theme', 'dark');
    } else {
      // Aplicar modo claro
      root.classList.remove('dark');
      root.classList.add('light-mode');
      root.setAttribute('data-theme', 'light');
    }
    
    // Salvar preferência
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
  };

  const value = {
    isDarkMode,
    toggleTheme,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}; 