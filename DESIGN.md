# Blood Royale

A battle royale in Hell, in Blood (the language), in a browser. Thousands of demons fight. The dead
dissolve into blood their killers drink. Their dried bodies become voxels that pile into hills.

VORR, the Thirst, is our own god. No Warhammer names, symbols or quotes.

## Laws of the arena

1. **Blood is power.** It buys size, health, reach, rank and attacks: axe, blood wave, leap slam,
   aura, beacon. Growth is gradual, but crossing a rank is a violent moult, kept until death:
   Beast, Monster (6 blood), Devil (25), Tyrant (80), Horror (250), Titan (900), God.
2. **Killers share.** A victim's blood is split by damage dealt. Part of it is lost: 22% for the weak, up
   to 80% for titans.
3. **Power is seen.** From Horror a pillar of light marks you for the whole arena. The Eye in the sky stares
   at the leader.
4. **Power is hungry.** It burns away faster the more you have. Hiding starves you.
5. **Lost blood arms the weak.** It pays for relics, which appear far from titans and burn them:
   - Nail: flies to the leader and tears out blood, shared by whoever is near. A well-timed swing
     strikes it down, and one nail a minute is the most anybody suffers.
   - Maw: a jaw trap that only closes on the big.
   - Skull: a bomb that opens craters in the hills.
   - Horn: turns every demon around you on the leader.
6. **Godhood.** With 6666 blood, hold the altar for 66 seconds. Everyone is told and turned on you, and
   the sea of blood rises around the altar. Succeed: you enter the Hall and the world starts again.
   Only players can ascend.

7. **Beasts belong to nobody.** The last soul numbers of a world are beasts, so what kind each is follows from
   its number and is never sent. Behemoths are named from the seed the same way. A beast can't be a player, rank
   up or stand on the board, and 35% of its blood is lost.
8. **A steed is taken, not given.** Below 40% health it kneels, and the blow that breaks it never kills it. The
   rider moves; the steed is carried along at the rider's size. Both take 55% of a blow. Kill the steed and the
   rider falls, stunned.
9. **The new are left alone.** A player below Devil is overlooked by every mind it hasn't struck, takes 55 to 75%
   of a blow, and is born where prey is near and the strong are far. Behemoths don't climb out beside one. Over
   half of all souls are husks and grubs, which demons hardly bother with.
10. **The dead choose.** A player stays dead until they ask to rise. Until then they see through whoever drank
   them, or whoever they pick. The living only ever see for themselves, so nobody can scout.

## Parts

| folder | runs | what |
|---|---|---|
| `hell/` | everywhere | the simulation and the wire format. `caps: []`. A browser and a server must make the same ground from the same seed: `check.sh` compares them |
| `solo/` | browser, worker | the arena for one player |
| `host/` | natively | HTTP, WebSockets, threads, the Hall on disk |
| `view/` | browser, main thread | reads the wire, predicts, builds geometry and draw calls |
| `din/` | browser | the synthesiser |
| `docs/` | browser | HTML and a little JavaScript: WebGL2, sockets, input, audio |

Solo play runs `hell` in a worker of the same page. It speaks the same bytes as a server, so there is one
client and one protocol.

## The contract between `hell` and whoever runs it

```blood
World.new(seed: u64, souls: u64) -> World            // `souls` slots, all demons until players come
World.step(mut w)                                    // one tick, TICK = 1/30 s
World.join(mut w, name: str) -> Option<u32>          // takes over a weak demon; .None when full
World.leave(mut w, id: u32)                          // a mind takes it back
World.listen(mut w, mut v: Viewer, packet: [u8])     // one frame from a player or a watcher; bad ones are ignored
Viewer.new(id: u32) -> Viewer                        // what one connection has been told. NOBODY only watches
World.tell(w, mut v: Viewer, mut out: std.bytes.Bytes)   // appends one frame. `w` is only read, so
                                                     // different viewers can be told in parallel
World.ascent(mut w) -> Option<Ascent>                // once, when a player becomes a god
Hall.decode(text: str) -> Hall; Hall.encode(h) -> str; Hall.add(mut h, a: Ascent, when: u64)
World.show_hall(mut w, h: Hall)                      // the Hall new players are sent
```

Frames arrive whole and in order, so both ends remember what was last said of each demon and only changes
are sent. The tests hold the two memories equal, bit for bit. Change `VERSION` in `hell/wire.blood` and
`SPEAKS` in `docs/game.js` together whenever the words change.

Tell each viewer every second tick. Skipping a viewer whose socket is behind is always safe: `Viewer`
remembers what it still owes them.

A viewer has an `id`, the soul it plays, and an `eye`, the soul it sees through. `World.tell` centres everything on
the eye. Every soul is written down once a tick for all viewers, in `World.lines`.

`years SOULS MINUTES novice` plays beginners who only know the axe. At 2,500 souls their lives last about 25
seconds, and four in five reach Monster.

Drawing: ground is drawn nearest first so that what it hides is never shaded, small pieces of it are skipped by
how high they really are, noise comes from a 64-cube texture instead of sums, and shadows use the next coarser
model.

Scale reached: 2,500 souls in a tab, 10,000 souls with 1,000 players on a laptop server.
