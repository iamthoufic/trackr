// Runs before first paint so a saved theme never flashes.
try {
  var t = localStorage.getItem('jt.theme')
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t
} catch (e) {}

// Keeps the phone's status bar the same colour as the page when someone picks a theme.
function paintBar() {
  var picked = document.documentElement.dataset.theme
  document.querySelectorAll('meta[name=theme-color]').forEach(function (m) {
    m.content = (picked || (m.media.includes('dark') ? 'dark' : 'light')) === 'dark' ? '#191919' : '#ffffff'
  })
}
paintBar()
new MutationObserver(paintBar).observe(document.documentElement, { attributeFilter: ['data-theme'] })
