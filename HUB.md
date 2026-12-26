# Adding to the central hub

The skin lobby is now a hub: a middle of 210 by 210 metres inside a wall (`Hub.INNER` from the centre), and a ring of streets
up to `Hub.SIZE` (`public/brooklyn.js`), joined by four gates (`Hub.GATES`). `public/hub.js` is the map and the tools, `public/showroom.js` walks
people around, and `public/hub-spots.js` is a short working example of everything below.

Put your part in its own file, `public/<part>.js`, and add its script tag to `index.html` **between `hub.js` and `showroom.js`**.
Code at the top of your file runs when the page loads. `Hub.me`, `Hub.view` and `Hub.share` need the player to be in the hub.

## Plots

| id | place | size (wide x deep) | for |
|---|---|---|---|
| `casino` | north | 52 x 46 | crash, roulette, blackjack, wheel |
| `poker` | beside the casino | 24 x 30 | poker |
| `court` | north east | 46 x 46 | basketball |
| `soccer` | south west, between the 1v1 arena and the lounge | 21 x 33 | street soccer. Keep it open to the sky: its camera looks in from above the south side |
| `range` | east | 46 x 52 | practice range |
| `park` | south east | 50 x 50 | ramps, open ground to ride on |
| `garage` | south | 52 x 46 | boards, cars, bikes, mounts, dragons |
| `lounge` | south west | 46 x 46 | beer pong at x below 2, chess at x above 2 |
| `duel` | west | 46 x 52 | 1v1 |
| `garden` | north west | 46 x 46 | pets at x below 0, vapes and bongs at x above 0 |
| `play` | south, beside the garage | 24 x 30 | start, join or watch a match |
| `stage` | middle | 24 x 24 | live case openings |
| `track` | outside the wall, west | 140 x 72 | race track |
| `trivia`, `shop` | booths on the plaza | 7 x 5 | daily trivia, case shop |

A ring road runs around the plaza, 35 to 47 from the middle (`Hub.ROAD`).
Every plot has its own space: `0,0` is its centre, `x` runs left to right, `+z` points at the entrance. One unit is a metre,
a person is about 1.8 tall. Until a section is added, the plot shows "Opening soon". Several files may add to one plot.

```js
Hub.section('lounge', {
  setup(p) { },        // once, when the page loads: walls and things to use
  still(p) { },        // drawn once and kept. Put everything that never moves here
  draw(p, tm) { },     // every frame while the camera is within `range` metres (62 unless you say so)
  words(p, tm) { },    // 2D text over the scene, within 40 metres
  step(p, dt) { },     // every frame, wherever the player is
  floor(p, x, z, y) { },    // height of the floor at x, z in the plot (ramps), or 0
  enter(p) { }, leave(p) { }   // the player walks in or out
});
```

`p` has:

- `p.draw(shape, x, y, z, w, h, d, colour, glow, turn, tilt, roll)`, shapes `box rbox ball cyl cone ring`; `y` is the middle
- `p.glow('beam', x, y, z, w, h, d, colour, strength)`: light, moving parts only
- `p.solid(x, z, w, d, height, fromY, turn)`: people bump into it, and can stand on it. Set `.off = true` on the result to open it
- `p.thing({ id, x, z, r, y, label, use, show })`: something to use. A button appears nearby, or press E
- `p.say(text, x, y, z, size, colour)`, `p.sub(x, z, turn)` for a smaller space such as one table, `p.at(x, z)` to world, `p.local(X, Z)` back

`Hub.world({ draw, step, words, floor(x, z, y) })` is for scenery that belongs to no plot, in world coordinates, and
`Hub.spots.id = [name, x, z, direction]` adds a place to the map. Every plot is on the map and the compass by itself, with the picture `ART[id]` from
`public/decor.js`. `Nav.to(id)` leads the player there, and a mode that leaves them walking or riding about sets `nav: true`.

## Taking over the camera and controls

