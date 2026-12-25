/* Crate Clash dark UI, canvas side. Load last, after main.js.
   The menus are styled by dark-ui.css; this file recolours what the game paints on its canvases:
   text, cards, 2D backgrounds, arena skies and the crate reel (drawReel, called by drawOpen in main.js). */
'use strict';
const UI = { text: '#eef1f0', soft: '#a9b3b6', dark: '#0d1011', go: '#93d562', out: '#ff8478', font: '"Barlow Condensed","Arial Narrow","Roboto Condensed",system-ui,sans-serif' };

/* halo 1 means "readable over anything": light text on a dark edge */
txt = function (c, s, x, y, z, col, halo, al = 'center') {
  z = Math.round(z * 1.12); c.font = `700 ${z}px ${UI.font}`; c.textAlign = al; c.textBaseline = 'middle';
  if (halo) { c.lineWidth = Math.max(3, z * .16); c.lineJoin = 'round'; c.strokeStyle = halo === 1 ? UI.dark : halo; c.strokeText(s, x, y); }
  c.fillStyle = halo === 1 ? (col === INK ? UI.text : col === CORAL ? UI.out : col) : col === SUN && halo ? UI.text : col; c.fillText(s, x, y);
};
/* used for player names and skins; CORAL marks "you" */
fitTxt = function (c, s, x, y, z, w, col, halo) {
  c.font = `700 ${Math.round(z * 1.12)}px ${UI.font}`; const m = c.measureText(s).width;
  txt(c, s, x, y, m > w ? Math.max(8, z * w / m) : z, halo === 1 && col === CORAL ? UI.go : col, halo);
};
card = function (c, x, y, w, h, f) { c.fillStyle = UI.dark; c.beginPath(); c.roundRect(x - 3, y - 3, w + 6, h + 6, 7); c.fill(); c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, 4); c.fill(); };
/* one player's reel. list: rolled drops, pos: scroll position in items, ch: item height, cy: centre line, hit: index that won or -1 */
function drawReel(px, y0, w, h, cy, ch, list, pos, hit) {
  const x0 = px - w / 2; cx.save(); cx.fillStyle = UI.dark; cx.beginPath(); cx.roundRect(x0 - 3, y0 - 3, w + 6, h + 6, 7); cx.fill(); cx.beginPath(); cx.roundRect(x0, y0, w, h, 4); cx.clip();
  for (let k = Math.floor(pos) - 2; k <= pos + 3; k++) {
    const q = list[k], y = cy + (pos - k) * ch; if (!q || y < y0 - ch || y > y0 + h + ch) continue;
    const won = k === hit, col = RAR[q.k][1], a = y - ch / 2 + 1, b = ch - 2, g = cx.createLinearGradient(0, a, 0, a + b); cx.globalAlpha = hit >= 0 && !won ? .22 : 1;
    cx.fillStyle = won ? '#59646b' : '#434c52'; cx.fillRect(x0, a, w, b);
    g.addColorStop(.25, col + '00'); g.addColorStop(1, col + (won ? 'c0' : '80')); cx.fillStyle = g; cx.fillRect(x0, a, w, b); cx.fillStyle = col; cx.fillRect(x0, a + b - 4, w, 4);
    const iw = w * (won ? .94 : .84); cx.drawImage(icon(q.s), px - iw / 2, y - ch * .07 - iw * .218, iw, iw * .436);
  }
  cx.globalAlpha = 1; const e = Math.min(26, h * .16); for (const [y, s] of [[y0, 1], [y0 + h, -1]]) { const g = cx.createLinearGradient(0, y, 0, y + e * s); g.addColorStop(0, 'rgba(13,16,17,.85)'); g.addColorStop(1, 'rgba(13,16,17,0)'); cx.fillStyle = g; cx.fillRect(x0, s > 0 ? y : y - e, w, e); }
  cx.restore(); cx.fillStyle = UI.text; const m = Math.min(8, w * .09); for (const s of [-1, 1]) { cx.beginPath(); cx.moveTo(px + s * (w / 2 + 3), cy - m); cx.lineTo(px + s * (w / 2 - m), cy); cx.lineTo(px + s * (w / 2 + 3), cy + m); cx.fill(); }
}

/* the arenas bring their own night skies; drop the bright sun rays */
drawPlay = (paint => tm => { paint(tm); Gfx.cam.rays = 0; })(drawPlay);
