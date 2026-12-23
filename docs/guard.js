// What comes from others, before the page believes it or shows it.

// Words of an arena or a room, as one plain line: nothing that hides, reverses or breaks the text around it.
export const plain = (s, most = 200) => String(s ?? '').slice(0, most).replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim()

// Whether this can be a frame of an arena. The longest true ones are far below a megabyte.
export const isFrame = d => d instanceof ArrayBuffer && d.byteLength < 1e6

// Somebody in the list of who is here. What the list itself says of people follows their names, so a name that looks like that is put in quotes.
export const called = (name, bits) => `${/[,(]/.test(name) ? `"${name}"` : name}${bits & 2 ? ' (you)' : ''}${bits & 1 ? ', owner' : ''}${bits & 4 ? ', watching' : ''}`

// The first so many of a list that somebody else wrote, if it is one.
export const some = (l, most) => Array.isArray(l) ? l.filter(x => x && typeof x !== 'number').slice(0, most) : []