```js
const m = Hub.take({
  move(me, input, dt) { },      // instead of walking. input: x, z (-1..1), jump, run, keys. Change me.x y z ang vx vz
  aim(me, view) { Gfx.cam.eye = [...]; Gfx.cam.at = [...]; },   // instead of the camera behind the player
  draw(tm) { }, words(tm) { }, hud: () => 'HTML',   // buttons in it with data-hub="deal" call click('deal', button)
  click(id, button) { }, key(code, down) { }, pointer(kind, e) { },   // return true to keep the event
  buttons: [{ id: 'fire', label: 'Fire', key: 'Space', press() { } }],   // Hub.held.fire is true while it is down. They work on phones
  pitch: [-1, 1], hideMe: true, bare: true, noStick: true, exit: 'Get off', noExit: true,
  covers: true,   // only if your own panel hides the whole hub: the hub is then not drawn behind it
  leave() { }   // always called at the end, also when the player leaves the hub. Give back your state here
});
Hub.release(m);
```

`Hub.ground(x, z, y)`, `Hub.collide({ x, y, z }, radius, height)` and `Hub.sight(from, to)` do floors, walls and lines of sight for
vehicles, balls and bullets. `Hub.sheet(title, html, click)` opens a panel. `Hub.onLeave(f)` runs when the player leaves the hub.

`Hub.button({ id, label, key: 'KeyG', press, show })` adds a button beside "My skins" for while people walk around. Taken keys:
WASD and arrows, Shift, Space, B, C, E, F, J, N, right click, M, O, P, Q, Y, Z, X, and from `emotes.js` G, H and the number keys (during a dap up, H, Space and any tap are the timed press; its timing and effects are in `dap-fx.js`). `Hub.mode` is set while the player is seated, riding or playing something.
`Hub.view.first` is true while the player looks out of their own eyes. Every `Hub.mode` is seen from outside, so a mode needs nothing for it, except one with `eyes: true`, which is always in first person. `jumps: true` lets people jump in a mode without its own `move`. A mode without its own `aim` can set `close: 2.5` to bring the camera that near.

To animate a whole body yourself, return `{ hide: true }` from `pose` and draw your own in `draw` (see `Hub.wear` below).

On a computer the mouse is locked to the camera while people walk and ride (`public/mouselook.js`). It is freed by itself in a mode with `pointer`,
`covers`, `noStick` or `data-hub` buttons in its `hud`, and while a sheet or dialog is open. Set `look: true` or `look: false` on a mode to decide yourself.
Escape opens the menu. Only in a mode that needs the cursor does it leave the mode, unless `noExit` is set. E leaves the other modes without `noExit`, unless their `key()` uses it. Such a mode sets `exitKey: false`, so its leave button doesn't say (E).

## Shooting

A click with nothing to use in front of the player fires what they hold (`public/shoot.js`), but not in a `Hub.mode`. It hurts nobody. `public/fight.js` sets `Shoot.rules` for a 1v1, which turns on damage to one person, ammo and aiming. `Shoot.ray(from, direction, max)` is the exact distance to a wall or the ground. Hits are decided on the shooter's page, so never pay out anything for them.

## Sharing with the others

There is no host and the server keeps nothing. Each person's page shares its own values:

- `Hub.share('pong', value)`: everyone sees it, also people who come later. `null` removes it. Under 700 characters if it changes
  often, never over 2600, and all parts of one person together stay under 6600. Use one key for each part.
- `Hub.peers('pong')`: everyone sharing that key, in the same order for all: `[{ id, me, a, n, v }]`, `a` is the person
- `Hub.lead('pong')`: the one of them who decides (deals, rolls, moves the ball). If they leave, the next one takes over
- `Hub.emit('goal', data)` and `Hub.on('goal', (data, person) => { })`: something that happens once. You do not hear your own
- Position, direction, speed and held skin are already shared. Do not send them again

Clocks differ between players, so send "started, 3 seconds long", not a time of day. **Check everything that others share**: it can be anything.

