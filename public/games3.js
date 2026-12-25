/* Nine writing, drawing, voting and guessing minigames. Load after games.js.
   Each player's answers live in a.D, which travels in the spare last slot of the actor message (see wire).
   Scores are worked out again and again from everybody's answers, so a late message still counts. */
'use strict';
{
  /* ---------- sharing answers ---------- */
  const ints = (v, m = 6) => Array.isArray(v) ? v.slice(0, m).map(x => clamp(Number.isFinite(+x) ? Math.round(+x) : -1, -1, 1000)) : [];
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', MAXPT = 300, MAXW = 44;
  const tidy = s => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAXW);
  function clean(q) { const o = {}; if (typeof q.w === 'string') o.w = tidy(q.w); if (typeof q.d === 'string' && /^[\w.-]*$/.test(q.d)) o.d = q.d.slice(0, MAXPT * 3 + 60); if (q.k) o.k = 1; if (Number.isInteger(q.v)) o.v = clamp(q.v, -1, 20); for (const f of ['p', 's']) if (q[f]) o[f] = ints(q[f]); return o; }
  function wire(a) {
    let raw = null; a.D = { p: [], s: [] }; a.pn = 0; a.cur = 0;
    Object.defineProperty(a, 'raw', { configurable: true, get: () => raw, set(q) { raw = q; if (q && q[10] && typeof q[10] === 'object' && !Array.isArray(q[10])) Object.assign(a.D, clean(q[10])); } });
    /* long answers go out about once a second, and at once when they are new */
    Object.defineProperty(a, 'cl', { configurable: true, get() { const o = { ...a.D }; if (!o.k) delete o.d; a.pn++; if ((o.w || o.d) && a.sent && (a.pn + a.i) % 10) { delete o.w; delete o.d; } else if (o.w || o.d) a.sent = 1; return o; } });
  }
  const put = (a, f, i, v) => { while (a.D[f].length < i) a.D[f].push(-1); a.D[f][i] = v; };
  const got = (a, i) => a.D.p[i] >= 0;

  /* ---------- phases ---------- */
  const plan = (S, list) => { let t = 0; S.P = list.map(([k, d, i = 0]) => { const q = { k, i, a: t, b: t += d, id: k + i }; return q; }); S.def.dur = t; };
  const phase = (S, t) => S.P.find(q => t < q.b) || S.P[S.P.length - 1];
  /* once everyone has answered, the host moves the clock on instead of making them wait */
  function hurry(S, q, t, ready) {
    if (!G.host || S.hq === q.id || S.tick % 24 || t < q.a + 1 || q.b - t < 1.6 || !S.A.every(ready)) return;
    S.hq = q.id; G.g.t0 -= (q.b - t - .8) * 1000; pub(true);
  }
  /* bots answer after a believable pause */
  function due(a, q, t, lo, hi) { if (a.pk !== q.id) { a.pk = q.id; a.at = Math.min(t + lo + a.r() * (hi - lo), Math.max(t, q.b - .8)); } return t >= a.at; }
  const human = a => a.me && !a.bot;
  const fast = (q, t) => Math.round(50 * clamp(1 - (t - q.a) / (q.b - q.a), 0, 1));

  /* ---------- choosing with a tap, or arrows and Space ---------- */
  function choose(a, inp, S, q) {
    const h = S.hk === q.id && S.hit || []; if (!h.length) return -1; if (inp.step) a.cur = clamp(a.cur + inp.step[0] + inp.step[1] * S.cols, 0, h.length - 1); a.cur = Math.min(a.cur, h.length - 1);
    if (inp.tap) { const b = h.find(b => inp.tap[0] >= b.x && inp.tap[0] <= b.x + b.w && inp.tap[1] >= b.y && inp.tap[1] <= b.y + b.h); if (!b || b.off) return -1; a.cur = h.indexOf(b); return b.id; }
    return inp.p && !h[a.cur].off ? h[a.cur].id : -1;
  }

  /* ---------- drawing helpers ---------- */
  const DARK = '#171d23', SLATE = '#2c363f', SOFT = '#a9b3b6', LIGHT = '#eef1f0', GO = '#93d562';
  const fontAt = (c, z) => { c.font = `700 ${Math.round(z * 1.12)}px ${UI.font}`; };
  function lines(c, s, z, w) { fontAt(c, z); const out = []; let l = ''; for (let k of String(s).split(' ')) { while (c.measureText(k).width > w && k.length > 1) { let n = k.length; while (n > 1 && c.measureText(k.slice(0, n)).width > w) n--; if (l) { out.push(l); l = ''; } out.push(k.slice(0, n)); k = k.slice(n); } const m = l ? l + ' ' + k : k; if (l && c.measureText(m).width > w) { out.push(l); l = k; } else l = m; } if (l) out.push(l); return out; }
  /* the largest size at which the words fit their box */
  function para(c, s, x, y, w, h, z, col) { let L; for (; z > 9; z--) { L = lines(c, s, z, w); if (L.length * z * 1.2 <= h) break; } L = L || [s]; L.forEach((l, i) => txt(c, l, x, y + (i - (L.length - 1) / 2) * z * 1.2, z, col)); return L.length * z * 1.2; }
  const bx = (c, x, y, w, h, f, r = 8) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const rim = (c, x, y, w, h, col, r = 8) => { c.lineWidth = 3; c.strokeStyle = col; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, r); c.stroke(); };
  function room(S, W, H) { const w = Math.min(W - 24, 780), y = S.top + 4; return { x: (W - w) / 2, y, w, h: H - y - (S.me ? 14 : 34) }; }
  function head(c, B, s, sub, frac, max = 78) { const h = Math.min(max, B.h * .24); bx(c, B.x, B.y, B.w, h, DARK); const sh = sub ? 21 : 0; if (sub) txt(c, sub, B.x + B.w / 2, B.y + 13, 13, SOFT); para(c, s, B.x + B.w / 2, B.y + sh + (h - sh - 4) / 2, B.w - 24, h - sh - 8, 27, LIGHT); if (frac !== undefined) { c.fillStyle = SUN; c.fillRect(B.x + 6, B.y + h - 4, (B.w - 12) * clamp(frac, 0, 1), 3); } return { x: B.x, y: B.y + h + 10, w: B.w, h: B.h - h - 10 }; }
  /* a row of everyone's faces; the ones who have answered light up */
  function crew(c, S, B, y, ready) { const n = S.A.length, s = Math.min(26, B.w / n / 1.5), g = Math.min(s * 1.9, B.w / n); S.A.forEach((a, i) => { const x = B.x + B.w / 2 + (i - (n - 1) / 2) * g, on = ready(a); c.globalAlpha = on ? 1 : .28; face2(c, x, y, s, a, 0); c.globalAlpha = 1; if (on) disc(c, x + s * .5, y + s * .42, s * .2, GO); }); }
  /* the same along the bottom, left out on a phone held sideways, where the answers need the room */
  function foot(c, S, R, ready) { if (R.h < 210) return; crew(c, S, R, R.y + R.h - 12, ready); R.h -= 38; }
  const left = (q, t) => (q.b - t) / (q.b - q.a);
  /* items: id, t, sub, off, mark, fill, faces */
  function tiles(c, S, q, B, items, me, most = 96) {
    const n = items.length, cols = n > 6 && B.w > 560 && B.h < 210 ? 4 : n > 6 && B.w > 620 ? 3 : n > 4 || B.w > 520 && n > 1 ? 2 : 1, rows = Math.ceil(n / cols), g = 8, w = (B.w - g * (cols - 1)) / cols, h = Math.max(20, Math.min(most, (B.h - g * (rows - 1)) / rows)); S.cols = cols; S.hk = q.id;
    S.hit = items.map((o, i) => {
      const x = B.x + i % cols * (w + g), y = B.y + (i / cols | 0) * (h + g), picked = o.mark === 1, f = o.faces || [], fh = f.length ? Math.min(24, h * .34) : 0, sh = o.sub ? Math.min(15, h * .28) : 0; c.globalAlpha = o.off && !o.mark ? .55 : 1; bx(c, x, y, w, h, o.fill || SLATE); if (o.fr) bx(c, x, y, Math.max(12, w * o.fr), h, 'rgba(147,213,98,.28)'); if (o.edge) rim(c, x, y, w, h, o.edge); if (picked) rim(c, x, y, w, h, SUN); else if (me && KeyNav && i === me.cur && !o.off) rim(c, x, y, w, h, LIGHT);
      const iw = o.who ? Math.min(h * .7, 38) : 0; if (o.who) face2(c, x + iw * .8, y + (h - fh) / 2, iw * .8, o.who, 0); para(c, o.t, x + (w + iw * 1.2) / 2, y + (h - fh - sh) / 2, w - 18 - iw * 1.4, h - fh - sh - 6, 22, LIGHT); if (sh) { fontAt(c, sh * .85); fitTxt(c, o.sub, x + w / 2, y + h - fh - sh * .7, sh * .85, w - 12, o.edge || SOFT); }
      f.forEach((a, k) => face2(c, x + w / 2 + (k - (f.length - 1) / 2) * Math.min(fh * 1.3, (w - 16) / f.length), y + h - fh * .62, fh * .8, a, 0)); c.globalAlpha = 1; return { id: o.id, off: o.off, x, y, w, h };
    }); return rows * (h + g);
  }
  const pop = (a, good) => { if (a.me) good ? Snd.coin(1) : Snd.tick(); };
  /* plays a sound once when an answer is revealed */
  const chime = (S, q, good) => { if (S.rang !== q.id && S.me) { S.rang = q.id; good ? Snd.coin(3) : Snd.lose(); } };
  const base = { kind: '2D', act: 'Pick', jb: 1, fmt: s => s + ' pts' };

  /* ---------- Last word: write an answer, then vote ---------- */
  const PROMPTS = [
    ['The worst thing to find in a crate', 'A smaller crate', 'My old homework', 'Forty bees', 'A bill for the crate', 'The previous owner', 'Wet socks', 'A note that says "nice try"', 'My ex\'s mixtape', 'Half a sandwich'],
    ['A terrible name for a knife skin', 'Slightly Damp', 'Butter Only', 'Grandma\'s Favourite', 'Beige Regret', 'Spoon', 'Rust, But On Purpose', 'Safety First', 'Mild Cheddar', 'Free Trial'],
    ['What the bots say when we log off', 'Finally, snacks', 'Act normal', 'They still think we are bad', 'Same time tomorrow?', 'Who let that one win?', 'Take the crown off', 'My legs hurt', 'Nobody jumped the bar', 'Shh, one is still here'],
    ['The real reason you lost the last round', 'The floor was rude', 'My chair is haunted', 'I blinked for a minute', 'Sun in my eyes, indoors', 'I was being generous', 'My cat has admin', 'Gravity, mostly', 'I was winning too hard', 'The button was shy'],
    ['A rule that would ruin this game', 'Loser does the dishes', 'Ask politely before jumping', 'Every crate has tax', 'Only whispering allowed', 'Wins expire on Mondays', 'You must hold a potato', 'No thumbs', 'Skins are itchy', 'Helmets for everyone, twice'],
    ['The world\'s least scary villain', 'The Mild Inconvenience', 'Captain Nap', 'Doctor Lukewarm', 'The Polite Burglar', 'Baron Von Tickle', 'The Damp Towel', 'Sir Forgets-a-lot', 'Count Backwards', 'The Late Bus'],
    ['Something you should never say to a pilot', 'Is this your first one?', 'Can I have a go?', 'What does this do?', 'You look tired', 'I dreamt about this', 'Left. No, other left', 'I found this bolt', 'Race you there', 'Do a flip'],
    ['A bad slogan for a restaurant', 'Mostly food', 'You asked for this', 'Now with plates', 'Chew quickly', 'We washed one hand', 'It was like that already', 'Come back, please', 'Technically open', 'The smell is included'],
    ['What a skin worth one cent looks like', 'Grey, but disappointed', 'A drawing of a better skin', 'Someone sneezed on it', 'Mostly tape', 'It has a barcode', 'Plain toast', 'The box it came in', 'Loading...', 'Brown on brown'],
    ['The strangest thing to bring to a sword fight', 'A second opinion', 'Soup', 'My landlord', 'A signed excuse', 'One long baguette', 'Bubble wrap', 'A folding chair', 'Good manners', 'The receipt'],
    ['A new holiday everyone would hate', 'Second Monday', 'National Wet Sleeve Day', 'Give Back Your Gifts Day', 'Loud Neighbour Week', 'Festival of Emails', 'Reply All Day', 'Stub Your Toe Eve', 'Tax Christmas', 'Quiet Birthday'],
    ['The last message before the wifi died', 'Watch this', 'I have the best skin in the', 'Do not touch that cable', 'Is it just me or', 'Trust me, I fixed it', 'The secret to winning is', 'Mum is vacuuming', 'One more round', 'I can explain']
  ];
  const HOUSE = 11, TRUTH = 20;
  const said = (S, id) => S.truth ? wrote(S, id).toLowerCase() : wrote(S, id), wrote = (S, id) => { if (id === TRUTH) return S.truth || ''; if (id >= HOUSE) return S.house[id - HOUSE]; const a = S.A[id]; return a ? a.D.w || (a.bot && a.D.w === undefined ? S.can[id % S.can.length] : '') : ''; };
  const ballot = S => S.ids.filter(id => said(S, id));
  let box = null;
  function writer() {
    if (box) return box; box = document.createElement('form'); box.hidden = true; box.innerHTML = `<input maxlength="${MAXW}" autocomplete="off" enterkeyhint="done" aria-label="Your answer" placeholder="Type something funny"><button>Send</button>`;
    box.style.cssText = 'position:fixed;z-index:6;display:none;gap:8px;margin:0'; box.firstChild.style.cssText = 'flex:1;min-width:0;height:48px;font-size:18px;padding:0 14px;box-sizing:border-box'; box.lastChild.style.cssText = 'height:48px;padding:0 20px;font-size:18px'; document.body.append(box);
    box.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); const S = G.S, a = S && S.me, w = tidy(box.firstChild.value); if (!a || !w || a.D.k) return; if (S.def.bad && S.def.bad(S, w)) { toast('That is the real answer! Make something up'); box.firstChild.select(); return; } a.D.w = w; a.D.k = 1; a.sent = 0; Snd.coin(1); show(false); });
    /* leave no box behind when the round ends or the player quits */
    setInterval(() => { const S = G.S; if (!box.hidden && !(G.g && G.g.ph === 'play' && S && S.def.writes && S.me && S.key === box.key)) show(false); }, 150); return box;
  }
  function show(on, S, B) {
    if (!box && !on) return; const f = writer(); if (!on) { if (!f.hidden) { f.hidden = true; f.style.display = 'none'; f.firstChild.blur(); } return; }
    Object.assign(f.style, { left: B.x + 'px', top: B.y + 'px', width: B.w + 'px' }); if (f.hidden) { f.hidden = false; f.style.display = 'flex'; if (f.key !== S.key) { f.key = S.key; f.firstChild.value = ''; } if (!touch) f.firstChild.focus(); }
  }
  /* shared by the three writing games. set(S, r) fills S.q (the prompt), S.can (answers for bots) and perhaps S.truth */
  const writing = o => GAMES.push({
    ...base, writes: 1, dur: 48, keys: 'Type your answer, then tap or use arrows and Space to vote',
    start(S) { const r = rng(S.seed), n = S.A.length; this.set(S, r); S.house = S.can.slice(n, n + Math.max(0, 4 - n - (S.truth ? 1 : 0))); S.ids = shuffle([...S.A.map((_, i) => i), ...S.house.map((_, i) => HOUSE + i), ...S.truth ? [TRUTH] : []], r); plan(S, [['write', 26], ['vote', 15], ['show', 7]]); },
    spawn: wire,
    step(a, inp, dt, t, S) {
      const q = phase(S, t), D = a.D;
      if (q.k === 'write') { if (inp.bot) D.k = 1; hurry(S, q, t, b => b.D.k); return; }
      if (!D.k) { D.k = 1; a.sent = 0; if (human(a)) { const w = box && box.key === S.key ? tidy(box.firstChild.value) : ''; D.w = this.bad && this.bad(S, w) ? '' : w; show(false); } }
      if (q.k === 'vote') { if (!(D.v >= 0)) { const v = human(a) ? choose(a, inp, S, q) : inp.bot === undefined ? -1 : inp.bot; if (v >= 0 && v !== a.i && said(S, v)) { D.v = v; pop(a, 1); } } hurry(S, q, t, b => b.D.v >= 0 || !ballot(S).some(id => id !== b.i)); }
      else if (S.tick % 12 < 2) a.score = this.tally(S, a);
    },
    /* small games mix in answers nobody here wrote; spotting a real one earns 50 */
    fans: (S, a) => said(S, a.i) ? S.A.filter(b => b !== a && b.D.v === a.i).length : 0,
    tally(S, a) { return this.fans(S, a) * 100 + (a.D.v >= 0 && a.D.v < HOUSE ? 50 : 0); },
    ai(a, t, S) { const q = phase(S, t); if (q.k === 'show' || !due(a, q, t, 3, q.k === 'vote' ? 8 : 12)) return {}; if (q.k === 'write') return { bot: 1 }; if (a.D.v >= 0) return {}; const L = ballot(S).filter(id => id !== a.i); return L.length ? { bot: S.truth && a.r() < .15 + a.sk * .4 ? TRUTH : L[a.r() * L.length | 0] } : {}; },
    /* the pictured skin, when a game has one */
    art(c, S, x, y, w, h) { if (!S.gun) return; bx(c, x, y, w, h, DARK); const f = gunFit(S.gun[0]), z = Math.min(w, h * 1.7); c.save(); c.translate(x + w / 2, y + h / 2); c.scale(z * f.k, z * f.k); c.translate(-f.x, -f.y); drawGun2D(c, S.gun[0], S.gun[1], S.gun[2], S.gun[3], 200, 115); c.restore(); },
    ask: 'Finish this. Funniest answer wins', pick: 'Pick the best answer', ends: 'The votes are in', foot: 'Votes are secret until the end',
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, ...this.bg); const q = phase(S, t), me = S.me, B = room(S, W, H); let R;
      if (q.k === 'write') {
        R = head(c, B, S.q, this.ask, left(q, t), 110); if (me && !me.D.k && t > 0) show(true, S, R); else show(false);
        if (!me || me.D.k) { bx(c, R.x, R.y, R.w, 48, SLATE); para(c, me ? me.D.w ? 'You wrote: ' + me.D.w : 'No answer' : 'Everyone is writing', R.x + R.w / 2, R.y + 24, R.w - 20, 44, 19, LIGHT); }
        const gh = S.gun ? Math.min(230, R.h - (R.h < 210 ? 58 : 130)) : 0; if (gh > 40) this.art(c, S, R.x, R.y + 58, R.w, gh); if (gh && R.h < 210) return; const y = R.y + 92 + Math.max(0, gh - 4); crew(c, S, R, y, a => a.D.k); if (y + 38 < H) txt(c, this.foot, W / 2, y + 36, 14, SOFT); return;
      }
      show(false); const vote = q.k === 'vote'; R = head(c, B, S.q, vote ? me && me.D.v >= 0 ? 'Vote sent' : S.house.length && !S.truth ? 'Pick the best. A real player\'s answer earns you 50' : this.pick : this.ends, vote ? left(q, t) : undefined);
      if (S.gun && R.h < 210) { const gw = R.w * .26; this.art(c, S, R.x, R.y, gw, R.h); R.x += gw + 8; R.w -= gw + 8; } else if (S.gun) { const gh = Math.min(130, R.h * .24); this.art(c, S, R.x, R.y, R.w, gh); R.y += gh + 8; R.h -= gh + 8; }
      const list = ballot(S); if (!list.length) return txt(c, vote ? 'Reading the answers...' : 'Nobody wrote anything', W / 2, R.y + R.h / 2, 26, LIGHT);
      if (vote) { foot(c, S, R, a => a.D.v >= 0); tiles(c, S, q, R, list.map(id => ({ id, t: said(S, id), sub: me && id === me.i ? 'Yours' : '', off: !me || id === me.i || me.D.v >= 0, mark: me && me.D.v === id ? 1 : 0 })), me); return; }
      const by = id => S.A.filter(b => b.i !== id && b.D.v === id), o = list.map((id, i) => ({ id, i, f: by(id) })).sort((a, b) => (b.id === TRUTH) - (a.id === TRUTH) || b.f.length - a.f.length || a.i - b.i), top = Math.max(...o.map(k => k.f.length));
      tiles(c, S, q, R, o.map(({ id, f }) => ({ id, t: said(S, id), sub: id === TRUTH ? 'The truth' : id >= HOUSE ? 'Nobody here wrote this' : S.A[id].n, faces: f, off: 1, mark: 2, edge: S.truth ? id === TRUTH ? GO : 0 : f.length && f.length === top ? SUN : 0 }))); if (t > q.a + .3) chime(S, q, me && (S.truth ? me.D.v === TRUTH : by(me.i).length === top && top));
    }, ...o
  });
  writing({ id: 'jbword', name: 'Last word', bg: ['#17121f', '#3a2549'], how: 'Write the funniest answer, then vote for your favourite. Each vote is worth 100.', set(S, r) { const q = PROMPTS[r() * PROMPTS.length | 0]; S.q = q[0]; S.can = shuffle(q.slice(1), r); } });
  const NAMES = ['Radioactive Custard', 'Grandpa\'s Curtains', 'Angry Fruit Salad', 'Discount Dragon', 'Spilled Paint', 'Tuesday', 'Clown\'s Regret', 'Melted Crayon', 'Expensive Mistake', 'Swamp Birthday', 'The Itchy One', 'Neon Porridge', 'Midnight Leftovers', 'Carpet Sample', 'Sour Thunder', 'Budget Phoenix', 'Toothpaste Tiger', 'Unwashed Royalty'];
  writing({
    id: 'jbname', name: 'Name that skin', bg: ['#141a16', '#2f4a35'], ask: 'Give it a name. Funniest one wins', pick: 'Pick the best name', how: 'A brand new skin needs a name. Write one, then vote. Each vote is worth 100.',
    set(S, r) { const g = Object.keys(GUNS), h = r() * 360 | 0; S.gun = [g[r() * g.length | 0], hex(h, .75, .5), hex(h + 60 + r() * 200, .85, .6), 1 + (r() * 9 | 0)]; S.q = 'What is this skin called?'; S.can = shuffle([...NAMES], r); }
  });
  const hex = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  /* a true fact with its ending missing, the ending, then made-up endings for the bots */
  const FACTS = [
    ['Wombats are known for poo shaped like', 'cubes', 'tiny doughnuts', 'commas', 'stars', 'little bricks', 'marbles', 'arrows', 'pancakes', 'question marks', 'eggs'],
    ['The national animal of Scotland is the', 'unicorn', 'angry goose', 'red squirrel', 'golden eagle', 'highland cow', 'sea monster', 'otter', 'wet sheep', 'badger', 'wild haggis'],
    ['A group of flamingos is called a', 'flamboyance', 'blush', 'wobble', 'parade', 'balance', 'pinkness', 'cocktail', 'sunburn', 'stilt', 'gossip'],
    ['In Switzerland it is against the law to keep just one', 'guinea pig', 'cow bell', 'goldfish bowl', 'ski', 'garden gnome', 'canary', 'cheese knife', 'goat', 'clock', 'snow shovel'],
    ['The first shop item ever scanned by barcode was a pack of', 'chewing gum', 'batteries', 'frozen peas', 'playing cards', 'toilet roll', 'crackers', 'cigars', 'bacon', 'socks', 'light bulbs'],
    ['In 1932 the Australian army lost a "war" against', 'emus', 'rabbits', 'kangaroos', 'beekeepers', 'a fishing club', 'wild camels', 'cane toads', 'surfers', 'New Zealand sheep', 'cockatoos'],
    ['Before rubber, people rubbed out pencil marks with', 'bread', 'wet sand', 'cheese', 'a cat\'s tongue', 'candle wax', 'feathers', 'moss', 'boiled potato', 'old leather', 'vinegar'],
    ['The dot above the letter i is called a', 'tittle', 'speck', 'iota', 'crumb', 'nubbin', 'jotlet', 'pip', 'fleck', 'topknot', 'dinkle'],
    ['Some of the Pringles can designer\'s ashes were buried in', 'a Pringles can', 'a potato field', 'his favourite hat', 'a factory wall', 'a golf course', 'a tennis tube', 'outer space', 'a salt mine', 'a cereal box', 'a teapot'],
    ['An octopus has three', 'hearts', 'noses', 'stomachs', 'tongues', 'personalities', 'beaks', 'eyelids', 'livers', 'mothers', 'bedtimes'],
    ['In 1386 a French town put this on trial and executed it', 'a pig', 'a church bell', 'a wheel of cheese', 'a scarecrow', 'a rooster', 'a statue', 'a beehive', 'a donkey', 'a weather vane', 'a snail'],
    ['To a botanist, a banana counts as a', 'berry', 'root', 'giant seed', 'flower', 'nut', 'leaf', 'type of grass', 'pod', 'cactus', 'fungus']
  ];
  const bare = s => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/^(an?|the|some) /, '').replace(/(ies|y|s)$/, '').trim();
  writing({
    id: 'jbfib', name: 'Tall tale', bg: ['#1f1510', '#5a3320'], ask: 'Write a believable fake ending', pick: 'Which ending is true?', ends: 'The truth is out', foot: 'Fool someone for 75, find the truth for 100', how: 'Finish a strange fact with a lie. Find the truth for 100, and earn 75 for each player you fool.',
    set(S, r) { const q = FACTS[r() * FACTS.length | 0]; S.q = q[0] + '...'; S.truth = q[1]; S.can = shuffle(q.slice(2), r); }, bad: (S, w) => bare(w) === bare(S.truth),
    tally(S, a) { return this.fans(S, a) * 75 + (a.D.v === TRUTH ? 100 : 0); }
  });

  /* ---------- Bad sketch: draw a word, then guess other people's ---------- */
  /* bots' drawings on a 100 by 100 sheet: lists of points, or ['c', x, y, radius, from, to] for arcs */
  const ART = {
    House: [[20, 85, 20, 45, 80, 45, 80, 85, 20, 85], [12, 47, 50, 14, 88, 47], [44, 85, 44, 62, 58, 62, 58, 85], [28, 53, 38, 53, 38, 63, 28, 63, 28, 53]],
    Fish: [['c', 42, 50, 26, .35, 5.93], [66, 41, 88, 28, 88, 72, 66, 59], ['c', 30, 44, 3], [16, 56, 26, 58]],
    Sun: [['c', 50, 50, 18], [50, 24, 50, 8], [50, 76, 50, 92], [24, 50, 8, 50], [76, 50, 92, 50], [31, 31, 20, 20], [69, 69, 80, 80], [69, 31, 80, 20], [31, 69, 20, 80]],
    Tree: [[44, 90, 44, 58], [56, 90, 56, 58], ['c', 50, 38, 24], [30, 90, 70, 90]],
    Car: [[10, 68, 10, 50, 28, 48, 38, 32, 66, 32, 76, 48, 90, 52, 90, 68, 10, 68], ['c', 28, 70, 9], ['c', 72, 70, 9], [52, 33, 52, 48, 34, 48]],
    Heart: [[50, 86, 18, 52, 14, 36, 22, 22, 36, 20, 50, 34, 64, 20, 78, 22, 86, 36, 82, 52, 50, 86]],
    Sword: [[50, 8, 42, 20, 42, 64, 58, 64, 58, 20, 50, 8], [28, 64, 72, 64], [50, 64, 50, 86], ['c', 50, 90, 4]],
    Crown: [[16, 78, 12, 32, 32, 54, 50, 22, 68, 54, 88, 32, 84, 78, 16, 78], [17, 68, 83, 68], ['c', 50, 17, 4]],
    Snowman: [['c', 50, 70, 20], ['c', 50, 38, 13], [36, 27, 64, 27], [41, 27, 41, 12, 59, 12, 59, 27], [31, 62, 12, 48], [69, 62, 88, 48], [50, 39, 58, 42], ['c', 45, 35, 1], ['c', 55, 35, 1]],
    Ghost: [[24, 88, 24, 40, 32, 20, 50, 12, 68, 20, 76, 40, 76, 88, 66, 78, 58, 88, 50, 78, 42, 88, 33, 78, 24, 88], ['c', 41, 40, 5], ['c', 60, 40, 5], ['c', 50, 58, 4]],
    Key: [['c', 28, 50, 15], [43, 50, 88, 50], [88, 50, 88, 64], [76, 50, 76, 61], ['c', 28, 50, 5]],
    Umbrella: [['c', 50, 50, 36, Math.PI, Math.PI * 2], [14, 50, 86, 50], [50, 50, 50, 84, 46, 90, 39, 88, 37, 82], [50, 14, 50, 7]],
    Boat: [[14, 66, 86, 66, 72, 84, 28, 84, 14, 66], [50, 66, 50, 14], [50, 16, 80, 56, 50, 56], [46, 24, 24, 56, 46, 56], [6, 92, 20, 88, 34, 92, 48, 88, 62, 92, 76, 88, 92, 92]],
    Star: [[50, 10, 61, 40, 92, 40, 67, 59, 77, 90, 50, 71, 23, 90, 33, 59, 8, 40, 39, 40, 50, 10]],
    Cat: [['c', 50, 54, 26], [27, 42, 26, 16, 42, 29], [58, 29, 74, 16, 73, 42], ['c', 41, 49, 3], ['c', 59, 49, 3], [46, 59, 54, 59, 50, 63, 46, 59], [36, 62, 14, 58], [36, 66, 14, 70], [64, 62, 86, 58], [64, 66, 86, 70]],
    Mushroom: [['c', 50, 48, 34, Math.PI, Math.PI * 2], [16, 48, 84, 48], [40, 48, 38, 86, 62, 86, 60, 48], ['c', 38, 34, 5], ['c', 60, 28, 5]],
    Bomb: [['c', 46, 60, 26], [62, 38, 70, 28], [70, 28, 78, 22, 84, 26], [84, 14, 84, 20], [92, 20, 88, 24], [94, 32, 88, 29]],
    Glasses: [['c', 28, 52, 16], ['c', 72, 52, 16], [44, 50, 50, 46, 56, 50], [12, 50, 4, 38], [88, 50, 96, 38]],
    Pizza: [[14, 26, 50, 92, 86, 26], [14, 26, 32, 18, 50, 16, 68, 18, 86, 26], [20, 34, 50, 26, 80, 34], ['c', 42, 44, 5], ['c', 60, 46, 5], ['c', 50, 64, 5]],
    Rocket: [[50, 8, 36, 30, 36, 68, 64, 68, 64, 30, 50, 8], ['c', 50, 38, 6], [36, 52, 22, 72, 36, 68], [64, 52, 78, 72, 64, 68], [42, 70, 46, 88, 50, 76, 54, 88, 58, 70]]
  };
  const WORDS = Object.keys(ART), pt = (x, y) => { const v = clamp(Math.round(x * 511), 0, 511) * 512 + clamp(Math.round(y * 511), 0, 511); return CH[v >> 12] + CH[v >> 6 & 63] + CH[v & 63]; };
  const unpack = s => (s || '').split('.').filter(k => k.length > 2).map(k => { const o = []; for (let i = 0; i + 2 < k.length; i += 3) { const v = CH.indexOf(k[i]) * 4096 + CH.indexOf(k[i + 1]) * 64 + CH.indexOf(k[i + 2]); o.push([(v >> 9) / 511, (v & 511) / 511]); } return o; });
  const doodles = new Map();
  /* the strokes of one seat: what the person drew, or a wobbly stock drawing for a bot */
  function sheet(S, a) {
    if (a.D.d === undefined && !a.bot) return []; const key = a.D.d === undefined ? S.key + a.i : a.D.d; if (doodles.has(key)) return doodles.get(key); if (doodles.size > 60) doodles.clear(); let L;
    if (a.D.d !== undefined) L = unpack(a.D.d); else L = stock(S.w[a.i], hash(S.seed, a.i, 3));
    doodles.set(key, L); return L;
  }
  function stock(word, seed) { const r = rng(seed), dx = r() * .08 - .04, dy = r() * .06 - .03, j = () => (r() - .5) * .035, rough = ART[word].map(q => { if (q[0] === 'c') { const [, x, y, R, f = 0, e = TAU] = q; return [...Array(15)].map((_, i) => [(x + Math.cos(f + (e - f) * i / 14) * R) / 100 + dx + j() * .5, (y + Math.sin(f + (e - f) * i / 14) * R) / 100 + dy + j() * .5]); } const o = []; for (let i = 0; i < q.length; i += 2) o.push([q[i] / 100 + dx + j(), q[i + 1] / 100 + dy + j()]); return o; }); return rough; }
  function ink(c, L, x, y, s) { c.save(); c.lineWidth = Math.max(1.5, s * .016); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#1c2229'; for (const q of L) { if (q.length < 2) { disc(c, x + q[0][0] * s, y + q[0][1] * s, s * .011, '#1c2229'); continue; } c.beginPath(); c.moveTo(x + q[0][0] * s, y + q[0][1] * s); for (let i = 1; i < q.length - 1; i++) { const p = q[i], n = q[i + 1], close = Math.hypot(n[0] - p[0], n[1] - p[1]) < .06; close ? c.quadraticCurveTo(x + p[0] * s, y + p[1] * s, x + (p[0] + n[0]) / 2 * s, y + (p[1] + n[1]) / 2 * s) : c.lineTo(x + p[0] * s, y + p[1] * s); } const e = q[q.length - 1]; c.lineTo(x + e[0] * s, y + e[1] * s); c.stroke(); } c.restore(); }
  const paper = (c, x, y, s) => { bx(c, x - 3, y - 3, s + 6, s + 6, '#0d1011', 8); bx(c, x, y, s, s, '#f3efe4', 6); };
  /* the pointer's path between two simulation steps */
  const Pen = { q: [], id: null, x: 0, y: 0, down: 0 };
  { const el = document.getElementById('over'), mine = () => G.S && G.S.def.jb && G.g && G.g.ph === 'play', add = (e, s) => { Pen.x = e.clientX; Pen.y = e.clientY; if (Pen.q.length < 400) Pen.q.push([e.clientX, e.clientY, s]); };
    el.addEventListener('pointerdown', e => { if (!mine() || Pen.down && Pen.id !== e.pointerId) return; Pen.id = e.pointerId; Pen.down = 1; add(e, 1); });
    el.addEventListener('pointermove', e => { if (!mine() || !Pen.down || e.pointerId !== Pen.id) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const v of L.length ? L : [e]) add(v, 0); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId === Pen.id) { Pen.down = 0; Pen.id = null; } }); }
  GAMES.push({
    ...base, id: 'jbsketch', name: 'Bad sketch', dur: 53, how: 'Draw your secret word, then guess what the others drew. Good drawings score too.', keys: 'Drag to draw, then tap your guess. Or use arrows and Space for both',
    start(S) {
      const r = rng(S.seed), n = S.A.length, k = Math.min(3, n - 1); S.w = shuffle([...WORDS], r).slice(0, n); S.off = shuffle([...Array(n - 1)].map((_, i) => i + 1), r).slice(0, k);
      /* four choices for each drawing, the same for everyone who sees it */
      S.opt = S.w.map(w => shuffle([w, ...shuffle(WORDS.filter(x => x !== w), r).slice(0, 3)], r)); plan(S, [['draw', 25], ...S.off.map((_, i) => ['guess', 8, i]), ['show', 7]]); Pen.q.length = 0;
    },
    spawn(a) { wire(a); a.L = []; a.px = a.py = .5; },
    step(a, inp, dt, t, S) {
      const q = phase(S, t), D = a.D;
      if (q.k === 'draw') {
        if (inp.bot) D.k = 1; if (human(a) && !D.k) this.sketch(a, inp, dt, S, q); hurry(S, q, t, b => b.D.k); return;
      }
      if (!D.k || human(a) && D.d === undefined) { D.k = 1; a.sent = 0; if (human(a)) D.d = this.pack(a); }
      if (human(a)) Pen.q.length = 0;
      if (q.k === 'guess') { if (!got(a, q.i)) { const v = human(a) ? choose(a, inp, S, q) : inp.bot === undefined ? -1 : inp.bot; if (v >= 0) { put(a, 'p', q.i, v); put(a, 's', q.i, fast(q, t)); pop(a, 1); } } hurry(S, q, t, b => got(b, q.i)); }
      if (S.tick % 12 < 2) a.score = this.tally(S, a, t);
    },
    pack: a => a.L.map(k => k.map(p => pt(p[0], p[1])).join('')).join('.'),
    sketch(a, inp, dt, S, q) {
      const P = S.pad; if (!P) return; const count = () => a.L.reduce((n, k) => n + k.length, 0), add = (x, y, s) => { const k = a.L[a.L.length - 1]; if (s || !k) { if (count() < MAXPT && a.L.length < 50) a.L.push([[x, y]]); a.pen = 1; return; } const e = k[k.length - 1]; if (Math.hypot(x - e[0], y - e[1]) > .014 && count() < MAXPT) k.push([x, y]); };
      if (inp.tap) { const v = choose(a, { tap: inp.tap }, S, q); if (v === 0) a.L.pop(); if (v === 1) a.L = []; if (v === 2 && a.L.length) { a.D.d = this.pack(a); a.D.k = 1; a.sent = 0; Snd.coin(1); Pen.q.length = 0; return; } }
      for (const [X, Y, s] of Pen.q.splice(0)) { const x = (X - P.x) / P.s, y = (Y - P.y) / P.s, into = x >= 0 && y >= 0 && x <= 1 && y <= 1; if (!into) { a.pen = 0; continue; } add(x, y, s || !a.pen); }
      if (!KeyNav) { a.kd = 0; return; } a.px = clamp(a.px + inp.x * dt * .5, 0, 1); a.py = clamp(a.py + inp.z * dt * .5, 0, 1); if (inp.a && !Pen.down) { add(a.px, a.py, !a.kd); a.kd = 1; } else a.kd = 0;
    },
    artist: (S, a, i) => S.A[(a.i + S.off[i]) % S.A.length],
    right(S, a, i) { const b = this.artist(S, a, i); return got(a, i) && S.opt[b.i][a.D.p[i]] === S.w[b.i]; },
    /* points appear when each guess is over: 100 and up to 50 for speed, and 75 to whoever drew it */
    tally(S, a, t) { let v = 0; S.off.forEach((o, i) => { if (t < S.P[i + 1].b) return; if (this.right(S, a, i)) v += 100 + (a.D.s[i] || 0); const g = S.A[(a.i - o + S.A.length) % S.A.length]; if (this.right(S, g, i)) v += 75; }); return v; },
    ai(a, t, S) { const q = phase(S, t); if (q.k === 'show' || !due(a, q, t, q.k === 'draw' ? 7 : 1.6, q.k === 'draw' ? 15 : 6)) return {}; if (q.k === 'draw') return { bot: 1 }; if (got(a, q.i)) return {}; const b = this.artist(S, a, q.i), k = S.opt[b.i].indexOf(S.w[b.i]); return { bot: a.r() < .4 + a.sk * .5 ? k : a.r() * 4 | 0 }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#101a1c', '#24474a'); const q = phase(S, t), me = S.me, B = room(S, W, H), wide = B.w > B.h * 1.15; let R;
      if (q.k === 'draw') {
        R = head(c, B, me ? 'Draw: ' + S.w[me.i] : 'Everyone is drawing', me ? 'No letters or numbers' : '', left(q, t), 64);
        if (!me || me.D.k) { crew(c, S, R, R.y + 40, a => a.D.k); if (me) { const s = Math.min(R.w, R.h - 90, 420); paper(c, W / 2 - s / 2, R.y + 80, s); ink(c, me.L, W / 2 - s / 2, R.y + 80, s); } S.hit = []; return; }
        const bh = 46, s = wide ? R.h : Math.min(R.w, R.h - bh - 48), x = wide ? R.x + (R.w - s - 150) / 2 : W / 2 - s / 2, y = R.y, bw = wide ? 140 : (s - 16) / 3; S.pad = { x, y, s }; paper(c, x, y, s); ink(c, me.L, x, y, s); if (KeyNav) { disc(c, x + me.px * s, y + me.py * s, 5, CORAL); }
        S.hk = q.id; S.cols = 1; S.hit = ['Undo', 'Clear', 'Done'].map((l, i) => { const o = { id: i, x: wide ? x + s + 12 : x + i * (bw + 8), y: wide ? y + i * (bh + 8) : y + s + 10, w: bw, h: bh }; bx(c, o.x, o.y, o.w, o.h, i === 2 ? '#4f8f2c' : SLATE); txt(c, l, o.x + o.w / 2, o.y + bh / 2, 19, LIGHT); return o; });
        const used = me.L.reduce((n, k) => n + k.length, 0) / MAXPT; if (used > .75) txt(c, used >= 1 ? 'Out of ink' : 'Ink running low', x + s / 2, y + 16, 15, CORAL); if (!wide) crew(c, S, R, y + s + bh + 32, a => a.D.k); return;
      }
      if (q.k === 'guess') {
        const who = me || S.A[0], b = this.artist(S, who, q.i), over = t > q.b - .05; R = head(c, B, 'What did ' + b.n + ' draw?', 'Drawing ' + (q.i + 1) + ' of ' + S.off.length, left(q, t), 64); const s = wide ? Math.min(R.h, R.w * .52) : Math.min(R.w, R.h - 4 * 34 - 20, R.h * .62), x = wide ? R.x : W / 2 - s / 2; paper(c, x, R.y, s); const L = sheet(S, b); L.length ? ink(c, L, x, R.y, s) : txt(c, b.D.d === undefined ? 'Fetching the drawing...' : 'A blank page. Bold.', x + s / 2, R.y + s / 2, 20, '#59646b');
        const T = wide ? { x: x + s + 14, y: R.y, w: R.w - s - 14, h: R.h } : { x: R.x, y: R.y + s + 12, w: R.w, h: R.h - s - 12 }; tiles(c, S, q, T, S.opt[b.i].map((w, i) => ({ id: i, t: w, off: !me || got(me, q.i), mark: me && me.D.p[q.i] === i ? 1 : 0 })), me, 84); return;
      }
      R = head(c, B, 'The gallery', 'Green words were guessed by someone', undefined, 56); S.hit = []; const n = S.A.length; let best = 1, s = 0; for (let k = 1; k <= n; k++) { const v = Math.min((R.w - (k - 1) * 10) / k, (R.h - (Math.ceil(n / k) - 1) * 6) / Math.ceil(n / k) - 40); if (v > s) { s = v; best = k; } } s = Math.min(s, 260); const rows = Math.ceil(n / best);
      S.A.forEach((a, i) => { const row = i / best | 0, m = row === rows - 1 ? n - best * row : best, x = W / 2 + (i % best - m / 2) * (s + 10) + 5, y = R.y + row * (s + 46); let hits = 0; S.off.forEach((o, k) => { if (this.right(S, S.A[(i - o + n) % n], k)) hits++; }); paper(c, x, y, s); ink(c, sheet(S, a), x, y, s); fitTxt(c, S.w[i] + ', ' + hits + ' of ' + S.off.length, x + s / 2, y + s + 14, 15, s, hits ? GO : CORAL); fitTxt(c, a.n, x + s / 2, y + s + 30, 13, s, a.me ? LIGHT : SOFT); });
      if (t > q.a + .3) chime(S, q, me && S.off.some((_, k) => this.right(S, me, k)));
    }
  });

  /* ---------- Read the room: pick what most players will pick ---------- */
  const POLLS = [
    ['Best pizza topping', 'Pepperoni', 'Mushroom', 'Pineapple', 'Extra cheese'], ['You win $1,500. What first?', 'Save it', 'New skin', 'Big dinner', 'Another crate'], ['Best time to play', 'Morning', 'Afternoon', 'Evening', '3 AM'], ['Which superpower?', 'Flying', 'Invisible', 'Time travel', 'Super speed'], ['Worst thing to step on', 'Toy brick', 'Wet carpet', 'Gum', 'A plug'],
    ['Pick a pet', 'Dog', 'Cat', 'Parrot', 'Dragon'], ['Best crate colour', 'Red', 'Gold', 'Black', 'Purple'], ['The snack for game night', 'Crisps', 'Popcorn', 'Sweets', 'Pizza'], ['Which weapon looks best?', 'Knife', 'Sniper', 'Rifle', 'Pistol'], ['Excuse for losing', 'Lag', 'Bad luck', 'Sticky keys', 'Let them win'],
    ['Zombies arrive. You...', 'Hide', 'Fight', 'Run', 'Join them'], ['Best season', 'Spring', 'Summer', 'Autumn', 'Winter'], ['Trapped in a lift with...', 'A clown', 'A singer', 'A goose', 'Your boss'], ['First thing you check', 'Phone', 'Fridge', 'Weather', 'The time'], ['Pick a number', '1', '3', '7', '10'], ['Where to hide a knife skin', 'Under the bed', 'In a sock', 'The freezer', 'In plain sight'],
    ['Best way to travel', 'Train', 'Plane', 'Car', 'Boat'], ['What ruins a film?', 'Spoilers', 'Loud chewing', 'Bad ending', 'Phones']
  ], WHO = ['Who would sell their best skin for a sandwich?', 'Who survives longest on an island?', 'Who falls off the map first?', 'Who secretly practises at night?', 'Who would open a crate marked "danger"?', 'Who blames the lag?', 'Who would pull a knife on the first crate?', 'Who gets lost with a map?', 'Who would win a staring contest?', 'Who laughs at their own jokes?', 'Who would adopt a goose?', 'Who is most likely to be a robot?'];
  GAMES.push({
    ...base, id: 'jbroom', name: 'Read the room', dur: 50, how: 'Pick what you think most players will pick. Match the crowd to score.', keys: 'Click or tap an answer, or use arrows and Space',
    start(S) { const r = rng(S.seed), P = shuffle([...POLLS], r), Q = shuffle([...WHO], r); S.q = [0, 1, 2, 3, 4].map(i => { const who = i % 2, o = who ? S.A.map(a => a.i) : P[i].slice(1); return { t: who ? Q[i] : P[i][0], who, o, hot: r() * o.length | 0 }; }); plan(S, S.q.flatMap((_, i) => [['ask', 7, i], ['show', 3, i]])); },
    spawn: wire,
    step(a, inp, dt, t, S) {
      const q = phase(S, t); if (q.k === 'ask') { if (!got(a, q.i)) { const v = human(a) ? choose(a, inp, S, q) : inp.bot === undefined ? -1 : inp.bot; if (v >= 0) { put(a, 'p', q.i, v); put(a, 's', q.i, fast(q, t)); pop(a, 1); } } hurry(S, q, t, b => got(b, q.i)); }
      if (S.tick % 12 < 2) a.score = this.tally(S, a, t);
    },
    count(S, i) { const n = S.q[i].o.map(() => 0); for (const a of S.A) if (got(a, i) && a.D.p[i] < n.length) n[a.D.p[i]]++; return n; },
    won(S, a, i) { const n = this.count(S, i), m = Math.max(...n); return m > 1 && got(a, i) && n[a.D.p[i]] === m; },
    tally(S, a, t) { let v = 0; for (let i = 0; i < 5; i++) if (t >= S.P[i * 2 + 1].a && this.won(S, a, i)) v += 100 + (a.D.s[i] || 0); return v; },
    ai(a, t, S) { const q = phase(S, t); if (q.k !== 'ask' || got(a, q.i) || !due(a, q, t, 1.2, 5)) return {}; const k = S.q[q.i]; return { bot: a.r() < .3 + a.sk * .45 ? k.hot : a.r() * k.o.length | 0 }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#0f1524', '#2b3a6b'); const q = phase(S, t), k = S.q[q.i], me = S.me, B = room(S, W, H), ask = q.k === 'ask', n = this.count(S, q.i), m = Math.max(...n), good = me && this.won(S, me, q.i);
      const R = head(c, B, k.t, ask ? me && got(me, q.i) ? 'Locked in' : 'Question ' + (q.i + 1) + ' of 5. What will most players pick?' : m < 2 ? 'Nobody agreed, so nobody scores' : !me ? 'The room has spoken' : good ? 'You read the room: +' + (100 + (me.D.s[q.i] || 0)) : 'The room disagrees with you', ask ? left(q, t) : undefined);
      if (ask) { foot(c, S, R, a => got(a, q.i)); } else chime(S, q, good);
      const by = i => S.A.filter(a => a.D.p[q.i] === i); tiles(c, S, q, R, k.o.map((o, i) => ({ id: i, t: k.who ? S.A[o].n : o, who: k.who ? S.A[o] : 0, off: !ask || !me || got(me, q.i), mark: me && me.D.p[q.i] === i ? 1 : ask ? 0 : 2, faces: ask ? 0 : by(i), fr: ask ? 0 : n[i] / S.A.length, edge: !ask && m > 1 && n[i] === m ? GO : 0 })), me);
    }
  });

  /* ---------- Price check: guess what a skin is worth ---------- */
  const LO = .5, HI = 4000, price = p => LO * Math.pow(HI / LO, p / 1000), place = v => clamp(Math.log(v / LO) / Math.log(HI / LO) * 1000, 0, 1000);
  const money = v => v < 10 ? '$' + v.toFixed(2) : '$' + Math.round(v).toLocaleString('en-US');
  GAMES.push({
    ...base, id: 'jbprice', name: 'Price check', dur: 50, how: 'Guess what each skin is worth. Closer is better, and the closest gets 50 extra.', keys: 'Drag the marker and press Lock in, or use left, right and Space',
    /* priced by the same roll as the crates, on rounds no match reaches */
    start(S) { const seen = new Set(); S.it = []; for (let i = 0; S.it.length < 5; i++) { const d = drop(40 + G.g.rd * 60 + i, 0); if (seen.has(d.s) && i < 50) continue; seen.add(d.s); S.it.push(d); } plan(S, S.it.flatMap((_, i) => [['ask', 7.5, i], ['show', 3.5, i]])); },
    spawn(a) { wire(a); a.pos = 500; },
    step(a, inp, dt, t, S) {
      const q = phase(S, t), i = q.i; if (a.at0 !== q.id) { a.at0 = q.id; if (q.k === 'ask') a.pos = 500; }
      if (q.k === 'ask' && !got(a, i)) {
        if (human(a)) { const b = S.bar; if (b && Pen.down && Pen.y > b.y - 34 && Pen.y < b.y + 34) a.pos = clamp((Pen.x - b.x) / b.w, 0, 1) * 1000; a.hv = inp.x ? Math.min(420, (a.hv || 60) + 500 * dt) : 0; a.pos = clamp(a.pos + inp.x * a.hv * dt, 0, 1000); if (inp.step && inp.step[1]) a.pos = clamp(a.pos - inp.step[1] * 20, 0, 1000); if (inp.p && !inp.tap || inp.tap && choose(a, { tap: inp.tap }, S, q) === 0) { put(a, 'p', i, Math.round(a.pos)); pop(a, 1); } Pen.q.length = 0; }
        else if (inp.bot !== undefined) put(a, 'p', i, inp.bot); hurry(S, q, t, b => got(b, i));
      }
      if (q.k === 'show' && !got(a, i)) put(a, 'p', i, human(a) ? Math.round(a.pos) : 500);
      if (S.tick % 12 < 2) a.score = this.tally(S, a, t);
    },
    miss: (S, a, i) => got(a, i) ? Math.abs(Math.log(price(a.D.p[i]) / S.it[i].v)) : 99,
    near(S, a, i) { const m = this.miss(S, a, i); return m < 99 && S.A.every(b => this.miss(S, b, i) >= m); },
    /* within a factor of four scores something */
    pts(S, a, i) { return Math.round(Math.max(0, 100 - this.miss(S, a, i) / Math.log(4) * 100)) + (this.near(S, a, i) ? 50 : 0); },
    tally(S, a, t) { let v = 0; for (let i = 0; i < 5; i++) if (t >= S.P[i * 2 + 1].a) v += this.pts(S, a, i); return v; },
    ai(a, t, S) { const q = phase(S, t); if (q.k !== 'ask' || got(a, q.i) || !due(a, q, t, 1.5, 5.5)) return {}; return { bot: Math.round(clamp(place(S.it[q.i].v) + (a.r() + a.r() - 1) * (330 - a.sk * 230), 0, 1000)) }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#131610', '#3b4a24'); const q = phase(S, t), d = S.it[q.i], me = S.me, B = room(S, W, H), ask = q.k === 'ask', lock = me && got(me, q.i), k = SKINS[d.s], wear = typeof WEAR !== 'undefined' && WEAR[d.w] ? WEAR[d.w][0] : '';
      const R = head(c, B, ask ? 'What is it worth?' : 'It is worth ' + usd(d.v), ask ? 'Skin ' + (q.i + 1) + ' of 5' : !me ? '' : (this.near(S, me, q.i) ? 'You were closest: +' : 'You get +') + this.pts(S, me, q.i), ask ? left(q, t) : undefined, 70); if (!ask) chime(S, q, me && this.near(S, me, q.i));
      const low = ask ? 146 : 96, flat = R.h < 260, gw = flat ? R.w * .36 : R.w, gx = R.x + gw / 2, gh = flat ? R.h : Math.max(50, Math.min(R.h - low, 300)), rare = RAR[d.k], iw = Math.min(gw - 24, (gh - 44) / .436), ih = iw * .436; bx(c, R.x, R.y, gw, gh, DARK); c.fillStyle = rare[1]; c.fillRect(R.x + 10, R.y + gh - 4, gw - 20, 3); c.drawImage(icon(d.s), gx - iw / 2, R.y + (gh - 36 - ih) / 2, iw, ih); fitTxt(c, k[1] + ', ' + rare[0].toLowerCase() + (wear ? ', ' + wear.toLowerCase() : ''), gx, R.y + gh - 21, 18, gw - 24, LIGHT); if (flat) { R.x += gw + 8; R.w -= gw + 8; }
      const x = R.x + 26, w = R.w - 52, y = flat ? R.y + 56 : R.y + gh + (ask ? 62 : 52), at = p => x + w * p / 1000; S.bar = { x, y, w }; bx(c, x - 6, y - 5, w + 12, 10, '#0d1011', 5); for (const v of [1, 10, 100, 1000]) { const X = at(place(v)); c.fillStyle = SOFT; c.fillRect(X - 1, y - 9, 2, 18); txt(c, '$' + v.toLocaleString('en-US'), X, y + 22, 13, SOFT); }
      const flag = (p, l, col) => { const X = at(p); fontAt(c, 20); const m = c.measureText(l).width + 20, X0 = clamp(X - m / 2, R.x, R.x + R.w - m); bx(c, X0, y - 48, m, 30, col, 5); txt(c, l, X0 + m / 2, y - 33, 20, '#0d1011'); c.fillStyle = col; c.fillRect(X - 2, y - 20, 4, 28); };
      S.hk = q.id; S.hit = [];
      if (ask) { if (!me) { crew(c, S, R, y + 60, a => got(a, q.i)); return; } const p = lock ? me.D.p[q.i] : me.pos; flag(p, money(price(p)), lock ? GO : SUN); disc(c, at(p), y, 13, lock ? GO : SUN); const o = { id: 0, x: R.x + R.w / 2 - 95, y: y + 38, w: 190, h: 42, off: lock }; bx(c, o.x, o.y, o.w, o.h, lock ? SLATE : '#4f8f2c'); txt(c, lock ? 'Locked in' : 'Lock in', o.x + 95, o.y + 21, 20, LIGHT); S.hit = [o]; S.cols = 1; return; }
      flag(place(d.v), usd(d.v), GO); for (const a of [...S.A].sort((p, r) => (p.me ? 1 : 0) - (r.me ? 1 : 0))) if (got(a, q.i)) { face2(c, at(a.D.p[q.i]), y, a.me ? 26 : 20, a, 0); if (a.me) txt(c, 'You', at(a.D.p[q.i]), y + 38, 14, LIGHT); }
    }
  });

  /* ---------- Mystery sketch: name the drawing before it is finished ---------- */
  /* the first part of a drawing, measured along its lines */
  function partly(L, u) { const len = k => k.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - k[i][0], p[1] - k[i][1]), .02); let go = L.reduce((n, k) => n + len(k), 0) * u; const o = []; for (const k of L) { if (go <= 0) break; const m = [k[0]]; go -= .02; for (let i = 1; i < k.length && go > 0; i++) { const a = k[i - 1], b = k[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || .001, f = Math.min(1, go / d); m.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); go -= d; } o.push(m); } return o; }
  GAMES.push({
    ...base, id: 'jbreveal', name: 'Mystery sketch', dur: 55, how: 'Name the drawing while it is still being drawn. Sooner is worth more, but you get one guess.', keys: 'Click or tap a word, or use arrows and Space',
    start(S) { const r = rng(S.seed), W = shuffle([...WORDS], r); S.q = [0, 1, 2, 3, 4].map(i => { const w = W[i], L = stock(w, r() * 1e9); return { w, L: r() < .5 ? L : [...L].reverse(), o: shuffle([w, ...shuffle(WORDS.filter(x => x !== w), r).slice(0, 5)], r) }; }); plan(S, S.q.flatMap((_, i) => [['ask', 9, i], ['show', 2.6, i]])); },
    spawn: wire,
    step(a, inp, dt, t, S) {
      const q = phase(S, t); if (q.k === 'ask') { if (!got(a, q.i)) { const v = human(a) ? choose(a, inp, S, q) : inp.bot === undefined ? -1 : inp.bot; if (v >= 0) { put(a, 'p', q.i, v); put(a, 's', q.i, fast(q, t) * 2); pop(a, 1); } } hurry(S, q, t, b => got(b, q.i)); }
      if (S.tick % 12 < 2) a.score = this.tally(S, a, t);
    },
    won: (S, a, i) => got(a, i) && S.q[i].o[a.D.p[i]] === S.q[i].w,
    tally(S, a, t) { let v = 0; for (let i = 0; i < 5; i++) if (t >= S.P[i * 2 + 1].a && this.won(S, a, i)) v += 50 + (a.D.s[i] || 0); return v; },
    ai(a, t, S) { const q = phase(S, t); if (q.k !== 'ask' || got(a, q.i) || !due(a, q, t, 4.2 - a.sk * 2, 8 - a.sk * 2)) return {}; const k = S.q[q.i]; return { bot: a.r() < .45 + a.sk * .45 ? k.o.indexOf(k.w) : a.r() * 6 | 0 }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#141320', '#3b3568'); const q = phase(S, t), k = S.q[q.i], me = S.me, B = room(S, W, H), ask = q.k === 'ask', good = me && this.won(S, me, q.i), wide = B.w > B.h * 1.15;
      const R = head(c, B, ask ? 'What is this going to be?' : 'It was: ' + k.w, ask ? 'Sketch ' + (q.i + 1) + ' of 5' : !me ? '' : good ? 'Got it: +' + (50 + (me.D.s[q.i] || 0)) : 'Not this time', ask ? left(q, t) : undefined, 64); if (!ask) chime(S, q, good);
      foot(c, S, R, a => ask ? got(a, q.i) : this.won(S, a, q.i)); const s = wide ? Math.min(R.h, R.w * .52) : Math.min(R.w, R.h * .6), x = wide ? R.x : W / 2 - s / 2; paper(c, x, R.y, s); ink(c, partly(k.L, ask ? .03 + .97 * clamp((t - q.a) / 7.5, 0, 1) : 1), x, R.y, s);
      const T = wide ? { x: x + s + 14, y: R.y, w: R.w - s - 14, h: R.h } : { x: R.x, y: R.y + s + 10, w: R.w, h: R.h - s - 10 }; tiles(c, S, q, T, k.o.map((w, i) => ({ id: i, t: w, off: !ask || !me || got(me, q.i), mark: me && me.D.p[q.i] === i ? 1 : ask ? 0 : 2, edge: !ask && w === k.w ? GO : 0 })), me, 72);
    }
  });

  /* ---------- Line it up: tap four things in the right order ---------- */
  /* each list is already in order */
  const ORDER = [
    ['Smallest planet first', 'Mercury', 'Mars', 'Venus', 'Earth', 'Neptune', 'Uranus', 'Saturn', 'Jupiter'], ['Closest to the Sun first', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    ['Oldest invention first', 'Wheel', 'Printing press', 'Steam train', 'Telephone', 'Aeroplane', 'Television', 'The web', 'iPhone'], ['Slowest first', 'Snail', 'Tortoise', 'Human', 'Racehorse', 'Cheetah', 'Diving falcon', 'Passenger jet', 'Space rocket'],
    ['Lightest first', 'Mouse', 'House cat', 'Wolf', 'Lion', 'Horse', 'Hippo', 'Elephant', 'Blue whale'], ['Fewest legs first', 'Snake', 'Human', 'Dog', 'Ant', 'Spider', 'Crab'], ['Coldest first', 'Dry ice', 'Snowball', 'Fridge', 'Human body', 'Boiling water', 'Pizza oven', 'Lava', 'The Sun'],
    ['Shortest first', 'A blink', 'A pop song', 'A football match', 'A day', 'A week', 'A school year', 'An elephant\'s life'], ['Fewest people first', 'Iceland', 'New Zealand', 'Canada', 'Germany', 'Brazil', 'United States', 'India'], ['Oldest film first', 'Star Wars', 'Jurassic Park', 'Titanic', 'Finding Nemo', 'Frozen', 'Barbie'],
    ['Smallest number first', 'A pair', 'Half a dozen', 'A dozen', 'Cards in a pack', 'A century', 'Days in a year', 'A thousand'], ['Shortest first', 'Paper clip', 'Baseball bat', 'Giraffe', 'Bus', 'Football pitch', 'Eiffel Tower', 'Mount Everest']
  ];
  GAMES.push({
    ...base, id: 'jbsort', name: 'Line it up', dur: 58, how: 'Tap the four things in the right order. A perfect line scores a bonus, and speed helps.', keys: 'Click or tap them in order, or use arrows and Space',
    start(S) { const r = rng(S.seed); S.q = shuffle([...ORDER], r).slice(0, 4).map(k => { const pick = shuffle(k.slice(1).map((_, i) => i + 1), r).slice(0, 4), right = [...pick].sort((a, b) => a - b); return { t: k[0], o: pick.map(i => k[i]), at: pick.map(i => right.indexOf(i)) }; }); plan(S, S.q.flatMap((_, i) => [['ask', 11, i], ['show', 3.5, i]])); },
    spawn(a) { wire(a); a.sel = []; },
    /* an answer is four base-4 digits: which item stands first, second, third and last */
    digits: v => [v >> 6 & 3, v >> 4 & 3, v >> 2 & 3, v & 3],
    step(a, inp, dt, t, S) {
      const q = phase(S, t); if (a.at0 !== q.id) { a.at0 = q.id; a.sel = []; }
      if (q.k === 'ask') {
        if (!got(a, q.i)) { let v = -1; if (human(a)) { const k = choose(a, inp, S, q); if (k >= 0) { const n = a.sel.indexOf(k); n < 0 ? a.sel.push(k) : a.sel.splice(n); pop(a, 0); if (a.sel.length === 4) v = a.sel.reduce((s, d) => s * 4 + d, 0); } } else if (inp.bot !== undefined) v = inp.bot; if (v >= 0) { put(a, 'p', q.i, v); put(a, 's', q.i, fast(q, t)); pop(a, 1); } }
        hurry(S, q, t, b => got(b, q.i));
      }
      if (S.tick % 12 < 2) a.score = this.tally(S, a, t);
    },
    hits(S, a, i) { return got(a, i) ? this.digits(a.D.p[i]).filter((k, n) => S.q[i].at[k] === n).length : 0; },
    pts(S, a, i) { const n = this.hits(S, a, i); return n * 25 + (n === 4 ? 50 + (a.D.s[i] || 0) : 0); },
    tally(S, a, t) { let v = 0; for (let i = 0; i < 4; i++) if (t >= S.P[i * 2 + 1].a) v += this.pts(S, a, i); return v; },
    ai(a, t, S) { const q = phase(S, t); if (q.k !== 'ask' || got(a, q.i) || !due(a, q, t, 5 - a.sk * 1.5, 10 - a.sk * 3)) return {}; const at = S.q[q.i].at, o = [0, 1, 2, 3].map(n => at.indexOf(n)); for (let k = 0; k < 3; k++) if (a.r() > .45 + a.sk * .5)[o[k], o[k + 1]] = [o[k + 1], o[k]]; return { bot: o.reduce((s, d) => s * 4 + d, 0) }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#0f1a1f', '#1f4c5a'); const q = phase(S, t), k = S.q[q.i], me = S.me, B = room(S, W, H), ask = q.k === 'ask', sel = me ? got(me, q.i) ? this.digits(me.D.p[q.i]) : me.sel : [], n = me ? this.hits(S, me, q.i) : 0;
      const R = head(c, B, k.t, ask ? me && got(me, q.i) ? 'Locked in' : 'Line ' + (q.i + 1) + ' of 4. Tap in order, tap again to undo' : !me ? 'The right order' : n === 4 ? 'Perfect line: +' + this.pts(S, me, q.i) : n + ' of 4 in place: +' + this.pts(S, me, q.i), ask ? left(q, t) : undefined); if (!ask) chime(S, q, n === 4);
      foot(c, S, R, a => ask ? got(a, q.i) : this.hits(S, a, q.i) === 4);
      if (ask) tiles(c, S, q, R, k.o.map((o, i) => { const p = sel.indexOf(i); return { id: i, t: p < 0 ? o : p + 1 + '. ' + o, off: !me || got(me, q.i), mark: p < 0 ? 0 : 1 }; }), me);
      else tiles(c, S, q, R, [0, 1, 2, 3].map(i => { const j = k.at.indexOf(i), ok = sel[i] === j; return { id: i, t: i + 1 + '. ' + k.o[j], off: 1, mark: 2, edge: me ? ok ? GO : CORAL : 0, sub: me && !ok ? !sel.includes(j) ? 'Out of time' : 'You put it ' + ['first', 'second', 'third', 'last'][sel.indexOf(j)] : '' }; }));
    }
  });

  /* ---------- Sneaky bid: the lowest bid nobody else made wins ---------- */
  const PRIZE = [100, 100, 150, 150, 200, 300];
  GAMES.push({
    ...base, id: 'jbbid', name: 'Sneaky bid', dur: 54, how: 'Bid on the crate. The lowest bid that nobody else picked wins it.', keys: 'Click or tap a bid, or use arrows and Space',
    start(S) { S.K = clamp(Math.ceil(S.A.length * .8) + 2, 4, 10); plan(S, PRIZE.flatMap((_, i) => [['ask', 5.6, i], ['show', 3.4, i]])); }, spawn: wire,
    step(a, inp, dt, t, S) {
      const q = phase(S, t); if (q.k === 'ask') { if (!got(a, q.i)) { const v = human(a) ? choose(a, inp, S, q) : inp.bot === undefined ? -1 : inp.bot; if (v >= 0) { put(a, 'p', q.i, v); pop(a, 1); } } hurry(S, q, t, b => got(b, q.i)); }
      if (S.tick % 12 < 2) a.score = this.tally(S, a, t);
    },
    who(S, i) { let w = null; for (const a of S.A) if (got(a, i) && !S.A.some(b => b !== a && b.D.p[i] === a.D.p[i]) && (!w || a.D.p[i] < w.D.p[i])) w = a; return w; },
    tally(S, a, t) { return PRIZE.reduce((v, p, i) => v + (t >= S.P[i * 2 + 1].a && this.who(S, i) === a ? p : 0), 0); },
    ai(a, t, S) { const q = phase(S, t); if (q.k !== 'ask' || got(a, q.i) || !due(a, q, t, 1, 4)) return {}; return { bot: Math.min(S.K - 1, Math.pow(a.r(), 1.5) * S.K * (1.1 - a.sk * .2) | 0) }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#1a150c', '#54421c'); const q = phase(S, t), me = S.me, B = room(S, W, H), ask = q.k === 'ask', w = this.who(S, q.i), by = v => S.A.filter(a => a.D.p[q.i] === v);
      const R = head(c, B, ask ? 'Crate ' + (q.i + 1) + ' of 6 is worth ' + PRIZE[q.i] : !w ? 'Every bid was matched. Nobody wins' : w.me ? 'You win ' + PRIZE[q.i] + ' with $' + (w.D.p[q.i] + 1) : w.n + ' wins ' + PRIZE[q.i] + ' with $' + (w.D.p[q.i] + 1), ask ? me && got(me, q.i) ? 'Bid placed' : 'Lowest bid that nobody else makes wins' : '', ask ? left(q, t) : undefined);
      if (ask) { foot(c, S, R, a => got(a, q.i)); } else chime(S, q, w && w === me);
      tiles(c, S, q, R, [...Array(S.K)].map((_, i) => ({ id: i, t: '$' + (i + 1), off: !ask || !me || got(me, q.i), mark: me && me.D.p[q.i] === i ? 1 : ask ? 0 : 2, faces: ask ? 0 : by(i), edge: ask || !by(i).length ? 0 : w && w.D.p[q.i] === i ? GO : CORAL })), me, 80);
    }
  });
}
