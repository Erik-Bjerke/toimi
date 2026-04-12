export function useTheme() {
  const theme = useState('theme', () => 'toimi-light')

  function toggleTheme() {
    theme.value = theme.value === 'toimi-light' ? 'toimi-dark' : 'toimi-light'
    if (import.meta.client) {
      localStorage.setItem('toimi-theme', theme.value)
      document.documentElement.setAttribute('data-theme', theme.value)
    }
  }

  function initTheme() {
    if (import.meta.client) {
      const saved = localStorage.getItem('toimi-theme')
      if (saved && (saved === 'toimi-light' || saved === 'toimi-dark')) {
        theme.value = saved
      } else {
        // Migrate old values
        const legacy = localStorage.getItem('toimi-theme')
        if (legacy === 'dark') theme.value = 'toimi-dark'
        else theme.value = 'toimi-light'
        localStorage.setItem('toimi-theme', theme.value)
      }
      document.documentElement.setAttribute('data-theme', theme.value)
    }
  }

  return { theme, toggleTheme, initTheme }
}
