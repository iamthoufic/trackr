// Installs the app on a running emulator and uses it like a person would. Run by .github/workflows/android.yml.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const APP = 'io.github.iamthoufic.trackr'
const SITE = 'https://trackr-board.vercel.app'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const adb = (...args) => execFileSync('adb', args, { maxBuffer: 5e7 })
const sh = (cmd) => adb('shell', cmd).toString().trim()
const back = () => sh('input keyevent 4')
mkdirSync('shots', { recursive: true })
/** Slow emulators complain that their own home screen isn't responding. Tap Wait, as a person would. */
function calm() {
  const at = screen().match(/aerr_wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
  if (at) sh(`input tap ${(+at[1] + +at[3]) / 2 | 0} ${(+at[2] + +at[4]) / 2 | 0}`)
}
const shot = async (name) => { await wait(3000); calm(); writeFileSync(`shots/${name}.png`, adb('exec-out', 'screencap', '-p')) } // the emulator paints slowly
const screen = () => { try { return sh('uiautomator dump /sdcard/ui.xml >/dev/null && cat /sdcard/ui.xml') } catch { return '' } }

let failed = 0
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : extra) }
async function until(fn, ms = 20000) {
  for (const end = Date.now() + ms; Date.now() < end; await wait(400)) { const v = await Promise.resolve().then(fn).catch(() => null); if (v) return v }
  return null
}

let browser, puppeteer, why = ''
async function open() {
  sh(`am start -W -n ${APP}/com.google.androidbrowserhelper.trusted.LauncherActivity`)
  const page = await until(async () => {
    adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote')
    browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null }).catch((e) => { why = e.message; throw e })
    const p = (await browser.pages()).find((x) => x.url().startsWith(SITE))
    if (!p) await browser.disconnect()
    return p
  }, 60000)
  if (!page) throw new Error('Trackr did not open in the browser. ' + why)
  return page
}
async function stop() {
  await Promise.resolve(browser?.disconnect()).catch(() => {})
  sh('am force-stop com.android.chrome')
  sh(`am force-stop ${APP}`)
}
const click = (page, text) => page.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(t))
  if (!b) throw Error('No button: ' + t)
  b.click()
}, text)
const has = (page, selector) => page.evaluate((s) => Boolean(document.querySelector(s)), selector)

