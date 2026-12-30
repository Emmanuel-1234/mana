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
let stop = null, run = 0, ready = null
const save = (href, name) => { const a = document.createElement('a'); a.href = href; a.download = name; a.dataset.plain = ''; document.body.append(a); a.click(); a.remove() }
const close = () => { run++; if (stop) stop.abort(); stop = null; job.on = false; document.documentElement.removeAttribute('data-load'); if (box.open) box.close() }
const TITLES = { share: 'Mana Share', mic: 'Mana Mic', slides: 'Mana Slides' }
async function load(link) {
  const me = ++run, d = link.dataset, size = +d.size, app = d.app, title = TITLES[app], n = +d.parts || 0
  const name = d.name || decodeURIComponent(new URL(link.href).pathname.split('/').pop()), droid = /apk$/i.test(name)
  // GitHub takes files up to 100 MB, so a bigger app is kept in parts and joined here.
  const from = n ? Array.from({ length: n }, (_, i) => `files/${name}.part${i}`) : [link.href]
  let got = 0, ended = false, shown = 0
  stop = new AbortController()
  const { signal } = stop
  if (ready) { URL.revokeObjectURL(ready.href); ready = null }
  Object.assign(job, { el: $('.slot'), on: true, app, got: 0, full: false, seen: 0 })
  box.classList.remove('ready', 'lost')
  $('h2').textContent = 'Getting ' + title
  $('.next').textContent = ''
  $('.slot img').src = `img/${app}.webp`
  $('.amount').textContent = '0 of ' + mb(size)
  $('[data-again]').textContent = 'Save it again'
  document.documentElement.setAttribute('data-load', '')
  if (!box.open) box.showModal()
  const draw = () => {
    if (me !== run) return
    shown = document.documentElement.classList.contains('gl') ? job.seen : got / size
    const p = Math.min(100, Math.floor(shown * 100 + .01))
    $('.pct').textContent = p; $('[role=progressbar]').setAttribute('aria-valuenow', p)
    $('.amount').textContent = mb(shown * size) + ' of ' + mb(size)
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
  const piece = async url => {
    for (let go = 1; ; go++) {
      const before = got, list = []
      try {
        const r = await fetch(url, { signal })
        if (!r.ok || !r.body) throw Error()
        const read = r.body.getReader()
        for (;;) { const { done, value } = await read.read(); if (done) return new Blob(list); if (n) list.push(value); got += value.length; job.got = Math.min(1, got / size) }
      } catch (e) {
        if (signal.aborted || go === 4) throw e
        got = before // the connection dropped: take this part again
        await new Promise(ok => setTimeout(ok, go * 1500))
      }
    }
  }
  try {
    const parts = []
    for (const url of from) parts.push(await piece(url))
    if (me !== run) return
    if (got !== size) throw Error()
    if (n) {
      const file = new Blob(parts, { type: 'application/octet-stream' }), sum = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
      if ([...new Uint8Array(sum)].map(x => x.toString(16).padStart(2, '0')).join('') !== d.sha) throw Error()
      if (me !== run) return
      ready = { href: URL.createObjectURL(file), name }
    } else ready = { href: link.href, name }
    job.got = 1; job.full = ended = true
    save(ready.href, name)
  } catch {
    if (me !== run) return
    if (!n) { close(); save(link.href, name); return } // no luck: let the browser do it alone
    run++; job.got = 0; box.classList.add('ready', 'lost')
    $('h2').textContent = 'The download stopped'
    $('.next').textContent = 'Check your internet, then try again.'
    $('[data-again]').textContent = 'Try again'
    $('[data-close]').textContent = 'Close'
    lost = link
  }
}
let lost = null
$('[data-again]').addEventListener('click', e => { e.preventDefault(); if (box.classList.contains('lost')) load(lost); else save(ready.href, ready.name) })
document.addEventListener('click', e => {
  const a = e.target.closest('a[download]')
  if (!a || a.dataset.plain === '' || a.dataset.again === '' || !box.showModal || !a.dataset.parts && (e.ctrlKey || e.metaKey || e.shiftKey)) return
  e.preventDefault(); load(a)
})
$('[data-close]').addEventListener('click', close)
box.addEventListener('cancel', e => { e.preventDefault(); close() })
for (const n of ['wheel', 'touchmove']) box.addEventListener(n, e => e.preventDefault(), { passive: false })
}
