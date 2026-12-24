// Who to be: six demons to start from, and everything about them to change. Kept in this browser.
export const ARMS = [
  ['Axe', 'Even and quick. The third blow splits.'],
  ['Greatsword', 'Slow and wide. Ends in a long thrust.'],
  ['Warhammer', 'Slowest. Dazes, throws, and breaks the ground.'],
  ['Halberd', 'Stings at the end of its reach, and hooks them in.'],
  ['Spine whip', 'Reaches farthest of all. Wounds go on bleeding, and the third lash drags them to you.'],
  ['Rib bow', 'Kills from far away, and is poor company up close.']
]
const HIDES = [['flesh', '#8a5b4c'], ['ash', '#2b2a2e'], ['bone', '#cbbd9d'], ['bile', '#7d9130'], ['drowned', '#3f6678'], ['bruise', '#6d3a86'], ['rust', '#a9562a'], ['gilded', '#b68a2c'], ['flayed', '#a01c17'], ['frost', '#aebfca']]
const GLOWS = [['ember', '#ff7a1c'], ['blood', '#ff1a12'], ['witchfire', '#3dff2a'], ['violet', '#a233ff'], ['ice', '#33a6ff'], ['gold', '#ffc62c'], ['pale', '#f1f1ff'], ['rose', '#ff3aa0']]
const HORNS = ['bull', 'ram', 'stag', 'goat', 'one', 'broken'], MASKS = ['bare', 'skull', 'hood', 'cage']
const RANKS = ['Beast', 'Monster', 'Devil', 'Tyrant', 'Horror', 'Titan', 'God']
// Name, then weapon, skin, glow, horns and mask.
const DEMONS = [
  ['Gorvash', 'the headsman', [0, 0, 0, 0, 0]], ['Malkreth', 'the cleaver', [1, 1, 1, 3, 3]], ['Old Anvil', 'the mourner', [2, 6, 0, 1, 1]],
  ['Sister Hook', 'the fisher of men', [3, 4, 4, 4, 0]], ['Vesh', 'the flenser', [4, 5, 3, 5, 0]], ['Ribsong', 'who never comes close', [5, 2, 2, 2, 2]]
]
const PARTS = [['Skin', HIDES, 1], ['Glow', GLOWS, 2], ['Horns', HORNS, 3], ['Face', MASKS, 4]]

export function dresser(box, { pack, mirror, done, back }) {
  const most = [ARMS.length, HIDES.length, GLOWS.length, HORNS.length, MASKS.length]
  const good = l => Array.isArray(l) && l.length === 5 && l.every((x, i) => Number.isInteger(x) && x >= 0 && x < most[i])
  let look = DEMONS[0][2].slice(), rank = 2, open = false
  // Whether they have said who they are. Before there was this question everybody was the first demon, so that one doesn't count.
  let chosen = !!localStorage.royaleChosen
  try { const kept = JSON.parse(localStorage.royaleLook ?? 'null'); if (good(kept)) { chosen ||= kept.some((x, i) => x !== look[i]); look = kept } } catch { }
  // Until then nothing is marked.
  let picked = chosen
  const make = (tag, cls, words) => { const e = document.createElement(tag); if (cls) e.className = cls; if (words) e.textContent = words; return e }
  const marks = []
  const press = (e, on, what) => { e.type = 'button'; e.onclick = () => { what(); picked = true; show() }; marks.push(() => e.setAttribute('aria-pressed', picked && on())); return e }

  const demons = make('div', 'demons')
  for (const [name, what, l] of DEMONS) {
    const e = press(make('button'), () => l.every((x, i) => x === look[i]), () => { look = l.slice() })
    e.append(make('b', '', name), make('span', '', what)); demons.append(e)
  }
  const arms = make('div', 'arms'), about = make('p', 'about')
  ARMS.forEach(([name], i) => arms.append(press(make('button', '', name), () => look[0] === i, () => { look[0] = i })))
  marks.push(() => { about.textContent = picked ? ARMS[look[0]][1] : 'Each fights in its own way. You can change your mind whenever you are dead.' })
  const parts = PARTS.map(([title, all, at]) => {
    const row = make('div', 'part'), set = make('div', 'set')
    all.forEach((one, i) => {
      const [name, colour] = [].concat(one), e = press(make('button', colour ? 'dot' : '', colour ? '' : name), () => look[at] === i, () => { look[at] = i })
      if (colour) { e.style.background = colour; e.title = name; e.ariaLabel = name }
      set.append(e)
    })
    set.role = 'group'; set.ariaLabel = title
    row.append(make('span', '', title), set); return row
  })
  const slide = make('input'), grown = make('span'), age = make('label', 'part')
  slide.type = 'range'; slide.max = 6; slide.value = rank; slide.oninput = () => { rank = +slide.value; show() }
  marks.push(() => { grown.textContent = RANKS[rank] })
  age.append(grown, slide)
  const row = make('div', 'row'), ok = make('button', 'main'), dice = make('button', '', 'surprise me'), out = make('button', '', 'back')
  ok.type = dice.type = out.type = 'button'
  ok.onclick = () => { chosen = true; localStorage.royaleChosen = 1; done() }; out.onclick = () => { picked = chosen; back() }
  dice.onclick = () => { look = most.map(n => Math.floor(Math.random() * n)); picked = true; show() }
  marks.push(() => { ok.disabled = !picked; ok.textContent = picked ? 'This one' : 'Pick a demon' })
  row.append(ok, dice, out)
  box.append(make('h2', '', 'Who are you?'), demons, make('h3', '', 'Weapon'), arms, about, make('h3', '', 'Looks'), ...parts, make('h3', '', 'What you may become'), age, row)

  function show() {
    if (picked) localStorage.royaleLook = JSON.stringify(look)
    for (const m of marks) m()
    const side = innerWidth > innerHeight
    if (open && picked) mirror(1, pack(look), rank, side ? .42 : 0, side ? -.06 : .4)
  }
  addEventListener('resize', () => { if (open) show() })
  show()
  return {
    get chosen() { return chosen }, leave() { (chosen ? ok : out).click() },
    get guise() { return pack(look) }, get arm() { return ARMS[look[0]][0] },
    get name() { return DEMONS.find(d => d[2].every((x, i) => x === look[i]))?.[0] ?? `${/^[aeiou]/i.test(HIDES[look[1]][0]) ? 'an' : 'a'} ${HIDES[look[1]][0]} demon` },
    open() { open = true; out.hidden = chosen; box.scrollTop = 0; show() }, close() { if (open) { open = false; mirror(0, 0, 0, 0, 0) } }
  }
}
