/* Crate Clash skins, crates and prices. Load after armory.js and before games.js. */
'use strict';
/* rarity: name, colour. Index 4 is knives only */
const RAR = [['Mil-spec', '#4b69ff'], ['Restricted', '#8847ff'], ['Classified', '#d32ce6'], ['Covert', '#eb4b4b'], ['Knife', '#ffcf40']], KNIFE = 4;
/* odds of the four gun rarities once a drop is not a knife, and what each is worth before wear and crate.
   Prices follow rarity: wear and crate only move a skin inside its own band, so the cheapest skin of one rarity is always worth
   more than the dearest of the rarity below. Keep it that way when changing BASE, WEAR, KNIFE_WEAR or the crate multipliers */
const ODDS = [.55, .275, .125, .05], BASE = [[16, 24], [37, 46], [64, 78], [110, 125], [155, 175]];
const WEAR = [['Battle-worn', .92], ['Field-used', .97], ['Lightly worn', 1], ['Factory fresh', 1.08]], KNIFE_WEAR = [.95, .98, 1, 1.08];
/* name, price multiplier (guns only), shell colour, stencil colour, shell pattern, third colour. Cheapest first: "Rising" goes through them in order */
const CRATES = [
  ['Alley', .92, '#5d6844', '#e6dfcc', 0, '#000000'], ['Arcade', .94, '#34546f', '#f0a030', 10, '#16202a'], ['Canopy', .96, '#3f5a30', '#a3a066', 1, '#1f2a18'], ['Frost', .98, '#8fa9b8', '#e8f2f6', 1, '#4a6a80'],
  ['Neon', 1, '#1a1838', '#e044c8', 8, '#48e6f0'], ['Inferno', 1.03, '#a8300f', '#f2a024', 7, '#ffd070'], ['Dragon', 1.05, '#0f4a38', '#d8a830', 9, '#ffe08a'], ['Vault', 1.08, '#74262a', '#e8c878', 6, '#3a1014']
];
/* type, name, colour 1, colour 2, pattern (listed in armory.js), colour 3, rarity, crates it is in.
   Saved inventories find a skin by type and name, so never rename one; two skins may not share colours 1 and 2 */
