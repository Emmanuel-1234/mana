'use strict'
// Offer the right file first. The other one stays one tap away.
{
const ua = navigator.userAgent, os = /android/i.test(ua) ? 'android' : /windows/i.test(ua) ? 'windows' : ''
if (os) {
  const pair = document.querySelector('[data-pair]'), mine = pair.querySelector(`[data-os=${os}]`)
  pair.querySelectorAll('.b').forEach(b => b.classList.toggle('main', b === mine))
  pair.prepend(mine)
  document.querySelectorAll('[data-get]').forEach(a => { a.href = mine.href; a.download = ''; a.dataset.size = mine.dataset.size; a.dataset.app = 'share' })
}
// The app pictures turn to face you as they come into view.
const shots = document.querySelector('.shots')
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  let busy = false
  const turn = () => { busy = false; const r = shots.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * .85))); shots.style.setProperty('--open', (p * p * (3 - 2 * p)).toFixed(3)) }
  addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(turn) } }, { passive: true })
  turn()
}

// Downloading: the page reads the file itself, so the percent is real. Then the
// browser saves it from its own store under the right name.
const box = document.getElementById('load'), $ = q => box.querySelector(q), job = window.manaJob
const mb = n => (n / 1e6).toFixed(1) + ' MB'
let stop = null, run = 0
const save = link => { const a = document.createElement('a'); a.href = link.href; a.download = ''; a.dataset.plain = ''; document.body.append(a); a.click(); a.remove() }
const close = () => { run++; if (stop) stop.abort(); stop = null; job.on = false; document.documentElement.removeAttribute('data-load'); if (box.open) box.close() }
async function load(link) {
  const me = ++run, name = decodeURIComponent(new URL(link.href).pathname.split('/').pop()), droid = /apk$/i.test(name), size = +link.dataset.size || 0, app = link.dataset.app, title = app === 'mic' ? 'Mana Mic' : 'Mana Share'
  let got = 0, all = size, ended = false, shown = 0
  stop = new AbortController()
  Object.assign(job, { el: $('.slot'), on: true, app, got: 0, full: false, seen: 0 })
  box.classList.remove('ready')
  $('h2').textContent = 'Getting ' + title
  $('.slot img').src = `img/${app}.webp`
  $('.amount').textContent = '0 of ' + mb(all)
  $('[data-again]').href = link.href
  document.documentElement.setAttribute('data-load', '')
  box.showModal()
  const draw = () => {
    if (me !== run) return
    shown = document.documentElement.classList.contains('gl') ? job.seen : got / all
    const n = Math.min(100, Math.floor(shown * 100 + .01))
    $('.pct').textContent = n; $('[role=progressbar]').setAttribute('aria-valuenow', n)
    $('.amount').textContent = mb(shown * all) + ' of ' + mb(all)
    if (ended && shown >= .999) {
      box.classList.add('ready')
      $('h2').textContent = title + ' is here'
      $('.next').textContent = droid ? 'Open the file from your notifications, then press Install.' : `Open ${name} from your downloads.`
      $('[data-close]').textContent = 'Done'
      return
    }
    requestAnimationFrame(draw)
  }
  $('[data-close]').textContent = 'Cancel'
  requestAnimationFrame(draw)
  try {
    const r = await fetch(link.href, { signal: stop.signal })
    if (!r.ok || !r.body) throw Error()
    const read = r.body.getReader()
    for (;;) { const { done, value } = await read.read(); if (done) break; got += value.length; all = Math.max(all, got); job.got = Math.min(1, got / all) }
    if (me !== run) return
    if (got < size) throw Error()
    job.got = 1; job.full = ended = true
    save(link)
  } catch { if (me === run) { close(); save(link) } } // no luck: let the browser do it alone
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[download]')
  if (!a || a.dataset.plain === '' || a.dataset.again === '' || e.ctrlKey || e.metaKey || e.shiftKey || !box.showModal) return
  e.preventDefault(); load(a)
})
$('[data-close]').addEventListener('click', close)
box.addEventListener('cancel', e => { e.preventDefault(); close() })
for (const n of ['wheel', 'touchmove']) box.addEventListener(n, e => e.preventDefault(), { passive: false })
}
