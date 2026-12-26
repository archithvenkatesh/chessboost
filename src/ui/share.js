/**
 * Sharing: draws a square picture of an achievement or a place on the leaderboard and offers it to other apps.
 * The picture is made in the browser; nothing is uploaded. Phones share the picture itself, the buttons for
 * X, WhatsApp, Facebook and Reddit open those sites with the text and a link.
 */
import { SITE_URL } from '../config.js';
import { html, mount, $ } from './dom.js';
import { icon } from './icons.js';
import { logo, service } from './logo.js';
import { toast } from './toast.js';

const SIZE = 1080;
const picture = svg => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg); });
const sized = (svg, size, extra = '') => String(svg).replace(/<svg[^>]*viewBox/, `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" ${extra} viewBox`);

/** @param {{ kicker: string, title: string, line: string, who?: string, ic?: string, big?: string, art?: string }}  art: a ready drawing (SVG) in place of the medal o */
export async function drawCard(o) {
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  const c = cv.getContext('2d'), wide = '"Archivo Wide", Arial, sans-serif', text = 'Archivo, Arial, sans-serif';
  await Promise.all([document.fonts?.load(`800 90px "Archivo Wide"`), document.fonts?.load(`600 40px Archivo`)]).catch(() => {});
  c.fillStyle = '#181b21'; c.fillRect(0, 0, SIZE, SIZE);
  // A chessboard that fades in from the bottom
  for (let r = 0; r < 4; r++) for (let f = 0; f < 8; f++) { c.fillStyle = (r + f) % 2 ? '#2f63f5' : '#a9c1ff'; c.globalAlpha = .05 + r * .09; c.fillRect(f * 135, 540 + r * 135, 135, 135); }
  c.globalAlpha = 1;
  const m = await picture(sized(logo(), 84)); c.drawImage(m, 72, 68, 84, 84);
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = `800 50px ${wide}`; c.fillText('ChessDart', 180, 112);
  // The medal: gold for achievements, blue for a place
  const x = 540, y = 385, gold = !o.big, g = c.createLinearGradient(x - 150, y - 150, x + 150, y + 150);
  g.addColorStop(0, gold ? '#ffe08a' : '#6f97ff'); g.addColorStop(.5, gold ? '#ffc933' : '#2f63f5'); g.addColorStop(1, gold ? '#e09a12' : '#1a3fae');
  if (!o.art) {
  c.beginPath(); c.arc(x, y + 14, 158, 0, 7); c.fillStyle = gold ? '#a86f05' : '#12307f'; c.fill();
  c.beginPath(); c.arc(x, y, 158, 0, 7); c.fillStyle = g; c.fill();
  c.beginPath(); c.arc(x, y, 130, 0, 7); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 7; c.stroke();
  }
  c.textAlign = 'center';
  if (o.big) { c.fillStyle = '#fff'; c.font = `800 ${o.big.length > 2 ? 92 : 124}px ${wide}`; c.fillText(o.big, x, y + 8); }
  else if (o.art) c.drawImage(await picture(sized(o.art, 330)), x - 165, y - 165, 330, 330);
  else c.drawImage(await picture(sized(icon(o.ic || 'star', 150), 150, 'color="#4a2f00"')), x - 75, y - 75, 150, 150);
  const fit = (t, size, font, max) => { do c.font = `800 ${size}px ${font}`; while (c.measureText(t).width > max && (size -= 4) > 30); };
  const band = c.createLinearGradient(0, 560, 0, 1080); band.addColorStop(0, 'rgba(24,27,33,0)'); band.addColorStop(.25, 'rgba(24,27,33,.88)'); band.addColorStop(1, 'rgba(24,27,33,.6)');
  c.fillStyle = band; c.fillRect(0, 560, SIZE, 520);
  c.fillStyle = '#8fb0ff'; c.font = `700 40px ${text}`; c.fillText(o.kicker, x, 632);
  c.fillStyle = '#fff'; fit(o.title, 92, wide, 940); c.fillText(o.title, x, 722);
  c.fillStyle = '#d5dae4'; fit(o.line, 42, text, 940); c.fillText(o.line, x, 806);
  c.fillStyle = '#ffc933'; c.font = `800 42px ${wide}`; c.fillText(o.who ? `${o.who} · chessdart.com` : 'chessdart.com', x, 980);
  return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png'));
}

/** Opens the share sheet. `text` is what goes along with the link. */
export async function openShare(o) {
  const pw = $('#paywall'), before = document.activeElement, url = SITE_URL, text = o.text, q = encodeURIComponent;
  const to = {
    x: ['X', `https://x.com/intent/post?text=${q(text)}&url=${q(url)}`],
    whatsapp: ['WhatsApp', `https://wa.me/?text=${q(`${text} ${url}`)}`],
    facebook: ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${q(url)}`],
    reddit: ['Reddit', `https://www.reddit.com/submit?url=${q(url)}&title=${q(text)}`],
  };
  mount(pw, html`<div class="sheet shr" role="dialog" aria-modal="true" aria-labelledby="shrt">
    <button class="iconbtn close" data-act="close" aria-label="Close">${icon('x', 18)}</button>
    <div class="shr-pic" id="shrpic"></div>
    <div class="shr-b"><h2 class="h2" id="shrt">${o.heading || 'Share it'}</h2>
      <button class="btn primary lg full" data-act="native" hidden>${icon('upload', 18)} Share picture</button>
      <div class="shr-to">${Object.entries(to).map(([k, [name, href]]) => html`<a class="btn ${k}" href="${href}" target="_blank" rel="noopener">${service(k, 20)} ${name}</a>`)}</div>
      <div class="shr-to"><a class="btn" id="shrsave" download="chessdart.png">${icon('download', 18)} Save picture</a><button class="btn" data-act="copy">${icon('link', 18)} Copy link</button></div>
      <p class="muted small">For Instagram or TikTok, save the picture and post it from the app.</p></div></div>`);
  pw.hidden = false;
  let src = '';
  const close = () => { pw.hidden = true; pw.onclick = null; removeEventListener('keydown', esc); if (src) URL.revokeObjectURL(src); before?.focus?.(); };
  const esc = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', esc);
  $('.close', pw).focus();
  let file = null;
  pw.onclick = async e => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (e.target === pw || a === 'close') return close();
    if (a === 'copy') { try { await navigator.clipboard.writeText(`${text} ${url}`); toast({ ic: 'check', title: 'Copied' }); } catch { toast({ ic: 'x', title: 'Could not copy' }); } }
    if (a === 'native') navigator.share({ files: [file], text: `${text} ${url}` }).catch(() => { /* closed again */ });
  };
  const sheet = $('.sheet', pw);
  try {
    const blob = await drawCard(o);
    if (!sheet.isConnected) return;
    src = URL.createObjectURL(blob); file = new File([blob], 'chessdart.png', { type: 'image/png' });
    mount($('#shrpic', pw), html`<img src="${src}" width="540" height="540" alt="${o.title}">`); $('#shrsave', pw).href = src;
    $('[data-act=native]', pw).hidden = !navigator.canShare?.({ files: [file] });
  } catch { $('#shrsave', pw)?.remove(); $('#shrpic', pw)?.remove(); }
}