const SKINS = [
  ['pistol', 'Gravel', '#6f716c', '#8f918a', 0, '#3a3b38', 0, '01'], ['smg', 'Desert Drab', '#a58a5e', '#7a6340', 1, '#c9b58c', 0, '05'], ['rifle', 'Timberline', '#4f5a3a', '#7b7a52', 1, '#2b3022', 0, '02'], ['shotgun', 'Rust Belt', '#7a4a30', '#a86a3c', 5, '#4a4642', 0, '05'], ['sniper', 'Pine Digital', '#46573f', '#6f7f5c', 2, '#232b22', 0, '26'], ['pistol', 'Gunmetal', '#4a5058', '#6b737d', 4, '#1d2024', 0, '37'],
  ['carbine', 'Cobalt Hex', '#1d4fa8', '#4f9ae8', 4, '#0b1626', 1, '13'], ['smg', 'Hazard Line', '#e0a318', '#17181a', 7, '#2a2210', 1, '05'], ['shotgun', 'Midnight Tiger', '#24407e', '#0d1018', 7, '#5f86d8', 1, '47'], ['handcannon', 'Jungle Mesh', '#3f7a3a', '#9ab84a', 4, '#14200f', 1, '26'], ['sniper', 'Red Grid', '#a32626', '#d9584a', 4, '#160a0a', 1, '07'],
  ['rifle', 'Violet Damascus', '#3a1f66', '#a583e0', 6, '#d04fc0', 2, '47'], ['smg', 'Neon Circuit', '#141a33', '#e044c8', 8, '#48e6f0', 2, '14'], ['shotgun', 'Amber Storm', '#d98718', '#4a2408', 6, '#ffd070', 2, '05'], ['sniper', 'Arctic Camo', '#c9d3d8', '#7f98a6', 1, '#3f5563', 2, '23'],
  ['rifle', 'Ember Scale', '#8c1410', '#f07818', 9, '#ffc850', 3, '05'], ['sniper', 'Koi Current', '#123a5c', '#e2491c', 11, '#0a1420', 3, '36'], ['carbine', 'White Protocol', '#e6e8ea', '#f07a1c', 10, '#15171a', 3, '13'], ['handcannon', 'Crimson Gild', '#8c1020', '#e8b848', 6, '#f0d080', 3, '57'],
  ['karambit', 'Solar Fade', '#ffc02a', '#e8306a', 3, '#6a28d0', 4, '15'], ['knife', 'Glacier Hardened', '#2a62d8', '#58b8e8', 5, '#d8a848', 4, '03'], ['sniper', 'Golden Wyrm', '#0f4a38', '#d89a20', 9, '#ffe08a', 3, '67'],
  /* mil-spec */
  ['revolver', 'Old Penny', '#7d4c2e', '#b0764a', 0, '#4a2c1a', 0, '05'], ['carbine', 'Sandbar', '#b09a6c', '#8d7a54', 2, '#d6c598', 0, '1'], ['smg', 'Grey Static', '#7c8084', '#4c5054', 2, '#a8acb0', 0, '14'], ['handcannon', 'Moss Wash', '#5f6e44', '#87935f', 0, '#38422a', 0, '26'], ['rifle', 'Snowdrift', '#c2ccd2', '#9aa8b2', 1, '#717f8a', 0, '3'], ['revolver', 'Icebreaker', '#8eb2c6', '#c0d6e0', 4, '#46606e', 0, '3'],
  ['pistol', 'Pixel Dusk', '#4a3a6e', '#76629c', 2, '#241c38', 0, '14'], ['shotgun', 'Night Shift', '#2c3240', '#4c5668', 10, '#8a94a6', 0, '47'], ['carbine', 'Cinder', '#54403a', '#8a4a34', 1, '#2a2220', 0, '5'], ['smg', 'Pond Scale', '#2e5a52', '#5a8a74', 9, '#1a302c', 0, '6'], ['handcannon', 'Bank Grey', '#5a5f66', '#7f858d', 10, '#30343a', 0, '7'], ['sniper', 'Oxblood', '#5a2226', '#7c3438', 0, '#341216', 0, '67'],
  /* restricted */
  ['revolver', 'Arcade Panel', '#e4b024', '#c03050', 10, '#202a5c', 1, '1'], ['rifle', 'Vine Tiger', '#4c7a34', '#182414', 7, '#a8c860', 1, '2'], ['shotgun', 'Leafcutter', '#6a8a2c', '#32481a', 9, '#c8d468', 1, '26'], ['pistol', 'Hoarfrost', '#a8d0e4', '#5a90b8', 6, '#e8f6fc', 1, '3'], ['rifle', 'Data Stream', '#10283a', '#38d0a0', 8, '#d8f060', 1, '14'],
  ['smg', 'Purple Haze', '#5c2a90', '#a04ac0', 1, '#2c1450', 1, '4'], ['revolver', 'Hot Coal', '#2a1614', '#e0481c', 5, '#ffb040', 1, '5'], ['carbine', 'Jade Weave', '#1f7a5c', '#58c09a', 4, '#0c2c22', 1, '6'], ['handcannon', 'Safe Cracker', '#3c4654', '#c8a050', 10, '#161a20', 1, '7'],
  /* classified */
  ['revolver', 'Lucky Seven', '#b81c34', '#f0ece4', 10, '#1a1a20', 2, '01'], ['carbine', 'Canopy King', '#2c5a28', '#c8a834', 7, '#e8e0a0', 2, '2'], ['pistol', 'Blizzard Fade', '#e0f0f8', '#5aa8e0', 3, '#3048a8', 2, '3'], ['handcannon', 'Synthwave', '#ff8a3c', '#e8389c', 3, '#4a20a8', 2, '4'], ['smg', 'Magma Vein', '#3a1210', '#ff6a1c', 6, '#ffd050', 2, '5'],
  ['shotgun', 'Lotus Pond', '#1c5a50', '#e87aa0', 11, '#0c2420', 2, '6'], ['rifle', 'Serpent Coil', '#1c6a30', '#c8d83c', 9, '#0c2810', 2, '26'], ['revolver', 'Bullion', '#c89a30', '#8a6418', 6, '#fff0b0', 2, '7'],
  /* covert */
  ['smg', 'Back Street King', '#1c1c24', '#e8c030', 7, '#e84030', 3, '01'], ['rifle', 'Apex Hunter', '#d86a14', '#1c1410', 7, '#f0e0b0', 3, '2'], ['handcannon', 'Emerald Case', '#1a8a4c', '#48d088', 5, '#d8c060', 3, '26'], ['carbine', 'Polar Light', '#48f0c0', '#4878f0', 3, '#8a30e0', 3, '3'], ['pistol', 'Overclock', '#0c1420', '#40f0ff', 8, '#ff40a0', 3, '4'], ['sniper', 'Night Drive', '#ff4a8a', '#7a30e0', 3, '#182060', 3, '4'], ['revolver', 'Royal Flush', '#f0e8d8', '#c01c30', 11, '#181418', 3, '7'],
  /* knives */
  ['karambit', 'Night Tiger', '#e86a18', '#14100e', 7, '#ffd090', 4, '26'], ['karambit', 'Ruby Vein', '#b80c28', '#5a0414', 6, '#ff5a70', 4, '57'], ['knife', 'Scarlet Lattice', '#c02030', '#781018', 4, '#120608', 4, '15'], ['knife', 'Jade Damascus', '#0f8a60', '#6ae0b0', 6, '#e0fff0', 4, '26'],
  ['butterfly', 'Violet Fade', '#ff9a30', '#d838b0', 3, '#5a24d8', 4, '14'], ['butterfly', 'Blue Steel', '#1c48b0', '#70b0f0', 5, '#8a6ad0', 4, '03'], ['butterfly', 'Gold Scale', '#a87010', '#f0c850', 9, '#fff0b8', 4, '7'],
  ['bowie', 'Ember Damascus', '#401410', '#f0601c', 6, '#ffd060', 4, '05'], ['bowie', 'Forest Phantom', '#3c5030', '#6e7c48', 1, '#1a2416', 4, '02'], ['bowie', 'Aurora', '#50f0a0', '#3890f0', 3, '#9030e0', 4, '34'],
  ['dagger', 'Polar Fade', '#f0f8ff', '#60c0f0', 3, '#2850c0', 4, '3'], ['dagger', 'Short Circuit', '#101830', '#f040d0', 8, '#50f0f0', 4, '14'], ['dagger', 'Imperial Koi', '#14406a', '#f05020', 11, '#081018', 4, '67'],
  /* gem knives, one of each gem for each kind of knife. In no crate, so they never turn up in a match: only the knife cases in the shop have them.
     Their names start with the gem's name in GEMS. These are the rubies */
  ['karambit', 'Ruby Karambit', '#b80016', '#ff2436', 12, '#4a0010', 4, ''], ['butterfly', 'Ruby Butterfly', '#bc001a', '#ff283c', 12, '#4c0014', 4, ''], ['bowie', 'Ruby Bowie', '#b40014', '#ff2032', 12, '#46000e', 4, ''],
  ['dagger', 'Ruby Dagger', '#ba001e', '#ff2a40', 12, '#4a0016', 4, ''], ['knife', 'Ruby Bayonet', '#b60018', '#ff2638', 12, '#480010', 4, ''],
  /* sapphire and emerald knives, each from a knife case of their own */
  ['karambit', 'Sapphire Karambit', '#0a2cb4', '#3c86ff', 12, '#020a40', 4, ''], ['butterfly', 'Sapphire Butterfly', '#0c2eb6', '#3a84fd', 12, '#020a40', 4, ''], ['bowie', 'Sapphire Bowie', '#0e30b8', '#3882fb', 12, '#020a40', 4, ''], ['dagger', 'Sapphire Dagger', '#1032ba', '#3680f9', 12, '#020a40', 4, ''], ['knife', 'Sapphire Bayonet', '#1234bc', '#347ef7', 12, '#020a40', 4, ''],
  ['karambit', 'Emerald Karambit', '#04752f', '#22d86a', 12, '#012410', 4, ''], ['butterfly', 'Emerald Butterfly', '#067731', '#20d668', 12, '#012410', 4, ''], ['bowie', 'Emerald Bowie', '#087933', '#1ed466', 12, '#012410', 4, ''], ['dagger', 'Emerald Dagger', '#0a7b35', '#1cd264', 12, '#012410', 4, ''], ['knife', 'Emerald Bayonet', '#0c7d37', '#1ad062', 12, '#012410', 4, '']
];
for (const s of SKINS) finish(s[2], s[3], s[4], s[5]);
/* POOLS[crate][rarity] = the skins inside */
const POOLS = CRATES.map((_, c) => RAR.map((_, k) => SKINS.map((_, i) => i).filter(i => SKINS[i][6] === k && SKINS[i][7].includes(c))));
/* Gem knives: one opening in two hundred of their own case, so they are worth thousands. What each gem is worth before wear.
   isGem, gemOf and baseOf take a row of SKINS; baseOf is what any skin is worth before wear and crate */
