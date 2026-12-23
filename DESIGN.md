# Blood Royale

A battle royale in Hell, in Blood (the language), in a browser. Thousands of demons fight. The dead
dissolve into blood their killers drink. Their dried bodies become voxels that pile into hills.

VORR, the Thirst, is our own god. No Warhammer names, symbols or quotes.

## Laws of the arena

1. **Blood is power.** It buys size, health, reach, rank and attacks: the weapon's, blood wave, leap slam,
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
9. **The new are left alone.** A player below Devil is overlooked by every mind it hasn't struck, and below Horror by
   those two ranks above. At most two minds or so go for one player below Horror. A player takes 30% of a blow as a
   Beast and 70% as a Titan, heals 5% a second after 3.5 quiet ones and a little with every kill, rises with a fifth of the blood lost (24 at most), and is born where prey is near and the strong are far. Behemoths don't climb out beside one. Over
   half of all souls are husks and grubs, which demons hardly bother with.
10. **The dead choose.** A player stays dead until they ask to rise. Until then they see through whoever drank
   them, or whoever they pick. The living only ever see for themselves, so nobody can scout.

11. **A weapon is a table.** `hell/arms.blood` says how long, hard, wide and far each blow of each weapon is. The arena,
   the minds and the page's prediction all read it. A bow's arrows keep to the ground, so nobody aims up or down.
   The arm finds whoever is close by itself; it never turns the view, nor the way somebody runs.

## Parts

| folder | runs | what |
|---|---|---|
| `hell/` | everywhere | the simulation and the wire format. `caps: []`. A browser and a server must make the same ground from the same seed: `check.sh` compares them |
| `solo/` | browser, worker | the arena for one player |
| `host/` | natively | HTTP, WebSockets, threads, the Hall on disk |
| `view/` | browser, main thread | reads the wire, predicts, builds geometry and draw calls |
| `din/` | browser | the synthesiser |
| `docs/music.js` | browser | the score: four loops, all in E minor at 150 beats a minute, started on one clock so that bars fall together |
| `docs/ears.js` | browser | every other sound, and the way to the speaker: effects are pressed flat apart from the music, so a crowded fight doesn't push it down |
| `docs/` | browser | HTML and a little JavaScript: WebGL2, sockets, input, audio |

Solo play runs `hell` in a worker of the same page. It speaks the same bytes as a server, so there is one
client and one protocol.

## Company

`hell/room.blood` is who is in an arena, what they say, the password and the owner. A server and a browser that
hosts run the same one, so a rule holds in both or in neither. It never touches the world. Its words travel in
the same frames as the arena's: `M_CHAT` and `M_ROOM`.

- **In:** the first packet is the password (`P_KEY`) if there is one, then a name (`P_JOIN`) or a wish to watch
  (`P_WATCH`). One try every three seconds from one address.
- **Talk:** a line every second and a half each, with four to spare, and eight a second for the whole room, because a line
  costs as many copies as there are people. `hell/manners.blood` is the filter. Nothing is kept.
- **Owner:** in a room, whoever hosts it. On a server, whoever says the key.
- **Big company** (more than 32) isn't told of comings and goings, and only the owner gets the list of names.

## Thin lines

A phone's line that is a little too thin takes in all it is given and hands it over seconds later. So a page says the last tick
it has seen (`P_SEEN`), and `host/pace.blood` keeps a player from falling more than a quarter of a second behind their line's own
delay: smaller frames first, which means fewer far demons, then fewer frames, but never none until the line is dead. A page that never says it is told everything.
Whoever isn't heard for half a second lets go of all buttons.

## Blows that land

What a player sees is a round trip old. So a page turns and steps each blow towards whoever is in front (`View.help`); a player's
blow bites from 40 to 66% of the way through instead of at one instant; and it counts where its victim stood in the last ticks,
as far back as that page sees but never more than seven ticks (`World.recall`). A page tells its own blows from the arena's by
which of its packets the arena has heard, never by time. With 0.2 s of round trip, 77 of 100 blows at somebody right in front
land; before all this, 49 did. `landing` in `view/view_tests.blood` measures it.

