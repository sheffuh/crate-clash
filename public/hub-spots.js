/* Small places in the hub: the case shop booth and the plaza benches. Also the shortest example of adding to the hub (see HUB.md). */
'use strict';
Hub.section('shop', {
  setup(p) { p.solid(0, 0, 5, 1.2, 1.1); p.solid(0, -2, 6.4, .3, 3.4); p.thing({ id: 'open', x: 0, z: 1.4, r: 2.6, label: 'Open the case shop', use: () => Shop.show() }); },
  /* still: drawn once and kept, so it costs almost nothing */
  still(p) { p.draw('box', 0, 1.7, -2, 6.4, 3.4, .3, '#2b3138'); p.draw('box', 0, .5, 0, 5, 1, 1.2, '#22272c'); p.draw('box', 0, 1.04, 0, 5.2, .1, 1.4, '#93d562', .5); p.draw('box', 0, 3.5, -.6, 7, .16, 3.4, '#1c2126'); },
  /* draw: every frame while it is close enough to see */
  draw(p, tm) { [0, 3, 6].forEach((c, i) => { const [x, z] = p.at((i - 1) * 1.7, -1.1); crateFar(x, 1.1, z, CRATES[c][2], .7); }); }
});
/* benches: sitting takes over the controls and the camera, and the others see you sit */
Hub.section('stage', {
  setup(p) {
    [45, 135, 225, 315].forEach((deg, i) => {
      const a = deg * Math.PI / 180, q = p.sub(Math.sin(a) * 15.5, Math.cos(a) * 15.5, a + Math.PI); q.solid(0, 0, 3, .8, .55); p['bench' + i] = q;
      q.thing({ id: 'bench' + i, x: 0, z: .9, r: 1.6, label: 'Sit down', use() {
        const me = Hub.me, seat = [-.9, 0, .9].find(x => !Hub.peers('sit').some(o => o.v && o.v[0] === i && o.v[1] === x)); if (seat === undefined) return toast('This bench is full');
        [me.x, me.z] = q.at(seat, .1); me.y = 0; me.ang = Hub.view.yaw = q.rot; me.vx = me.vz = 0; Hub.share('sit', [i, seat]);
        const up = () => Hub.release(m), m = Hub.take({ id: 'bench', exit: 'Stand up', move(me, inp) { if (inp.jump) up(); }, leave() { Hub.share('sit', null); [me.x, me.z] = q.at(seat, 1.2); } });
      } });
    });
  },
  still(p) { for (let i = 0; i < 4; i++) { const q = p['bench' + i]; q.draw('box', 0, .45, 0, 3, .12, .8, '#8a6440'); q.draw('box', 0, .85, -.36, 3, .5, .1, '#8a6440', 0, 0, -.15); for (const s of [-1, 1]) q.draw('box', s * 1.2, .2, 0, .14, .4, .7, '#22262b'); } }
});
Hub.wear('sit', { pose: () => ({ lift: .42, run: 0 }) });
