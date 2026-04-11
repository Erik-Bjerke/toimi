export function useTheme() {
  const theme = useState('theme', () => 'light')

  function toggleTheme() {
    theme.value = theme.value === 'light' ? 'dark' : 'light'
    if (import.meta.client) {
      localStorage.setItem('toimi-theme', theme.value)
      document.documentElement.setAttribute('data-theme', theme.value)
    }
  }

  function initTheme() {
    if (import.meta.client) {
      const saved = localStorage.getItem('toimi-theme')
      if (saved && (saved === 'light' || saved === 'dark')) {
        theme.value = saved
      }
      document.documentElement.setAttribute('data-theme', theme.value)
    }
  }

  return { theme, toggleTheme, initTheme }
}