const GEMS = { Ruby: [2200, 2800], Sapphire: [2500, 3100], Emerald: [2800, 3400] }, BLADES = ['karambit', 'butterfly', 'bowie', 'dagger', 'knife'];
const isGem = s => s[6] === KNIFE && !s[7] && BLADES.includes(s[0]), gemOf = s => isGem(s) ? s[1].split(' ')[0] : '', baseOf = s => isGem(s) ? GEMS[gemOf(s)] : BASE[s[6]];
/* Rubies were worth $280 to $320 at first. One saved back then gets its new value here, at the same place in the range. Anything else is returned as it is */
const GEM_KEYS = new Map(SKINS.filter(isGem).map(s => [s[0] + '/' + s[1], GEMS[gemOf(s)]]));
function regem(i) { const b = GEM_KEYS.get(i.key), w = KNIFE_WEAR[i.w] || 1; return !b || i.v >= 1000 ? i : { ...i, v: Math.round(lerp(b[0], b[1], clamp((i.v / w - 280) / 40, 0, 1)) * w * 100) / 100 }; }
/* The comeback rule: a knife is worth about $165, more than any gun but less than a leader usually holds late in a match, so winning
   one brings a trailing player back into it without settling the match. The chance that a round has a knife in it grows from the
   first round to the last, and is the same for any number of players */