- `Hub.wear('ride', { draw(a, value, tm) { }, pose(a, value) { return { lift: .5, run: 0 }; } })` draws something with each person who shares
  that key. An optional `step(a, value, dt)` runs every frame for each of them, after they moved, for things that follow. `pose` can return `hide`, `lift`, `run`, `air`, `cheer`, `tilt`, `roll`, `empty` (no skin in hand),
  `sit` (1 on a chair, 2 astride, 3 driving) and `board` (standing sideways)
- `Hub.model('skateboard', (row, x, y, z, size, turn, glow) => { })` draws SKINS of a type that is not a gun, on stands, in hands and in openings

### The public hub

Everyone on the website shares one public hub (`Show.open` is true there), so think of a crowd of strangers:

- `Hub.people` and `Hub.peers` hold only the 24 closest people. What you share reaches people further away less often, up to 1.5 seconds late
- People who play something together must always see each other. Add your key, with an `x` in front, to `TOGETHER` in `open-hub.js`
- Only ten people have a stand. `a.s` is -1 there
- `a.hid` is set on people the player has hidden: do not draw them or show their name
- Do not interrupt everyone with a question or a message. Ask only people close by, and not often

## Coins and skins

`Shop.once(id, n)` pays something a single time, like an easter egg (`public/eggs.js`), and returns true that time. Its id starts with `o`, and `Shop.has(id)` tells whether it was paid.

`Shop.coins`, `Shop.earn(n)`, `Shop.spend(n)` (false if there are not enough), `Shop.buyCase(crate)`, and `Inventory.all()`, `.add(...)`, `.remove(id)`.

## Keep it smooth on phones

- Use `still` for what does not move, and few `ball`, `cyl` and `rbox`; `box` is by far the cheapest
- Guns and crates have many triangles. All of one kind are one draw call, so ten rifles cost no more calls than one. `Armory.row(...)` makes one to keep and `Armory.show(row)` draws it this frame; `row.fine = false` draws a rough copy for a few metres away, and `row.flat` leaves out its shadow. Check `Hub.near(x, z, 25)` and `Hub.inView(x, z, radius)` for small things
- Heights up to 45 are allowed for flying
- Everything together should stay under 400,000 triangles and 250 draw calls with ten people. `node test/speed.js crowd` counts it. Each shape name in sight is one draw call, colours are free
- Bodies, pets and rides get simpler with distance and in crowds: `a.lod` is 0 near, 1 for simpler shapes and 2 for a plain body. `Gfx.crowd` people are drawn in full. `Gfx.plain(f)` makes the rough model that rides get at the back (`Items.plain`)

## Light and looks

- `Gfx.light(x, y, z, colour, reach, strength)` is a lamp that lights the ground, walls and people. Inside `still` it stays on. Only the nearest few count at a time
- `Gfx.cam.sky = { zen, hor, glow, light, amb, stars, night }` sets the sky and the light of an open place, `Gfx.cam.sun` where the sun is. Set `sky` to null for rooms
- `'box@brick'` and `'cyl@grass'` are shapes with a surface. The surfaces are in `MATS` in `public/gfx.js`
- A glow below zero, about -1, makes leaves and grass move in the wind. A glow above .15 shines softly around itself on the High level
- `Gfx.sign(text, x, y, z, turn, height, colour, widest)` writes in the world, behind walls that are in front of it
- `Gfx.ease(k)` is the share to move towards a goal this frame, the same speed at any frame rate. Use it instead of a fixed number in `lerp`

## Scenery, surfaces and the time of day

