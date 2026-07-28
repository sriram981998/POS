import React, { useEffect, useState } from 'react'

export default function ThemeToggle() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('theme')
      if (saved) return saved
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    } catch (e) {
      return 'light'
    }
  })

  useEffect(() => {
    const root = document.documentElement
    const body = document.body
    const isDark = theme === 'dark'
    root.classList.toggle('dark', isDark)
    body.classList.toggle('dark', isDark)
    root.dataset.theme = theme
    body.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch (e) {}
    try {
      // Apply color-scheme for form controls and browser UI
      root.style.colorScheme = isDark ? 'dark' : 'light'
      body.style.colorScheme = isDark ? 'dark' : 'light'
    } catch (e) {}
  }, [theme])

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  // Notify the app (MUI theme provider or other listeners) when theme changes.
  useEffect(() => {
    try {
      window.dispatchEvent(new CustomEvent('app-theme-changed', { detail: theme }))
    } catch (e) {}
  }, [theme])

  return (
    <button
      onClick={toggle}
      className="rounded-md border px-3 py-1 text-sm bg-white dark:bg-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-700"
      title="Toggle theme"
    >
      {theme === 'dark' ? '🌙 Dark' : '☀️ Light'}
    </button>
  )
}
