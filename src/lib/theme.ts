let turning: ReturnType<typeof setTimeout> | undefined

/** Also set in index.html, before anything is drawn, so that a dark board never starts with a bright flash. */
export function showTheme(dark: boolean) {
  const root = document.documentElement
  if (root.hasAttribute('data-dark') !== dark) {
    // The colors fade for this moment only. A pressed button still changes its color at once.
    root.setAttribute('data-turning', '')
    clearTimeout(turning)
    turning = setTimeout(() => root.removeAttribute('data-turning'), 500)
  }
  root.toggleAttribute('data-dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#171c1f' : '#f2f3f0')
}