try {
  if (!await until(() => { adb('wait-for-device'); return /restarting|already/.test(adb('root').toString()) }, 60000)) throw new Error('The emulator would not respond')
  await wait(3000)
  adb('wait-for-device')
  const chrome = parseInt(sh('dumpsys package com.android.chrome | grep -m1 versionName').split('=')[1])
  console.log('Android', sh('getprop ro.build.version.release'), '(API', sh('getprop ro.build.version.sdk') + ')', '| Chrome', chrome)
  // Each Chrome needs a test driver from its own time.
  puppeteer = (await import(chrome < 90 ? 'pptr3' : chrome < 120 ? 'pptr19' : 'puppeteer-core')).default
  // GitHub's machines have no graphics card, so draw fewer pixels and let the phone finish starting up.
  sh('wm size 540x1200; wm density 210; svc nfc disable')
  await until(() => parseFloat(sh('cat /proc/loadavg')) < 4, 90000)
  console.log('load', sh('cat /proc/loadavg'))
  calm()
  // Skip the browser's own welcome pages, which a real phone has already been through.
  sh(`echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome`)
  adb('install', '-r', process.argv[2])
  check('installs', sh(`pm list packages ${APP}`).includes(APP))
  const info = sh(`dumpsys package ${APP}`)
  check('is a release build, not a debug one', !/flags=\[[^\]]*DEBUGGABLE/.test(info))
  const asks = [...(info.match(/requested permissions:\n((?: {6}\S+.*\n)+)/)?.[1] ?? '').matchAll(/(\S*permission\S*?)(?::|\s)/g)].map((m) => m[1])
  check('asks only for internet access', asks.length > 0 && asks.every((p) => p === 'android.permission.INTERNET' || p.startsWith(APP)), asks.join() || 'could not read permissions')
  const api = Number(sh('getprop ro.build.version.sdk'))
  if (process.env.SIGNED && api >= 31) { // older versions can't report this
    sh(`pm verify-app-links --re-verify ${APP}`)
    check('Android trusts it with the site address', await until(() => /trackr-board\.vercel\.app: verified/.test(sh(`pm get-app-links ${APP}`)), 60000), sh(`pm get-app-links ${APP}`))
  }

  let page = await open()
  if (chrome < 90) {
    await wait(8000)
    await shot('1-old-browser')
    check('an outdated browser is told to update', await page.evaluate(() => document.body.innerText.includes('update Chrome')))
    check('no crash', !sh('logcat -d -b crash').includes(APP))
    throw Object.assign(new Error(), { done: true })
  }
  await until(() => has(page, '#email, .theme-toggle'), 40000)
  await wait(3000)
  await shot('1-sign-in')
  check('opens on the sign-in screen', await has(page, '#email'))
  const ui = screen()
  if (process.env.SIGNED) check('fills the screen, with no address bar', ui && !/url_bar|trackr-board\.vercel\.app"/.test(ui), ui.slice(0, 300))
  check('works offline later (saved copy ready)', await until(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated')))

  // Google sign-in: goes as far as Google's own page. Finishing needs a real person's account.
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Google')).getBoundingClientRect()
    window.__at = [b.x + b.width / 2, b.y + b.height / 2]
  })
  const [x, y] = await page.evaluate(() => window.__at)
  await page.touchscreen.tap(x, y)
  const google = await until(async () => (await browser.pages()).find((p) => p.url().startsWith('https://accounts.google.com')), 30000)
  await wait(3000)
  await shot('2-google')
  check('Google sign-in page opens', google, (await browser.pages()).map((p) => p.url().split('?')[0]).join())
  if (google) {
    const text = await google.evaluate(() => document.body.innerText).catch(() => '')
    check('Google does not block the app', !/couldn.t sign you in|disallowed|not be secure/i.test(text), text.slice(0, 200))
    back()
    check('back returns to Trackr', await until(async () => (await has(page, '#email')) && !(await browser.pages()).some((p) => p.url().startsWith('https://accounts.google.com'))))
  }

  await click(page, 'Use it without')
  await until(() => has(page, '.theme-toggle'))
  await wait(800)
  await shot('3-board')
  await page.evaluate(() => document.querySelector('.tools .primary').click())
  await until(() => has(page, '#f-role'))
  await page.type('#f-role', 'Android Intern')
  await page.type('#f-company', 'Zoho')
  check('company logo loads', await until(() => page.evaluate(() => document.querySelector('.logo-row img')?.naturalWidth >= 24)))
  await page.evaluate(() => document.querySelector('#f-source').click())
  check('source list opens', await until(() => has(page, '.options li')))
  await shot('4-form')
  await page.evaluate(() => document.activeElement.blur())
  await until(() => !/mInputShown=true/.test(sh('dumpsys input_method')), 15000) // otherwise the press would only hide the keyboard
  await wait(1500)
  calm()
  back()
  check('back closes the form', await until(async () => !(await has(page, '.detail'))))
  await wait(800)
  check('back does not leave the app', /TrustedWebActivity|CustomTab|LauncherActivity/i.test(sh('dumpsys activity activities | grep -m1 -i resumedActivity')) && await has(page, '.card'), sh('dumpsys activity activities | grep -m1 -i resumedActivity'))
  await page.evaluate(() => document.querySelector('.theme-toggle').click())
  await wait(1000)
  await shot('5-theme')
  check('fits the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

  // Leave by the home button, then have the phone close everything, as happens when memory runs low.
  sh('input keyevent 3')
  await wait(5000)
  await stop()
  sh('svc wifi disable; svc data disable; cmd connectivity airplane-mode enable')
  await wait(3000)
  page = await open()
  const kept = await until(() => page.evaluate(() => document.body.innerText.includes('Android Intern')), 25000)
  await wait(1000)
  await shot('6-offline')
  check('reopens with no connection, application still there', kept, await page.evaluate(() => document.body.innerText.slice(0, 200)).catch(() => ''))
  check('really is offline', await page.evaluate(() => fetch('/robots.txt?x=' + Date.now(), { cache: 'no-store' }).then(() => false, () => true)))

  sh('cmd connectivity airplane-mode disable; svc wifi enable; svc data enable')
  back(); await wait(1500)
  check('back on the board leaves the app', !sh('dumpsys activity activities | grep -m1 -i resumedActivity').includes('CustomTab') || !/Trackr/.test(screen()))
  check('no crash', !sh(`logcat -d -b crash`).includes(APP), sh('logcat -d -b crash | tail -20'))
} catch (e) {
  if (e.done) { console.log(failed ? `${failed} failed` : 'All passed'); process.exit(failed ? 1 : 0) }
  failed++
  console.log('STOPPED', e.message)
  try { await shot('stopped'); console.log(sh('dumpsys activity activities | grep -i resumedActivity')) } catch {}
  try {
    console.log('--- crashes\n' + sh('logcat -d -b crash | tail -60'))
    console.log('--- why screens closed\n' + sh(`logcat -d -b events | grep -E "wm_finish_activity|wm_destroy_activity|am_anr|am_kill|am_proc_died" | grep -E "chrome|${APP}" | tail -25`))
    console.log('--- events\n' + sh(`logcat -d | grep -iE "${APP}|ActivityTaskManager: (START|Displayed|Force)|am_crash|ANR in|am_anr|am_kill|Force finishing|finishing activity|TWA|CustomTab|has died|Killing|chrome.*(fatal|exception)" | grep -vE 'sandboxed_process|nfc|WifiLast|AiAi|adbd|OomAdj' | tail -60`))
  } catch (x) { console.log('no log:', x.message) }
} finally {
  await Promise.resolve(browser?.disconnect()).catch(() => {})
}
console.log(failed ? `${failed} failed` : 'All passed')
process.exit(failed ? 1 : 0)
