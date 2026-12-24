# BLOOD ROYALE

A battle royale in Hell for one player or hundreds, in the browser, written in [Blood](https://github.com/anomalyco/blood).

**[Play it: cleto.dev/bloodroyale](https://cleto.dev/bloodroyale/)**

![A devil with a greatsword cuts down a demon, takes a burning steed, and turns into a winged Titan](docs/demo.webp)

You are a small demon among thousands. Whoever you kill dissolves, and their blood flows into you. You get redder, bigger and stronger. Their dried body crumbles into voxels that stay: after an hour the battlefield is hills of the dead.

Blood buys ranks, and ranks can't be lost except by dying:

| Rank | Blood | What you become |
|---|---|---|
| Beast | 0 | a weapon and a bad temper |
| Monster | 6 | horns, spines, an edge on the weapon |
| Devil | 25 | a tail; the weapon throws **waves of blood** (right click) |
| Tyrant | 80 | armour and a crown; you **leap and slam** (E) |
| Horror | 250 | a mouth in the chest, an aura that burns; a pillar of light tells everyone where you are |
| Titan | 900 | wings, five waves at once |
| God | 6,666 | hold the altar for 66 seconds while the sea rises and all of Hell comes for you |

A god ends the world. Their name goes in the arena's Hall of Gods, and a new world begins.

## Who you are

Pick one of six demons, or make your own: weapon, skin, glow, horns and mask. Your browser remembers it. You can change while you are dead or paused, and it counts from your next life. Looks change nothing in a fight. Weapons do:

| Weapon | Three blows in a row | |
|---|---|---|
| Axe | cut, backhand, chop | even and quick |
| Greatsword | two wide sweeps, a long thrust | slow |
| Warhammer | smash, uppercut, and the ground breaks | slowest; dazes and throws |
| Halberd | thrust, sweep, and a hook that pulls them in | hurts most at the end of its reach |
| Spine whip | two lashes, and one that drags them to you | reaches farthest; wounds go on bleeding |
| Rib bow | an arrow, another, then three | weak, from very far away |

Each also has a blow for when you are in the air. Demons nobody plays carry all six and wear every look, as often as each other. The first time you join, the page asks who you are.

## Beasts

They roam, hunt and fight everyone, and their blood is worth having.

| Beast | How often | |
|---|---|---|
| Husk, Grub | everywhere, in nests | weak. A husk hardly bites and a grub only crawls away. Start here |
| Gorehound | common | small, fast, leaps at you |
| Nightmare | common | a burning steed. Beat it down and it kneels: press R and **ride it** |
| Bloat | common | spits, and bursts when it dies |
| Widow | rare | spins webs that hold you |
| Colossus, Wyrm, Queen | a few in the whole arena | **behemoths**, each with a name, a health bar and its own way of killing you |

New arrivals are born near a nest and away from the strong. Demons and beasts take little notice of you until you hit them or become a Devil, and no more than a few go for one player at a time. Blows hurt players less, above all small ones, and a few quiet seconds begin to heal you. Whoever dies rises with a little of the blood they had. Other players are under no such orders.

A steed grows to fit its rider. It is faster than you are, tramples what is in the way, and Shift makes it charge. Others can kill it under you, which throws you to the ground. Demons ride too.

A behemoth's death is shared like any other, so bring friends, or let the crowd wear it down.

## Why the strong don't just win

- Everyone who drew blood shares the kill in proportion. Part of a great demon's blood is lost.
- Blood burns faster the more you hold, and four times faster if you hide.
- Demons hunt the strongest and gang up.
- Lost blood returns as **relics**, far from the strong, for the weak only. A **nail** hunts the leader (swing as it lands to strike it down). A **maw** bites only the big. A **skull** explodes. A **horn** turns a mob on the leader.
- Every few minutes the sea of blood rises and drives everyone onto high ground.

## Play

There are four ways to play, all from [the page](https://cleto.dev/bloodroyale/):

| | Runs in | Good for |
|---|---|---|
| **Descend** | the public arena at [bloodroyale.cleto.dev](https://bloodroyale.cleto.dev), or your browser if it can't be reached | hundreds, day and night |
| **Play alone** | your browser | you alone |
| **Open a room** | your browser, for as long as the tab is open | you and some friends: you get a link to send them |
| **Join** another server | somebody's machine | whoever is there |

A room can have a password and a limit on players, and can be left out of the public list. Players connect to its host directly, so they can find out each other's internet addresses, and a few networks don't allow it. Rooms need a server to list them and introduce people: a page handed out by a server uses that server. **Watch** shows you either one without taking part, and you can join in whenever you like.

When you die you see the arena through whoever drank you. Click, or press A and D, to watch other players, the strongest demons and the behemoths. Press Space to rise again.

WASD to run, mouse to look, click to swing (keep clicking for the second and third blow; swing in the air to spin), right click for a wave, E to slam, Shift to dash, Space to jump, Q for a relic, R to ride or get off. Your demon turns and steps towards whoever is in front of it. Five kills in a row send you into a frenzy. Phones and gamepads work too. On a phone the view follows whoever you fight, and turns when you run to one side.

Enter opens the chat when others are around. Nothing said is kept. A basic filter stars out foul words, and foul names become Nameless. Whoever owns the arena can throw people out from the menu, and they stay out for ten minutes.

## Host an arena

Needs Blood 0.0.19 and `wasm-ld` (package `lld`). It builds and passes its tests with 0.0.21 as well.

```sh
./build.sh                                               # the page
blood build royale.host.main --release -o bloodroyale    # the server
./bloodroyale --name "My Hell"                           # http://127.0.0.1:8666, this machine only
```

| Flag | Default | |
|---|---|---|
| `--open` | off | listen on every network interface, not just this machine |
| `--port` | 8666 | |
| `--souls` | 3000 | demons and players together, up to 20000 |
| `--players` | 200 | the most players and watchers at once |
| `--upload` | no limit | the most to send, in Mbit/s. Near it players are sent less, then new ones are turned away |
| `--password` | none | whoever joins must know it |
| `--owner` | made up at each start | the owner's key. Say `/owner KEY` in the arena's chat to be able to throw people out |
| `--rooms` | 200 | how many rooms in other people's browsers to list and introduce people to. 0 for none |
| `--notice` | 60 | seconds of warning before it makes way for a new version |
| `--hall` | hall.txt | where the gods are remembered |
| `--docs` | docs | the page to serve |

Put the password and the key in `ROYALE_PASSWORD` and `ROYALE_OWNER` instead if others use the machine: they can read a command line.

To update it without cutting anybody off, send it `SIGUSR1`. Players see a countdown, then the server ends, and their pages wait for the new one and go back in. With nobody in, it ends at once. Whatever runs it should start the new version within two minutes.

Behind a proxy on the same machine (Caddy, nginx, a tunnel) it tells visitors apart by the last address in `X-Forwarded-For`, so the proxy must add the visitor's. Caddy and `cloudflared` do. nginx needs `proxy_set_header X-Forwarded-For $remote_addr;`.

To let friends in without opening a port or paying for anything, put a tunnel in front:

```sh
cloudflared tunnel --url http://127.0.0.1:8666
```

It prints an address like `https://some-words.trycloudflare.com`. Send that: it serves the page and the arena. Anyone who knows the address can join, so close the tunnel when you're done.

To appear in another server's list, tell it where you are every minute or two. Your arena needs a public name and HTTPS:

```sh
while :; do curl -s "https://their.server/announce?at=your.server"; sleep 60; done
```

To give a page hosted elsewhere, like on GitHub Pages, a server for its rooms, put the server's name in `royale-home` at the top of `docs/index.html`.

Upload is the limit, not the machine. Measured on a laptop (i9-13950HX), with everybody getting 15 updates a second:

| Players | Souls | Average tick, of 33 ms | Upload |
|---|---|---|---|
| 50 | 3,000 | 3 ms | 2.7 MB/s |
| 300 | 6,000 | 7 ms | 17 MB/s |
| 1,000 | 10,000 | 12 ms | 58 MB/s |

A home line with 50 Mbit/s of upload carries about 100 players. The players were simulated, on the same machine.

## How it works

| Folder | |
|---|---|
| `hell/` | the arena: ground, combat, minds, beasts, relics, the sea, the Hall, and the wire format. Same code in the server and the browser |
| `host/` | the server: HTTP, WebSockets, 30 ticks a second, and the list of rooms |
| `solo/` | the arena as WebAssembly, in a worker: for one player, or for a room |
| `view/` | what you see: decoding, prediction, particles, the voxel models of demons and beasts, camera and shaders |
| `din/` | every sound but the music, synthesised when the page loads |
| `docs/` | the page: a few hundred lines of JavaScript that hand Blood's numbers to WebGL, Web Audio and the network |
| `tools/wire/`, `tools/bytes.mjs` | measure what players are sent |
| `tools/years/` | runs an arena for hours in seconds, to balance it |

No models and no textures: everything you see, and every sound but the music, is made by the code. The four pieces of music in `docs/music/` were made with Google's Lyria 4, then cut into loops that `docs/music.js` moves between. `./check.sh` runs the tests.