- `'box@brick'` is a box with a brick surface; `cyl@` works too. Surfaces: grass, tar, tile, brick, water, wood, leaf, glass (its glow counts only at night), sand, stone.
- `Props` (props.js) draws ready-made things inside a `still`: `tree(x, z, size, kind)`, `bush`, `flower`, `tuft`, `lamp`, `car(frame, colour)`. These take world coordinates, so turn yours with `p.at(x, z)`.
- `Props.board(text, x, y, z, turn, height, colour, widest, half thickness)` puts words on a board. Call it every frame. There is room for 64 different texts in the whole game.
- `Props.squares(size)` keeps scattered scenery in squares and draws only those in view.
- A glow below zero makes a part sway in the wind. Each new shape name costs a draw call, so change the colour rather than the shape.
- `Hub.hour = 0..1` holds the time of day still (0 noon, .5 sunset, .72 midnight), and `null` lets it run. `Hub.quiet = true` takes the traffic off the avenue; tests use both.
- `Decor` (decor.js) builds walls and decorations: `wall`, `half` (a half wall with plants), `hedge`, `column`, `bench`, `planter`, `cabinet`, and `frame(F, picture, x, y, z, width)` for something on the +z side of a wall. The picture is `'wide'` or `'tall'` for an advert that is chosen by itself, `'wide:casino'` for a certain one, or a number for a real skin in a glass case (`displays.js`). Each leaves itself out when it would touch a wall, a road or a thing people use; `Decor.skipped` lists those. All small pictures cost one draw together, and all adverts one more. `column` is a glass tower with two skins. Its place is after all sections, so it sees what they built.
- After adding anything solid, run `node test/decor.js`. It walks and drives to every section.
- The floor of every plot is drawn in `public/hub.js`, with its top at .04. Give it the colour you want there, and keep carpets and markings above that height. Two floors at one height flicker: `node test/floors.js` finds them.
- Keep new solids out of `Hub.PATHS` and the gate roads. `Hub.lawn(x, z, pad)` is true on open grass.

## Adverts

- A new place gets its advert in `ADS` in `public/adverts.js`: a slogan, colours, a background from `BACK` and a scene for its photo. Its name comes from the map. `node test/decor.js` fails when a plot has none
- `Gfx.snap(width, height, { eye, at, base }, draw)` takes a photo of 3D models with nothing behind them, on a canvas. Never call it while a frame is being drawn; use a timeout
- They are painted on each player's computer in the first seconds in the hub, so they cost no traffic. Boards are dark until then

## Rides, items and the button bar

- `public/items.js` explains how to add cases with things that are not weapon skins, `public/riding.js` how to make something that can be ridden or flown
- `public/smoke-hub.js` is the vapes, the bongs and their lounge. A `pose` with `hand` from 0 to 1 raises the arm on the +x side to the mouth. When several parts pose the same person, their poses are combined and `hide` wins
- `Hub.button` adds a button beside My skins while walking. R (get on or off) and T (the ride switcher) are taken by rides. A button with an empty label is a key only
- `Hub.wear('ride', ...)` in `garage.js` draws whatever people ride. A person on a ride has `a.rd`, its key
- `public/play.js` is the match hall. People who watch a match have `v` and no `j` in their presence; `G.watch` is set on their page and `G.S.me` is empty, so a minigame must draw without it. One that shows a single player's view uses `S.me || S.eye || S.A[0]` and goes in `FOLLOW` in `main.js`
- `public/menu.js` is the menu with rides and settings. `Menu.tab` adds a tab. Anything that turns the view by mouse or finger multiplies by `Settings.look(byTouch)` or `Settings.aim(byTouch, zoom)`, and `Settings.up` for up and down

## Characters

