// Runs before first paint so a saved theme never flashes.
try {
  var t = localStorage.getItem('jt.theme')
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t
} catch (e) {}

// Keeps the phone's status bar the same colour as the page when someone picks a theme.
function paintBar() {
  var picked = document.documentElement.dataset.theme
  document.querySelectorAll('meta[name=theme-color]').forEach(function (m) {
    m.content = (picked || (/dark/.test(m.getAttribute('media')) ? 'dark' : 'light')) === 'dark' ? '#191919' : '#ffffff'
  })
}
paintBar()
new MutationObserver(paintBar).observe(document.documentElement, { attributeFilter: ['data-theme'] })

// Browsers from before about 2022 can't run the app at all. Say so instead of showing a blank page.
window.addEventListener('load', function () {
  setTimeout(function () {
    var root = document.getElementById('root')
    if (!root || root.firstChild) return
    var box = document.createElement('div')
    box.setAttribute('role', 'alert')
    box.style.cssText = 'max-width:22em;margin:0 auto;padding:30vh 24px 0;font:17px/1.5 system-ui,sans-serif'
    box.textContent = 'Trackr couldn\u2019t start. Check your connection and reload. If that doesn\u2019t help, update your browser: on Android, open the Play Store and update Chrome.'
    root.appendChild(box)
  }, 3000)
})
