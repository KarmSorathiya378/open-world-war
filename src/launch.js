import { cargoIcons } from './cargo-icons.js'
import {
  Backpack,
  UserRound,
  Users,
  UsersRound,
  Compass,
  ArrowRight,
  Shield,
  Wind,
  Package,
  Check,
  Copy,
  Lock,
  Globe2,
  ChevronLeft,
  ShipWheel,
  Apple,
  Wrench,
  Swords,
} from 'lucide'
import { capacity, ration } from './crew.js'
import { arenaEndpoint } from './endpoint.js'
import { classes, guns, hull } from './game.js'

const icon = (def, n = 20) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def
    .map(
      ([tag, data]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(data)
          .map(([key, v]) => key + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')}</svg>`
const star = `<svg class="rose" viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="30" cy="30" r="20"/><circle cx="30" cy="30" r="23"/><path d="M12 12L48 48M12 48L48 12"/><path stroke-width="1" fill="#0a2c56" d="M30 0 36 24 60 30 36 36 30 60 24 36 0 30 24 24Z"/><path fill="currentColor" d="M30 1 36 24 30 30 59 30 36 36 30 30 30 59 24 36 30 30 1 30 24 24 30 30Z"/><circle cx="30" cy="30" r="4" fill="#132427"/></svg>`
const button = (cmd, txt, cls = '', disabled = false) =>
  `<button class="${cls}" data-command="${cmd}" ${disabled ? 'disabled' : ''}>${txt}</button>`
const mast = `<div class="mast">${star}<span>Open World <b>War</b></span></div>`
const selected = (on) => (on ? 'chosen' : '')
function engraving(i) {
  return `<svg class="elevation" viewBox="0 0 92 58" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
 ${i === 2 ? '<path d="M8 36V22L17 13 25 22V35M67 35V22L75 13 84 22V36M13 27H19M72 27H78M16 15V6L24 8 16 10"/>' : ''}
 ${i > 0 ? '<path d="M19 36V19L29 10 35 16M73 36V19L63 10 56 16M23 24V31H28V24ZM64 24V31H69V24Z"/>' : ''}
 <path d="M29 36V20L46 6L63 20V36M25 21L46 3L67 21M33 13V6H38V9M42 36V25H50V36M33 25H38V31H33ZM54 25H59V31H54Z"/>
 <circle cx="46" cy="17" r="3"/>
 <path d="M${19 - 5 * i} 36H${73 + 5 * i}V39H${19 - 5 * i}ZM25 39L17 44L21 53H15M35 39L30 50H34M67 39L75 44L71 53H77M57 39L62 50H58M9 54H83"/>
 </svg>`
}
const seatName = (s) =>
  ({ helm: 'Helm', walk: 'On foot', gun0: 'Crown gun', gun1: 'Starboard', gun2: 'Port gun' })[s]
export function stationPanel(which, p, crew, you, w, room) {
  const leader = crew[0] === you
  if (which === 'online' && w.lobby)
    return `<div class="manifest">${w.duel ? '<label>Crew duel · Roster locked</label>' : '<label>Invite code　 ' + room + '</label>' + button('copy', icon(Copy, 15) + ' Copy code')}${crew.map((u, i) => `<article><b>${i ? 'Member' : 'Leader'} ${u.id === you.id ? ' · You' : ' · Pilot ' + u.id}</b><span>${seatName(u.seat)}</span></article>`).join('')}
 <p>One house, shared supplies. The leader outfits the house. Any crew member can repair it or take a vacant station.</p>${button('leave', 'Leave crew', 'primary')}</div>`
  if (which === 'pantry')
    return `<article><strong>${icon(Apple)} Rations × ${p.food}</strong>${button('meal', p.boost ? 'Energized · ' + Math.ceil(p.boost) + 's' : 'Share a meal', '', !p.food || p.boost > 0)}</article><p>A meal gives the whole crew a 20% speed boost for one minute. Salvage crates contain food and ammunition.</p>
 ${['Timber', 'Metal', 'Gears'].map((n, i) => `<article><strong>${n}</strong><b>${p.stash[i]}</b></article>`).join('')}
 <p>Repair supplies · 18 timber and 8 metal</p>${button('repair', icon(Wrench) + ' Repair house', 'primary', (p.hp >= hull(p) && !p.wear.some(Boolean)) || p.stash[0] < 18 || p.stash[1] < 8)}`
  if (which === 'magazine') {
    const names = [...guns.map((g) => g.name), 'Field ration']

    const pack = w.crew ? you.pack : null
    const carried = pack
      ? `<label class="pack-label">${icon(Backpack)} Your field pack · ${pack.length} / ${capacity}</label>
    <div class="belt">${Array.from({ length: capacity }, (_, i) => {
      const id = pack[i]
      if (id === undefined)
        return '<div class="empty-slot"><kbd>' + (4 + i) + '</kbd> Empty pocket</div>'
      const s = p.weapons.indexOf(id)
      const unavailable =
        id === ration ? p.boost > 0 : s < 0 || p.reload[s] || p.ammo[s] >= guns[id].clip
      return `<div><strong><kbd>${4 + i}</kbd> ${cargoIcons[id]} ${names[id]}</strong>${button('equip ' + id, id === ration ? 'Share meal' : 'Reload', '', unavailable)}${button('stow ' + id, 'Return')}</div>`
    }).join('')}</div>`
      : ''
    return (
      carried +
      `<p>${pack ? 'Use 4 or 5 for a packed magazine or ration. ' : ''}Craft two magazines for 6 metal · ${p.stash[1]} available.</p>
    ${names
      .map((name, id) => {
        const s = p.weapons.indexOf(id),
          g = guns[id]
        const count = g ? p.reserve[id] : p.food
        return `<article><div><strong>${cargoIcons[id]} ${name}</strong><small>${count} ${g ? 'reserve · ' + (s < 0 ? 'Unmounted' : p.ammo[s] + ' / ' + g.clip + ' loaded') : 'in pantry'}</small></div><div>
      ${s < 0 ? '' : button('load ' + s, p.reload[s] ? 'Loading…' : 'Load', '', p.reload[s] || !count || p.ammo[s] >= g.clip)}
      ${g ? button('supply ' + id, 'Craft +' + 2 * g.clip, '', p.stash[1] < 6) : button('meal', 'Share meal', '', !count || p.boost)}
      ${pack ? button('take ' + id, 'Take ' + (g?.clip ?? 1), 'take', pack.length >= capacity || count < (g?.clip ?? 1)) : ''}
      </div></article>`
      })
      .join('')}`
    )
  }
  return ''
}
export function dispatchMenu(api) {
  const el = document.createElement('main')
  el.id = 'dispatch'
  document.body.append(el)
  let mode = 'solo',
    size = 0,
    roof = false,
    role = 'lead',
    access = 'private',
    key = '',
    pending = false,
    cache = '',
    error = '',
    saved = false,
    canBack = false,
    duelSetup = false,
    duelKey = ''
  const desktop = location.protocol === 'stonepine:'
  let host = 'ws://127.0.0.1:3000'
  try {
    host = localStorage.getItem('oww:arena') || host
  } catch {}
  const network = !(window.OWW_MAPS || location.protocol === 'file:')
  const tabs = (name, options, val) =>
    `<div class="deck-tabs">${options.map(([v, txt, ico]) => button(name + ' ' + v, (ico ? icon(ico, 17) : '') + txt, selected(v === val))).join('')}</div>`
  function render() {
    const c = classes[size],
      net = mode !== 'solo',
      arena = role === 'arena'
    let html = ''
    const { w, you } = api.state()
    if (w.lobby) {
      const l = w.lobby,
        leader = w.crew[0] === you,
        waiting = w.crew.length < 2 || w.crew.some((u) => !u.ready)
      html = `<label>${classes[w.actors[0].size].name}　 /　 ${l.open ? 'Open crew' : 'By invitation'}</label><h1>Assemble crew</h1>
   <div class="crewcode"><b>${l.code}</b>${button('copy', icon(Copy, 17) + ' Copy code')}</div>
   <div class="roster">${Array.from({ length: l.capacity }, (_, i) => {
     const u = w.crew[i]
     return `<article>${icon(i === 0 ? ShipWheel : UserRound, 24)} <span>${u ? (u.id === you.id ? 'You' : 'Pilot ' + u.id) + ' · ' + (i === 0 ? 'Leader' : 'Member') : 'Vacant berth'}</span><small>${u ? (u.ready ? 'Ready' : 'Waiting') : '—'}</small></article>`
   }).join('')}</div>
   <p>${w.crew.length < 2 ? 'Share this code with another pilot on the same server.' : 'Ready up to hunt eight rival houses or challenge another crew.'}</p>
   ${leader ? button('launch', 'Depart together ' + icon(ArrowRight), 'embark', waiting) + button('duels', icon(Swords) + ' Duel another crew', 'challenge', waiting) : button('ready', you.ready ? 'Cancel ready' : 'Ready up', 'embark')}`
      if (l.duelCode) {
        html = `<label>${c.name}　 /　 Crew duel</label><h1>Awaiting rival</h1>
        <p>Give this challenge code to the opposing leader. Your roster is locked until the challenge is cancelled.</p>
        <div class="crewcode"><b>${l.duelCode}</b>${button('copy', icon(Copy, 16) + ' Copy challenge')}</div>
        <p>Waiting for the other crew to accept. The battle starts five seconds after both crews connect.</p>
        ${leader ? button('cancel', 'Cancel challenge', 'challenge') : ''}`
      } else if (duelSetup && leader && !waiting) {
        html = `<label>${c.name}　 /　 ${w.crew.length} aboard</label><h1>Crew duel</h1>
        <p>Face one other house in Stonepine Valley. Destroy its hull to win. Each side brings its own house and supplies.</p>
        ${button('host', icon(Swords) + ' Create challenge', 'embark')}
        <label class="rival">Have a challenge code?</label>
        <div class="invite"><input aria-label="Challenge code" placeholder="D••••••" id="duel-key" maxlength="7" value="${duelKey}">${button('accept', 'Accept duel')}</div>
        ${button('roster', icon(ChevronLeft, 15) + ' Back to crew', 'quiet')}`
      }
      if (!duelSetup || l.duelCode || waiting || !leader)
        html += button('leave', icon(ChevronLeft, 15) + ' Leave crew', 'quiet')
    } else {
      html = `<label>01　 /　 Expedition</label>
    ${tabs(
      'mode',
      [
        ['solo', 'Solo', UserRound],
        ['duo', 'Duo', Users],
        ['team', 'Crew', UsersRound],
      ],
      mode,
    )}
    ${net ? tabs('role', [['lead', 'Leader'], ['member', 'Member'], ...(mode === 'team' ? [['arena', 'Rival houses']] : [])], role) : ''}
    <label>02　 /　 House size</label>
    <div class="class-list">${classes.map((h, i) => button('size ' + i, engraving(i) + `<div><strong>${h.name}</strong><small>${h.label}　·　${mode === 'duo' ? 2 : h.berths} berths</small></div><span class="seal">${i === size ? icon(Check, 14) : ''}</span>`, selected(i === size))).join('')}</div>
    ${
      net && role === 'lead'
        ? tabs(
            'access',
            [
              ['private', 'Invite only', Lock],
              ['open', 'Open crew', Globe2],
            ],
            access,
          )
        : ''
    }
    ${!net || role === 'lead' ? '<div class="loadout">' + button('classic', 'Classic siege', selected(!roof)) + button('roof', cargoIcons[6] + ' Roof gunner', selected(roof)) + '</div>' : ''}
    ${net && desktop ? '<label for="arena-address">Crew server</label><input id="arena-address" spellcheck="false" placeholder="wss://server.example" maxlength="240">' : ''}
    ${net && role !== 'lead' ? `<div class="invite"><input aria-label="Room code" placeholder="${arena ? 'Arena code' : 'Invite code'}" id="invite" maxlength="${arena ? 8 : 6}" value="${key}">${button('connect ' + (arena ? 'arena' : 'join'), arena ? 'Enter arena' : 'Join by code')}</div>` : ''}
    ${net && !network ? '<p>Run the full game on a server for online crews. This download supports solo play.</p>' : ''}
    ${!net ? button('start', (saved ? 'New expedition' : 'Start expedition') + icon(ArrowRight), 'embark') + (saved && !canBack ? button('resume', 'Continue saved expedition', 'quiet') : '') : arena ? '<p>Each pilot commands a separate house. Enter the same 4–8 character code to battle.</p>' : button('connect ' + (role === 'lead' ? 'create' : 'find'), (role === 'lead' ? 'Create crew' : 'Find open crew') + icon(ArrowRight), 'embark', pending || !network)}
    ${!net && !canBack ? '<div class="launch-tools">' + button('drill', 'Gunnery range', 'quiet') + button('import', 'Import solo save', 'quiet') + '</div>' : ''}
    ${canBack ? button('resume', icon(ChevronLeft, 15) + ' Back to game', 'quiet') : ''}`
    }
    el.innerHTML = `<div class="deck-side">${mast}<div class="deck-body">${html}</div><p id="connection" role="status"></p></div>
  <div class="landmark">${icon(Compass, 18)} Stonepine Valley</div>
  <div class="class-caption"><div class="ornament"><i></i>◆<i></i></div><h2>${c.name}</h2>
  <div>${icon(Shield, 17)} ${c.hull} hull <em></em>${icon(Wind, 18)} ${(10 * c.speed).toFixed(1)} m/s <em></em>${icon(Package, 17)} ${c.crates} crates</div></div>`
    const endpoint = document.getElementById('arena-address')
    if (endpoint) endpoint.value = host
    document.getElementById('connection').textContent =
      error || (pending && !w.lobby ? 'Connecting…' : '')
  }
  el.oninput = (e) => {
    if (e.target.id === 'arena-address') host = e.target.value
    if (e.target.id === 'duel-key') {
      duelKey = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
      e.target.value = duelKey
    }
    if (e.target.id === 'invite') {
      key = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
      e.target.value = key
    }
  }
  el.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b || b.disabled) return
    const [cmd, a] = b.dataset.command.split(' ')
    error = ''
    if (pending) return
    if (cmd === 'duels') duelSetup = true
    if (cmd === 'roster') duelSetup = false
    if (cmd === 'host' || cmd === 'cancel') return api.challenge(cmd)
    if (cmd === 'accept') {
      if (!/^D[A-F0-9]{6}$/.test(duelKey))
        error = 'Enter the seven-character challenge code beginning with D.'
      else return api.challenge(duelKey)
    }
    if (cmd === 'mode') {
      mode = a
      role = 'lead'
    }
    if (cmd === 'role') role = a
    if (cmd === 'access') access = a
    if (cmd === 'size') {
      size = +a
      api.preview(size, roof)
    }
    if (cmd === 'roof' || cmd === 'classic') {
      roof = cmd === 'roof'
      api.preview(size, roof)
    }
    if (cmd === 'drill') return api.drill(size, roof)
    if (cmd === 'import') return api.importSave()
    if (cmd === 'resume') return api.start()
    if (cmd === 'start') {
      if (saved && !confirm('Replace the saved solo expedition?')) return
      return api.start(size, roof)
    }
    if (cmd === 'connect') {
      if (desktop && !arenaEndpoint(host)) error = 'Enter a valid ws:// or wss:// server address.'
      else if (!network) error = 'Online play needs the Node server.'
      else if (
        (a === 'join' && key.length !== 6) ||
        (a === 'arena' && (key.length < 4 || key.length > 8))
      )
        error = 'Enter a valid room code.'
      else if (!pending) {
        pending = true
        if (desktop) {
          try {
            localStorage.setItem('oww:arena', host)
          } catch {}
        }
        api.connect(
          a === 'arena'
            ? { join: key, size }
            : { crew: { mode, size, roof, code: key, operation: a, visibility: access } },
          desktop ? arenaEndpoint(host) : undefined,
        )
      }
    }
    if (['copy', 'leave', 'launch', 'ready'].includes(cmd)) return api.command(cmd, b)
    render()
  }
  return {
    show(hasSave, back = false) {
      cache = ''
      duelSetup = false
      duelKey = ''
      saved = hasSave
      canBack = back
      size = api.state().p.size
      error = ''
      pending = false
      el.hidden = false
      document.body.classList.add('choosing')
      render()
    },
    hide() {
      el.hidden = true
      pending = false
      document.body.classList.remove('choosing')
    },
    get active() {
      return !el.hidden
    },
    lobby() {
      pending = false
      const { w, p } = api.state()
      size = p.size
      const k = JSON.stringify([w.crew, w.lobby])
      if (cache !== k) {
        cache = k
        error = ''
        if (w.lobby.duelCode || w.crew.some((u) => !u.ready) || w.crew.length < 2) duelSetup = false
        render()
      }
    },
    fail(msg) {
      pending = false
      error = msg
      render()
    },
  }
}