const knifeChance = (rd, R, n) => 1 - Math.pow(1 - lerp(.1, .25, R > 1 ? Math.min(1, rd / (R - 1)) : 1), 1 / Math.max(1, n));
/* one opened skin: s skin, k rarity, w wear, v dollars. r: seeded random numbers, c: crate, knife: chance of a knife */
function roll(r, c, knife) {
  let k = 0; if (r() < knife) k = KNIFE; else { let q = r(); while (k < 3 && q > ODDS[k]) q -= ODDS[k++]; }
  const p = POOLS[c][k], s = p[r() * p.length | 0], w = Math.min(3, r() * 4 | 0), b = BASE[k], v = lerp(b[0], b[1], r()) * (k === KNIFE ? KNIFE_WEAR[w] : WEAR[w][1] * CRATES[c][1]);
  return { s, k, w, v: Math.round(v * 100) / 100 };
}
/* The knife cases, sold only in the shop: a knife one time in twenty, and otherwise the cheapest skin in the game. Each has the 15 regular
   knives and one gem of its own. They are the exclusive cases: their prices are set here, above every other case, and do not follow from what
   comes out as the others' do. gem is the part of all openings that are a gem knife; it is included in knife.
   kind: like a row of CRATES. tint: edge, dark and lighter colour of the case's banner in the shop */
const KNIFE_CASES = [
  { id: 'knives', name: 'Knife', stone: 'Ruby', price: 1500, kind: ['Knife', 1, '#8a0016', '#ffcf40', 12, '#16040a'], tint: ['#d9a92e', '#2a0a10', '#4a0a18'] },
  { id: 'sapphire', name: 'Sapphire knife', stone: 'Sapphire', price: 1600, kind: ['Sapphire knife', 1, '#0c2f9c', '#dbe8ff', 12, '#030a24'], tint: ['#6f9dff', '#081230', '#10245c'] },
  { id: 'emerald', name: 'Emerald knife', stone: 'Emerald', price: 1700, kind: ['Emerald knife', 1, '#06602c', '#ffcf40', 12, '#02180b'], tint: ['#35c877', '#04190e', '#0a3a20'] }
].map(c => ({
  ...c, knife: .05, gem: .005, cheap: SKINS.findIndex(s => s[1] === 'Gravel'),
  knives: SKINS.map((_, i) => i).filter(i => SKINS[i][6] === KNIFE && BLADES.includes(SKINS[i][0]) && !isGem(SKINS[i])), gems: SKINS.map((_, i) => i).filter(i => gemOf(SKINS[i]) === c.stone),
  roll(r) {
    const q = r(), k = q < this.knife ? KNIFE : 0, l = q < this.gem ? this.gems : k ? this.knives : [this.cheap], s = l[r() * l.length | 0], w = Math.min(3, r() * 4 | 0), b = baseOf(SKINS[s]);
    return { s, k, w, v: Math.round(lerp(b[0], b[1], r()) * (k ? KNIFE_WEAR[w] : WEAR[w][1] * CRATES[0][1]) * 100) / 100 };
  },
  /* what one opening is worth on average, in dollars */
  mean() { const mid = b => (b[0] + b[1]) / 2, avg = l => l.reduce((a, b) => a + b, 0) / l.length, kw = avg(KNIFE_WEAR); return (1 - this.knife) * mid(BASE[0]) * avg(WEAR.map(w => w[1])) * CRATES[0][1] + ((this.knife - this.gem) * mid(BASE[KNIFE]) + this.gem * mid(GEMS[this.stone])) * kw; }
}));
const knifeCase = id => KNIFE_CASES.find(c => c.id === id) || null;