- `drawChar(x, y, z, turn, colour, look, tm, state, scale)` in `public/body.js` draws a person. `state` takes the poses above, plus `show`, `hold` (1 a gun in one hand, 2 in both), `aim` (how far up they point it), `punch`, `both`, `bib` (a team colour) and `far: true`, which draws only six boxes for people in the distance. With `hold` it returns the right hand as a matrix: pass that to `Hub.carry(person, hand)` or `heldGun` in `armory.js`, so what they hold goes wherever the hand goes. Never place a held gun by the person's position. Pass `item` (the kind of weapon) as well, so that the hands close round it, and `point: [turn, tilt]` or `put: H => matrix` when it isn't drawn straight along the arm
- `public/hands.js` makes the hands, in six poses. Its top explains their space. Draw one with `Body.hand(M, side, pose, look, ci, tm)`, or both on a weapon anywhere with `Body.holding(type, W, { main, off, look, ci, tm })`, where `W` is the matrix the weapon is drawn with; both return the wrists. `GRIPS` in `armory.js` says where and how each model is held: a new weapon needs a row there. `Body.glove`, if it is set, draws the hands of a look with gloves. `smoothSkin` in the same file wraps one smooth skin round a list of rounded sticks, for any soft shape
- `public/fingers.js` moves the fingers of people within about eight meters: a palm and fifteen joints instead of one shape. A gesture is seven numbers or a name from `Fingers.NAMES`. `Fingers.mood` picks them for `drawChar`; an emote gives its own in `FINGERS` (emotes.js), as `[left, right]`. Further away a hand is one plain shape, `b.paw`
- A limb in `body.js` is a `flesh` shape at its real size, from joint to joint. `HIP`, `LEG`, `ARM` and `SH` say where the joints are: a leg is straight when the hips are at `HIP`. Anything drawn beside a hand at a fixed height has to follow them
- Pass `id: a` in `state`, any object that stays with that person, whenever the same person is drawn every frame. `Motion` in `body.js` then blends between poses, times the steps by the ground covered and adds the lean and the landing. Leave it out for pictures and crowds. A new pose belongs in the list of numbers in `drawChar`, and its state in the key next to it. `node test/motion.js` measures that nothing jumps
- `look` is shared as `h`. It is one whole number, or text such as `1234.567` for someone who changed their body: before the dot what is worn, after it skin, head shape, pattern and its colour. Never do sums with it: `Body.read(look)` takes it apart, `Body.wear` changes what is worn and `Body.shaped` the body. The worn number holds hat, hair, clothes, accessory, glasses, cape, sneakers, backpack and gloves. It is larger than 32 bits, so make it with `Body.pack`, not with `>>`. Put a number from another player through `cleanLook` before drawing it
- To add something to wear, add it to the **end** of `HAIR`, `FITS`, `EXTRAS`, `EYES`, `CAPES`, `KICKS` or `BAGS` (up to 63 each), then to a case in `public/wardrobe.js`. An outfit's `mask` goes on the head. Cloth below the hips follows the legs: name it in `HANG` or `SPLIT`, and give its size in `DROPS`, so it never clips. Capes near the camera move by themselves (`flow` in `public/body.js`) for anyone drawn with an `id`; only the cape's own shape is needed. `node test/capes.js` checks them. Looks are shared by their place in those lists, so never reorder them
- Gloves are rows of `SKINS` in `public/skins.js` with the rarity of a knife and a type from `GLOVES`. `isGlove(row)` tells them apart, and `Items.part(key)` finds one by its saved name. `Body.GLOVES` is filled in their order in `SKINS`, and looks are shared by that place, so a new pair goes after every other pair. `public/gloves.js` holds the shapes and draws them wherever `Body.hand` draws a hand. `node test/gloves.js` checks them
- Every different shape costs draw calls. Nine people who each wear seven different things add about 150 in a frame, so reuse the shapes that are there

## Buildings (public/buildings.js)

- `house(id, F, w, d, o)` puts a building on a frame `F` with its doorway at +z: walls, roof, windows, ceiling and lamps. With the id of a plot it uses the plot's own entrance sign
- What stands inside goes into the building with `Decor` (it notices by itself) or `stand(h, ...)`. What hangs from the ceiling goes into `o.inside`, which never casts shadows
- An inside is only drawn when it can be seen (`h.open`). `still`, `draw` and `words` of a section on that plot follow by themselves. A section on an open plot names its building: `house: 'cloud'`. Check your own `Hub.world` drawing with `Hub.unseen(x, y, z)`, and skip it when `Hub.indoors && Hub.indoors.shut`
- Ceilings are 6.6 to 10 high. Keep doorways clear: `node test/decor.js` checks them, the camera indoors and the roofs
- Skins, head shapes, patterns and their colours are in `SKINTONES`, `HEADS`, `PRINTS` and `PAINTS`, also only added to at the end. Patterns are painted onto any head from `FORMS`, so a new shape gets all of them
- `colour` tells players apart, so use it, not the skin, for rings, marks and names
