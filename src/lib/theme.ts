/** Also set in index.html, before anything is drawn, so that a dark board never starts with a bright flash. */
export function showTheme(dark: boolean) {
  document.documentElement.toggleAttribute('data-dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#171c1f' : '#f2f3f0')
}
