'use strict'
// Offer the right file first. The other one stays one tap away.
{
const ua = navigator.userAgent, os = /android/i.test(ua) ? 'android' : /windows/i.test(ua) ? 'windows' : ''
if (os) {
  const pair = document.querySelector('[data-pair]'), mine = pair.querySelector(`[data-os=${os}]`)
  pair.querySelectorAll('.b').forEach(b => b.classList.toggle('main', b === mine))
  pair.prepend(mine)
  document.querySelectorAll('[data-get]').forEach(a => { a.href = mine.href; a.download = '' })
}
// The app pictures turn to face you as they come into view.
const shots = document.querySelector('.shots')
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  let busy = false
  const turn = () => { busy = false; const r = shots.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * .85))); shots.style.setProperty('--open', (p * p * (3 - 2 * p)).toFixed(3)) }
  addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(turn) } }, { passive: true })
  turn()
}
}