## Who is who

A guise is 16 bits: weapon, skin, glow, horns, mask. A demon's follows from its number and the seed, so only players' are sent
(`M_GUISES`, `P_GUISE`). An arena that never sends any is an older one, and there everybody has an axe. The model holds every
weapon once; demons with the same one are drawn together, so nobody pays for five they don't carry.

## An empty arena

With nobody in, not even to watch, a server stops the world at once. After 20 seconds it starts a new one, runs that for 50
seconds of its time so that there is a war to come to, and rests until somebody comes. The Hall of Gods stays.

## Making way

`SIGUSR1` starts a countdown: `M_END` tells pages, and a line of chat tells those from before it. At the end players get close
code 4002, and the server exits. The page then waits until `arena.json` answers, reloads if the server handed it out, and goes
back in the way it was. Blood isn't carried over, only the Hall of Gods.

## Rooms

A server is also a meeting place (`host/rooms.blood`, `docs/rooms.js`). Lines of text go over `/rooms`:

| who | says | |
|---|---|---|
| host | `open` secret, name, most, souls, locked, listed, version | gets `room` and its code |
| host | `now` players; `bar` guest | keeps the list true; keeps somebody out |
| guest | `knock` code | gets `room` name, locked, version; the host gets `knock` and a number |
| both | `word` | passed to the other one unread: what WebRTC needs to connect them |

Then the two talk directly, over one ordered, reliable data channel that carries the same packets and frames as a
WebSocket. The meeting place can go away without ending a game. A code is a hash of a secret only the host has, so the host can
take it back after a broken line and nobody else can: another secret with the same code is refused, also for ten minutes after
the host is gone. The password never reaches the meeting place: the host checks it.

There is no relay for networks that refuse direct connections, because a relay would carry the whole game.

## Whom to believe

The arena works everything out by itself, and believes a player only about what they want, who they want to be, and how old the
arena is that they see. The page believes an arena no more: numbers are held in bounds where they are read (`view/view.blood`),
words are shown as one plain line (`docs/guard.js`), and the browser is told to run nothing but the page's own files
(`PAGE_RULES` in `host/http.blood`, and the same in `docs/index.html`). An arena's address is a stranger's as soon as somebody
sends a link.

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
Room.door(r, packet, known: bool) -> Door            // may they come in?
Room.hear(mut r, member, packet) -> bool             // talk and the owner's words. False: they should go
Room.tell(mut r, member, mut out)                    // appends what they haven't heard, after World.tell
World.ascent(mut w) -> Option<Ascent>                // once, when a player becomes a god
Hall.decode(text: str) -> Hall; Hall.encode(h) -> str; Hall.add(mut h, a: Ascent, when: u64)
World.show_hall(mut w, h: Hall)                      // the Hall new players are sent
```

Frames arrive whole and in order, so both ends remember what was last said of each demon and only changes
are sent. The tests hold the two memories equal, bit for bit. Change `VERSION` in `hell/wire.blood` and
`SPEAKS` in `docs/game.js` together whenever the words change.

Tell each viewer every second tick. Skipping a viewer whose socket is behind is always safe: `Viewer`
remembers what it still owes them.

A viewer has an `id`, the soul it plays, and an `eye`, the soul it sees through. Without a choice of its own it sees through a human before any demon. `World.tell` centres everything on
the eye. Every soul is written down once a tick for all viewers, in `World.lines`.

`years SOULS MINUTES novice careful|reckless|thumbs|helped [WEAPON]` plays beginners. At 4,000 souls a clumsy one with a phone's
help lives about a minute, and one in two becomes a Tyrant.

Drawing: ground is drawn nearest first so that what it hides is never shaded, small pieces of it are skipped by
how high they really are, noise comes from a 64-cube texture instead of sums, and shadows use the next coarser
model.

Scale reached: 2,500 souls in a tab, 10,000 souls with 1,000 players on a laptop server.
