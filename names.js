/* Crate Clash names: strangers meet in the public hub, so the worst words are kept out of the names others see.
   It catches common spellings, not everything. An admin can remove a player who gets around it. */
'use strict';
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
const BAD = /n+i+g{2,}(e+r|a+|l+e+t)|f+a+g+(o+t|s*$)|k+i+k+e+s*$|^ch+i+n+k+s*$|tr+a+n+n+(y|i+e)|r+e+t+a+r+d|h+i+t+l+e+r|^n+a+z+i|^r+a+p+(i+s+t|e)|p+e+d+o+(ph|$)|c+u+n+t|k+y+s+$|w+e+t+b+a+c+k|^s+p+i+c+s*$/;
/* text up to 14 characters with nothing in it that could turn or hide other text */
module.exports = v => {
  const n = String(v == null ? '' : v).normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\p{M}{2,}/gu, '').trim().slice(0, 14).trim(), flat = [...n.normalize('NFD').toLowerCase()].map(c => LEET[c] || c).join('').replace(/[^a-z]/g, '');
  return !n || BAD.test(flat) ? 'Player' : n;
};
