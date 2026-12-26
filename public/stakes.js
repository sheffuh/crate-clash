/* Crate Clash stakes: what a player puts on a casino game, and how a win is paid. Load after inventory.js and shop.js.
   A stake is { coins, skins }, where skins are items from the Inventory. Skins and coins exist only in this game: nothing here
   can be bought with money or cashed out.
   The rules: a coin stake pays coins. A skin stake that wins comes back, and the profit is paid in new skins (up to MOST,
   the most valuable that fit) with whatever is left over in coins, at the case shop's rate of 10 coins a dollar. */
'use strict';
const Stakes = (() => {
  const RATE = 10, MOST = 10, MAX_SKINS = 10, MIN_COINS = 10, MAX_COINS = 1e6;
  const GUNS = new Set(['pistol', 'revolver', 'handcannon', 'smg', 'shotgun', 'carbine', 'rifle', 'sniper', 'karambit', 'knife', 'butterfly', 'bowie', 'dagger', ...Object.keys(GLOVES)]);
  const cents = v => Math.round(v * 100) / 100, num = n => n.toLocaleString('en-US');
  /* a random number from 0 up to 1 that cannot be predicted from earlier ones */
  const rnd = () => { const a = crypto.getRandomValues(new Uint32Array(2)); return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53; };
  const dollars = l => cents(l.reduce((s, i) => s + i.v, 0));
  /* what a stake is worth in coins */
  const value = b => (b.coins || 0) + Math.round(dollars(b.skins || []) * RATE);
  const text = b => [b.skins && b.skins.length ? usd(dollars(b.skins)) + ' of skins' : '', b.coins ? num(b.coins) + ' coins' : ''].filter(Boolean).join(' and ') || 'nothing';

  /* every gun, knife and pair of gloves the game has except the gem knives, which only come from the knife cases, with the lowest and highest price it can have in each wear */
  let list = null;
  function prices() {
    if (list) return list; list = [];
    SKINS.forEach((s, i) => { if (!GUNS.has(s[0]) || !BASE[s[6]] || isGem(s)) return; const k = s[6], mul = k === KNIFE ? [1] : cratesOf(s).map(c => CRATES[c] && CRATES[c][1]).filter(Boolean); if (!mul.length) return; WEAR.forEach((_, w) => { const q = k === KNIFE ? KNIFE_WEAR[w] : WEAR[w][1]; list.push({ s: i, k, w, lo: Math.ceil(BASE[k][0] * q * Math.min(...mul) * 100) / 100, hi: Math.floor(BASE[k][1] * q * Math.max(...mul) * 100) / 100 }); }); });
    return list;
  }
  const cheapest = () => Math.min(...prices().map(p => p.lo));
  /* one skin worth as much as possible of v dollars, or null when v is less than the cheapest skin */
  function skinWorth(v, r = rnd) {
    const l = prices().filter(p => p.lo <= v); if (!l.length) return null; const best = Math.max(...l.map(p => Math.min(p.hi, v))), fit = l.filter(p => Math.min(p.hi, v) >= best * .97), p = fit[Math.floor(r() * fit.length)], s = SKINS[p.s];
    return { key: s[0] + '/' + s[1], s: p.s, k: p.k, w: p.w, v: cents(Math.min(p.hi, v)) };
  }
  /* splits an amount of coins into skins and leftover coins. The two together are worth exactly that amount */
  function split(coins, r = rnd) {
    const skins = []; let left = Math.max(0, Math.floor(coins)); while (skins.length < MOST) { const q = skinWorth(left / RATE, r); if (!q) break; q.v = Math.floor(q.v * RATE) / RATE; skins.push(q); left -= Math.round(q.v * RATE); }
    return { skins, coins: left };
  }

  /* takes the stake out of the inventory and the coins. Returns it as { coins, skins }, or null if part of it is gone, in which case nothing changes */
  function take({ coins = 0, ids = [] }) {
    if (!Number.isInteger(coins) || coins < 0 || coins > Shop.coins) return null; const skins = [], undo = () => { for (const i of skins) Inventory.restore(i); return null; };
    for (const id of new Set(ids)) { const i = Inventory.remove(id); if (!i) return undo(); skins.push(i); }
    if (coins && !Shop.spend(coins)) return undo(); return { coins, skins };
  }
  /* pays a finished stake. mult: 0 loses, 1 hands it back, 2 doubles it. Returns { back, won, coins }: skins handed back, new skins, and coins paid */
  function pay(b, mult, src = 'casino') {
    const out = { back: [], won: [], coins: Math.floor((b.coins || 0) * mult + 1e-6) }; if (mult < 1) { if (out.coins) Shop.earn(out.coins); return out; }
    for (const i of b.skins || []) { if (Inventory.restore(i)) out.back.push(i); else out.coins += Shop.worth(i.v); }
    const p = split(value({ skins: b.skins }) * (mult - 1) + 1e-6); out.coins += p.coins; for (const q of p.skins) { const i = Inventory.add(q, src); if (i) out.won.push({ ...i, s: q.s }); else out.coins += Shop.worth(q.v); }
    if (out.coins) Shop.earn(out.coins); return out;
  }

  /* ---------- choosing a stake: a panel that any game can show. on() is called after every change.
     Call draw() to show it, draw(true) while a bet is in play. get() is what take() wants, why() says what is wrong with it ---------- */
  function picker(on, { coinsOnly = false } = {}) {
    let mode = '', coins = 100, picked = [];
    const el = document.createElement('div'); el.className = 'stake';
    const owned = () => Inventory.all().filter(i => i.s >= 0 && GUNS.has(SKINS[i.s][0]));
    const get = () => mode === 'skins' ? { ids: [...picked], coins: 0 } : { ids: [], coins };
    const skins = () => { const l = owned(); return l.filter(i => picked.includes(i.id)); };
    const worthNow = () => mode === 'skins' ? value({ skins: skins() }) : coins;
    const why = () => mode === 'skins' ? (picked.length ? '' : 'Pick at least one skin') : coins < MIN_COINS ? `The smallest bet is ${MIN_COINS} coins` : coins > Shop.coins ? 'You do not have that many coins' : '';
    const label = () => mode === 'skins' ? usd(dollars(skins())) : num(coins) + ' coins';
    /* while a bet is in play the panel stays as it was: the balance and the inventory would give the result away */
    function draw(locked) {
      if (locked && el.innerHTML) { const h = el.querySelector('.have'); if (h) h.textContent = 'Your bet is in play.'; for (const e of el.querySelectorAll('button,input')) e.disabled = true; return; }
      const l = owned(); if (!mode) mode = l.length && !coinsOnly ? 'skins' : 'coins'; picked = picked.filter(id => l.some(i => i.id === id)); const d = locked ? 'disabled' : '', old = el.querySelector('ul'), top = old ? old.scrollTop : 0, a = el.contains(document.activeElement) && document.activeElement, f = a && (a.dataset.pick ? `[data-pick="${CSS.escape(a.dataset.pick)}"]` : a.dataset.mode ? `[data-mode="${a.dataset.mode}"]` : a.dataset.coin ? `[data-coin="${a.dataset.coin}"]` : a.tagName === 'INPUT' ? 'input' : '');
      el.innerHTML = `<h2>Your bet</h2>${coinsOnly ? '' : `<div class="seg" role="group" aria-label="Bet with">${[['skins', 'Skins'], ['coins', 'Coins']].map(([k, t]) => `<button data-mode="${k}" aria-pressed="${k === mode}" ${d}>${t}</button>`).join('')}</div>`}
      ${mode === 'coins' ? `<label for="stakecoins">Coins to bet</label><input id="stakecoins" type="text" inputmode="numeric" autocomplete="off" value="${coins || ''}" ${d}><div class="quick">${[['half', 'Half'], ['double', 'Double'], ['max', 'All']].map(([k, t]) => `<button data-coin="${k}" ${d}>${t}</button>`).join('')}</div><p class="fine have">You have ${num(Shop.coins)} coins. A coin bet pays coins.</p>`
        : l.length ? `<p class="lead stakesum">${picked.length ? `${picked.length} of ${MAX_SKINS} picked, worth <b>${usd(dollars(skins()))}</b>` : 'Pick up to ' + MAX_SKINS + ' skins'}</p><ul>${l.slice(0, 200).map(i => `<li style="--c:${(RAR[i.k] || RAR[0])[1]}"><button data-pick="${esc(i.id)}" aria-pressed="${picked.includes(i.id)}" ${d}><img alt="" src="${iconURL(i.s)}"><b>${esc(SKINS[i.s][1])}</b><span>${usd(i.v)}</span></button></li>`).join('')}</ul><p class="fine">If you win, these come back and the profit is paid on top in new skins. What is left over is paid in coins, and so is all of a profit below ${usd(cheapest())}, the cheapest skin there is.</p>`
          : `<p class="lead">You have no skins to bet yet. Win a round in a match, open a case, or bet coins.</p>`}`;
      const n = el.querySelector('ul'); if (n) n.scrollTop = top; const e = f && el.querySelector(f); if (e && !e.disabled) { e.focus({ preventScroll: true }); if (e.tagName === 'INPUT') e.setSelectionRange(9, 9); }
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const { mode: m, pick, coin } = b.dataset;
      if (m) mode = m; else if (pick) { if (picked.includes(pick)) picked = picked.filter(x => x !== pick); else if (picked.length >= MAX_SKINS) return toast('A bet holds up to ' + MAX_SKINS + ' skins'); else picked.push(pick); }
      else if (coin) coins = clamp(coin === 'half' ? Math.floor(coins / 2) : coin === 'double' ? coins * 2 : Shop.coins, MIN_COINS, Math.max(MIN_COINS, Math.min(MAX_COINS, Shop.coins))); else return;
      draw(); on();
    });
    el.addEventListener('input', e => { if (e.target.id !== 'stakecoins') return; const t = e.target.value.replace(/\D/g, '').slice(0, 7); if (t !== e.target.value) e.target.value = t; coins = Math.min(MAX_COINS, +t || 0); on(); });
    return { el, draw, get, why, label, worth: worthNow };
  }
  return { RATE, MAX_SKINS, MIN_COINS, rnd, value, dollars, text, skinWorth, split, take, pay, picker };
})();
