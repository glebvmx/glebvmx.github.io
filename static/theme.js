(() => {
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  try {
    if (localStorage.theme) root.dataset.theme = localStorage.theme
  } catch {}
  document.addEventListener('DOMContentLoaded', () => {
    const control = document.querySelector('#theme')
    control.hidden = false
    control.onclick = () => {
      const dark = root.dataset.theme ? root.dataset.theme === 'dark' : system.matches
      root.dataset.theme = dark ? 'light' : 'dark'
      try { localStorage.theme = root.dataset.theme } catch {}
    }
  })
})()
