import { aloft, climbing, ring } from './deck.js'
import { cargoIcons } from './cargo-icons.js'
import {
  Settings,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Lock,
  Volume2,
  VolumeX,
  Users,
  Sun,
  Sunrise,
  Moon,
  CloudRain,
  CloudFog,
  Snowflake,
  CloudRainWind,
  CloudSun,
  Clock,
  MapPin,
  Hammer,
  X,
  Shield,
  Footprints,
  Cog,
  Maximize,
  Keyboard,
  House,
  Sunset,
  ArrowUp,
  Store,
  Coins,
  Anvil,
  ShieldPlus,
  Magnet,
  Flower2,
  Wrench,
  Timer,
  Flame,
  Target,
  PackageOpen,
  Trees,
  Layers,
  Check,
  ShoppingBasket,
} from 'lucide'
import {
  parts,
  materials,
  guns,
  mounts,
  decor,
  prices,
  hull,
  classes,
  reloadTime,
  powerFor,
} from './game'
import { nearby, slotFor } from './crew'
import { stationPanel } from './launch'
import { ShipWheel, Backpack, Apple } from 'lucide'
import { goods, merchants, gold, unavailable } from './trade.js'
import { dayModes, weatherModes, describeClimate } from './climate.js'
import './market.css'
import { biomeAt, regions, distance, clamp, marketNear, heading } from './land.js'
import { villages } from './routes.js'
import { bakeMap, radar, pickVillage, atlasPanel, metres } from './atlas.js'
import './atlas.css'
import './ui.css'
import './deck.css'
import { available } from './dispatch.js'
import { sensitivities } from './save.js'
import { journal, paintPanel } from './journal.js'
import './journal.css'
import './field.css'
const $ = (id) => document.getElementById(id)
const ic = (data, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${data
    .map(
      ([tag, attr]) =>
        `<${tag} ${Object.entries(attr)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ')}/>`,
    )
    .join('')}</svg>`
const emblem = `<svg class="crest" viewBox="0 0 64 64" fill="currentColor"><path fill="#142125" d="M3 8L32 3l29 5v27L32 61 3 35Z"/><path fill-rule="evenodd" d="M2 6 32 1l30 5v30L32 63 2 36Zm4 3v25l26 23 26-23V9L32 5Z"/><path d="M11 28 32 10l8 7v-5h6v10l7 6-3 4-18-15-18 15zm7 3 14-11 14 11v8L32 51 18 39Z"/><path fill="#142125" d="M26 31h5v5h-5zm7 0h5v5h-5zm-7 7h5v5h-5zm7 0h5v5h-5z"/></svg>`
// The field badge mirrors the goggles, ear cups and scarf on the crew model.
const pilotMark = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
<circle cx="32" cy="32" r="30" fill="#172428" stroke="#c9a76e" stroke-width="1.4"/>
<circle cx="32" cy="32" r="26" stroke="#857759" stroke-width=".8" stroke-dasharray="1 3"/>
<path d="M15 32v-5C15 6 49 6 49 27v5l-5 10H20z" fill="#79593d" stroke="#dcb782" stroke-width="1.5"/>
<path d="M26 14l-2 10m14-10l2 10M17 26h30" stroke="#cdac73" stroke-width="1.6"/>
<rect x="11" y="27" width="7" height="13" rx="3" fill="#c79458"/><rect x="46" y="27" width="7" height="13" rx="3" fill="#c79458"/>
<path d="M19 40l13-5 13 5-2 9-11 6-11-6z" fill="#b55333" stroke="#e3ae77" stroke-width="1.3"/>
<path d="m21 42 15 7m7-7-10 4" stroke="#753421" stroke-width="2"/>
<g stroke="#f7d498" stroke-width="2.4" fill="#14272b"><circle cx="24" cy="31" r="7.2"/><circle cx="40" cy="31" r="7.2"/></g>
<path d="m21 31 4-4m12 4 4-4" stroke="#b5d4c6" stroke-width="2"/></svg>`
const resources = [
  '<svg viewBox="0 0 28 26"><g stroke="#452e1d"><path fill="#bc783c" d="M2 15 14 8l6 6-12 9ZM12 17l10-8 5 7-10 8Z"/><path fill="#d79854" d="M5 9 18 2q6 1 5 7l-12 8Z"/><g fill="#efbb71"><circle cx="6" cy="19" r="4.5"/><circle cx="15" cy="20" r="4"/><circle cx="9" cy="12" r="4.5"/></g><path fill="none" d="m12 9 8-5M6 17q-3 3 1 4m8-3q-3 2 1 4M9 10q-3 3 1 4"/></g></svg>',
  '<svg viewBox="0 0 28 26"><path fill="#748995" stroke="#24343e" d="m1 14 15-8 10 3 1 7-16 8-10-4Z"/><path fill="#c9dae2" d="m2 14 8 3 15-8-8-3Z"/><path fill="#9db0ba" stroke="#384353" d="m5 9 13-7 7 2 1 6-14 7-9-3Z"/><path fill="#eaf6ff" d="m5 9 7 2 13-7-7-2Z"/><path fill="#758794" d="m12 11 13-7 1 6-14 7Z"/></svg>',
  ic(Cog, 24),
]
function stock(values) {
  return values
    .map((n, i) =>
      n ? `<span title="${['Timber', 'Metal', 'Gears'][i]}">${resources[i]} ${n}</span>` : '',
    )
    .join('')
}
function art(i) {
  const paths = [
    '<path d="m18 19 11-7h24l5 7h29v8H59l-9 8H21L4 29V17h12zM65 17v12h5V17zm19-2h10v16H84zM26 7h18v4H26zM14 32h10l-3 7H10zm35 0h7l6 7H51z"/><circle cx="34" cy="24" r="9" fill="#384042"/><circle cx="34" cy="24" r="6"/><path d="M8 20h9v3H8zm0 5h9v3H8z" fill="#384042"/>',
    '<path d="M2 14h14l3 3h18v-4h13l5 7h37v3H55v2h37v3H55v2h37v3H53l-5 4H28l-7-7H7L2 32zm25-3h16v4H27zm38 7h4v17h-4zm20 0h5v17h-5z"/><path fill="#384042" d="M29 19h4v12h-4zm7 0h4v12h-4zm7 0h4v12h-4z"/>',
    '<path d="m6 22 55-17 13 2 8 23-53 13-14-3z"/><path fill="#384042" d="m66 8 9 3 6 18-9-2zM17 26l44-12 1 3-44 12zm4 7 43-12 1 3-43 12z"/><path d="m73 6 10-3 10 3-5 5-12 3zm6 11 11-3 8 2-5 6-11 3z"/>',
    '<path d="M4 21h13l9-9h34l7 6h29v4H55v3h41v4H67l-7 4H29l-14-5-11 2zM22 32h9l-7 7H14zM36 5h20v5H36Z"/>',
  ]
  return `<svg viewBox="0 0 100 48" fill="currentColor" class="gun">${paths[i]}</svg>`
}
const hints = [
  ['WASD', 'Drive'],
  ['X', 'Brake'],
  ['Shift', 'Boost'],
  ['Space', 'Sit down'],
  ['RMB', 'Orbit'],
  ['C', 'Gun sight'],
  ['LMB', 'Fire'],
]
const controls = [
  ['F', 'Leave or take helm'],
  ['V', 'Change view'],
  ['E', 'Use nearby station'],
  ['I / P', 'Lodge chest / pantry'],
  ['W S / ↑ ↓', 'Drive forward / reverse'],
  ['A D / ← →', 'Turn the house'],
  ['X', 'Brake and center steering'],
  ['J', 'Courier journal'],
  ['Shift', 'Long stride / sprint'],
  ['Space', 'Jump on foot / fold at helm'],
  ['Ctrl', 'Crouch on foot'],
  ['Alt', 'Walk slowly / sidestep at helm'],
  ['4 / 5', 'Use a field pack item'],
  ['Tab', 'Capture / release mouse'],
  ['Z', 'Center camera'],
  ['W / S', 'Climb / descend ladder'],
  ['Left click', 'Fire at the pointer'],
  ['Right drag', 'Orbit / aim the camera'],
  ['Scroll', 'Zoom in or out'],
  ['C', 'Switch to gun sight'],
  ['1 / 2 / 3', 'Select mount'],
  ['R', 'Reload weapon'],
  ['B', 'Workshop'],
  ['T', 'Trade at a market'],
  ['Y', 'Hold to view nearby stalls'],
  ['M', 'Expand terrain map'],
  ['H', 'Hide or show HUD'],
  ['Q', 'Sight gyro / swap shoulder'],
  ['G', 'Reset gunnery range'],
  ['F3', 'Performance readings'],
  ['Esc', 'Settings / resume'],
]
export function makeUI(api) {
  const hud = $('hud'),
    map = bakeMap()
  hud.innerHTML = `<div class="fade"></div>
 <section class="mast in-game">${emblem}<span id="location">Stonepine Valley</span><small><span id="mode"></span><span id="conditions"></span></small></section>
 <section id="nav"><div id="ticks"></div><div id="bearing"></div><div id="waypoint" hidden>${ic(ArrowUp, 17)}<span></span></div></section>
 <section class="utils"><div class="stock" id="resources"></div><button data-do="online" id="online" title="Multiplayer" aria-label="Multiplayer">${ic(Users)}</button><button data-do="settings" title="Settings and controls (Esc)" aria-label="Settings">${ic(Settings, 22)}</button></section>
 <section class="lowerleft"><button id="radar" data-do="map" title="Valley map (M)"><canvas id="mini" width="368" height="368"></canvas><b id="north">N</b><kbd>M</kbd></button>
 <div id="condition"><div class="line">${ic(Shield, 18)}<strong>Hull integrity</strong><span id="hp"></span></div><div class="bar"><div id="health"></div></div>
 <div class="motion"><span id="state"></span><span id="speed"></span></div></div></section>
 <section class="arsenal"><div id="practice-hint" hidden>Right-drag to aim · Click to fire · Q gyro · G reset · C sight</div><div id="title"></div><div id="slots"></div></section>
 <section id="pilot-status" hidden><div class="badge">${pilotMark}</div><div class="identity"><small id="pilot-deck"></small><strong id="pilot-action"></strong><div class="pace"><i></i></div></div></section>
 <div id="field-belt" hidden></div><div id="prompts"></div><section class="stations"><button data-do="view">${ic(ShipWheel, 17)} <span id="station-view">Wheelhouse</span><kbd>V</kbd></button><button data-do="walk">${ic(Footprints, 16)} <span id="station-walk">Walk inside</span><kbd>F</kbd></button><button data-do="magazine" title="Lodge chest (I)" aria-label="Lodge chest">${ic(Backpack, 17)}</button><button data-do="pantry" title="Pantry (P)" aria-label="Pantry">${ic(Apple, 17)}</button></section><section class="actions"><div class="hints">${hints.map(([k, v]) => `<div><span ${k === 'Space' ? 'id="sit"' : ''}>${v}</span><kbd>${k}</kbd></div>`).join('')}</div>
 <button data-do="workshop" class="primary">${ic(Hammer)} Workshop <kbd>B</kbd></button></section>
 <section id="versus" hidden><span id="rival"></span><div><i id="rival-hp"></i></div></section><div id="countdown" hidden></div>
 <button id="market-key" title="Trade here · Hold Y in chase view to see the stalls" data-do="market" hidden>${ic(Store, 19)}<span></span><kbd>T</kbd></button>
 <button id="journal-key" data-do="journal" title="Courier journal">${ic(BookOpen, 18)}<span>Deliveries</span><kbd>J</kbd></button>
 <div id="storage-warning" role="alert" hidden>Saving unavailable · Check local storage</div>
 <div id="visit">Click a stall to trade　 ·　 Release <kbd>Y</kbd> to return</div>
 <div id="markers"></div><div id="toast"></div><div id="reticle"><svg aria-hidden="true" width="210" height="58" viewBox="-105 -29 210 58">
  <path d="M-98 0H-24M24 0H98M0-27V-18M0 18V27M-78 -4V4M-60 -7V7M-42 -4V4M42 -4V4M60 -7V7M78 -4V4" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <circle id="reload-ring" r="18" fill="none" stroke="#ffc352" stroke-width="2.5" pathLength="1" transform="rotate(-90)" stroke-dasharray="0 1"/>
  </svg></div><div id="hurt"></div>`
  document.body.insertAdjacentHTML('beforeend', '<div id="overlay" hidden></div>')
  const overlay = $('overlay')
  const icons = {
    done: ic(Check, 16),
    cargo: ic(PackageOpen, 20),
    coins: ic(Coins, 18),
    pin: ic(MapPin, 18),
    left: ic(ChevronLeft, 19),
    right: ic(ChevronRight, 19),
    lock: ic(Lock, 14),
  }
  let waypoint,
    tracked = -1,
    route = 0,
    angle = 0.63,
    pilotAngle = 0.58,
    panel = '',
    tab = 0,
    selected = 0,
    cache = '',
    nextToast = 0,
    merchant = 0,
    lastReceipt = '',
    prevSlots = '',
    prevKey = '',
    prevStock = '',
    prevState = ''
  function toast(msg) {
    $('toast').textContent = msg
    nextToast = performance.now() + 2600
    $('toast').className = 'on'
  }
  function open(which = '') {
    if (which === 'market' && !marketNear(api.state().p)) return
    const { p, w } = api.state()
    if (which === 'journal') {
      if (!available(w)) return toast('Deliveries are available on expeditions')
      route = p.job >= 0 ? p.job : (villages.find((v) => !p.delivered.includes(v.id))?.id ?? 0)
    }
    if (which === 'workshop' && tab === 4) selected = p.paint
    lastReceipt = ''
    panel = which
    hud.inert = !!panel
    overlay.hidden = !panel
    overlay.innerHTML = ''
    api.pause(!!panel)
    cache = ''
    if (panel) render()
  }
  function render() {
    const old = overlay.firstElementChild
    const scroll = old?.scrollTop ?? 0
    const focus = document.activeElement
    const wasInside = overlay.contains(focus)
    const key = focus?.dataset?.do ?? focus?.dataset?.command
    renderPanel()
    const current = overlay.firstElementChild
    if (!current) return
    current.scrollTop = scroll
    if (wasInside || !old) {
      const buttons = [...current.querySelectorAll('button:enabled')]
      const match = key && buttons.find((el) => (el.dataset.do ?? el.dataset.command) === key)
      ;(match || buttons[0])?.focus({ preventScroll: true })
    }
  }
  function renderPanel() {
    const { p, w, settings, room, crew, you } = api.state()
    const maxHP = hull(p)
    const captain = !w.lobby || crew[0] === you
    let title = '',
      label = 'Stonepine Valley',
      html = ''
    const button = (a, text, extra = '') => `<button data-do="${a}" ${extra}>${text}</button>`
    if (panel === 'market') {
      const m = marketNear(p)
      if (!m) {
        open()
        return
      }
      const who = merchants[merchant],
        allowed = !w.lobby || crew[0] === you
      const parts = [
        ShieldPlus,
        Magnet,
        Flower2,
        Wrench,
        Timer,
        Flame,
        Target,
        PackageOpen,
        ShoppingBasket,
        Trees,
        Layers,
        Cog,
      ]
      const sellerImage = window.OWW_MAPS?.guild ?? './guild.jpg'
      overlay.innerHTML = `<div class="bazaar" role="dialog" aria-label="${m.name} Market">
        <div class="portrait"><img src="${sellerImage}" style="left:-${merchant * 100}%" alt=""><div><label>${who.job}</label><h2>${who.name}</h2><p>“${who.quote}”</p></div></div>
        <div class="shop-body">
        <header><div><label>${ic(Store, 15)} Stonepine Trading Co.</label><h1>${m.name} Market</h1></div>
        <div class="wallet" title="Crowns">${ic(Coins, 23)} ${gold(p)}</div>${button('close', ic(X, 21), 'aria-label="Close market"')}</header>
        <nav>${merchants.map((v, i) => button('seller ' + i, ic([Hammer, Anvil, Apple][i], 18) + v.job, i === merchant ? 'aria-pressed="true"' : '')).join('')}</nav>
        <div class="wares">${goods
          .map((item, i) => {
            if (item.merchant !== merchant) return ''
            const reason = unavailable(p, item, hull(p)),
              locked = reason || !allowed
            const buy =
              reason === 'Owned'
                ? ic(Check, 16) + ' Owned'
                : reason === 'Intact'
                  ? reason
                  : ic(Coins, 17) + ' ' + item.price
            return `<article><div class="etch">${ic(parts[i], 28)}</div><div><strong>${item.name}</strong><small>${item.detail} ${reason.startsWith('Need') ? reason + ' crowns.' : ''}</small></div>
          ${button('trade ' + item.id, buy, `aria-label="Buy ${item.name} for ${item.price} crowns" title="${reason || (!allowed ? 'Leader only' : 'Buy ' + item.name)}" ${locked ? 'disabled' : ''}`)}
          </article>`
          })
          .join('')}</div>
        <footer role="status" class="${lastReceipt ? 'bought' : ''}">${lastReceipt || (!allowed ? 'Only the crew leader can spend the shared crowns.' : 'Earn 40 crowns per salvage crate and 100 per defeated rival.')}</footer>
       </div></div>`
      return
    }
    if (panel === 'journal') {
      title = 'Courier journal'
      label = 'Stonepine Trading Co.'
      html = journal(p, route, captain, button, icons)
    }
    if (panel === 'workshop') {
      title = 'Workshop'
      label = 'Mobile stronghold'
      const row = (name, info, job, cost, suffix = '') => {
        const missing = cost
          ?.map((v, k) =>
            v > p.stash[k] ? v - p.stash[k] + ' ' + ['timber', 'metal', 'gears'][k] : '',
          )
          .filter(Boolean)
          .join(', ')
        const locked = !captain && job !== 'buy repair'
        return `<article><div><strong>${name}</strong><small>${info}</small>${job && missing ? '<small class="shortage">Need ' + missing + ' more</small>' : ''}</div>${job ? button(job, (cost ? '<span class="stock">' + stock(cost) + '</span>' : '') + suffix, missing || locked ? 'disabled' : '') : suffix}</article>`
      }
      html = `<div class="stock wallet">${stock(p.stash)}</div><nav>${['Armor', 'Weapons', 'Chassis', 'Decor', 'Paint'].map((v, i) => button('tab ' + i, v, i === tab ? 'class="selected"' : '')).join('')}</nav>`
      if (tab === 0) {
        const m = p.armor[selected]
        html +=
          `<div class="segments">${parts.map((v, i) => button('select ' + i, v + '<small>' + materials[p.armor[i]].name + '</small>', i === selected ? 'class="selected"' : '')).join('')}</div>
    <p>${parts[selected]} · ${100 - Math.round(p.wear[selected])}% condition. A new panel restores this section.</p>` +
          materials
            .map((a, i) =>
              row(
                a.name,
                Math.round(a.resist * 100) + '% base damage reduction',
                i <= m ? '' : 'buy armor ' + selected + ' ' + i,
                i > m ? a.cost : null,
                i === m ? 'Fitted' : i < m ? '—' : ic(ArrowUp, 16),
              ),
            )
            .join('')
      }
      if (tab === 1) {
        html += `<div class="segments">${mounts.map((v, i) => button('select ' + i, v + '<small>' + guns[p.weapons[i]].name + '</small>', i === selected ? 'class="selected"' : '')).join('')}</div><p>Choose a mount above. Fitting a mounted weapon swaps both positions.</p>`
        html += guns
          .map((v, i) => {
            const a = p.weapons.indexOf(i),
              locked = i === 3 && !p.rail,
              active = a === selected
            return row(
              art(i) + v.name + ' · Lv ' + (p.levels[i] + 1),
              Math.round(powerFor(p, i)) +
                ' damage · ' +
                v.clip +
                ' rounds · ' +
                +reloadTime(p, v).toFixed(2) +
                's reload',
              active ? '' : 'buy mount ' + selected + ' ' + i,
              locked ? prices.rail : null,
              active ? 'Fitted' : locked ? 'Unlock' : a < 0 ? 'Fit' : 'Swap',
            )
          })
          .join('')
        const gun = p.weapons[selected]
        html += row(
          'Upgrade ' + guns[gun].name,
          'Adds 22% of base damage',
          p.levels[gun] < 3 ? 'buy gun ' + gun : '',
          prices.gun,
          p.levels[gun] < 3 ? 'Upgrade' : 'Max',
        )
      }
      if (tab === 2)
        html +=
          row(
            'Hull · ' + p.hp + ' / ' + maxHP,
            'Restore up to 320 HP and reduce wear on all sections.',
            p.hp < maxHP || p.wear.some(Boolean) ? 'buy repair' : '',
            prices.repair,
            p.hp < maxHP || p.wear.some(Boolean) ? 'Repair' : 'Intact',
          ) +
          row(
            'Stride drive · Lv ' + (p.drive + 1),
            'Base long stride · ' +
              (10 * classes[p.size].speed * (1 + 0.15 * p.drive)).toFixed(1) +
              (p.drive < 3
                ? ' → ' + (10 * classes[p.size].speed * (1 + 0.15 * (p.drive + 1))).toFixed(1)
                : '') +
              ' m/s',
            p.drive < 3 ? 'buy drive' : '',
            prices.drive,
            p.drive < 3 ? 'Upgrade' : 'Max',
          ) +
          '<p>Press Space to brace. A seated house takes 26% less damage but cannot walk. Worn legs reduce speed.</p>'
      if (tab === 3)
        html += decor
          .map((name, i) =>
            row(
              name,
              [
                'Bright flowers on the window ledges',
                'Warm lamps on all four rail posts',
                'A gold pennant above the roof',
                'Extra crates strapped to the deck',
              ][i],
              'buy decor ' + i,
              p.owned[i] ? null : prices.decor,
              p.owned[i] ? (p.decor[i] ? 'Remove' : 'Add') : 'Craft',
            ),
          )
          .join('')
      if (tab === 4) html += paintPanel(p, selected, captain, button, icons)
      if (!captain)
        html += '<footer>Only the leader can refit the house. All crew can repair it.</footer>'
      else if (tab !== 4 && !lastReceipt)
        html += '<footer>Collect golden crates or destroy a rival to earn materials.</footer>'
    }

    if (panel === 'settings') {
      title = 'Field settings'
      const icons = {
        cycle: Clock,
        dawn: Sunrise,
        day: Sun,
        sunset: Sunset,
        night: Moon,
        auto: CloudSun,
        clear: Sun,
        fog: CloudFog,
        rain: CloudRain,
        storm: CloudRainWind,
        snow: Snowflake,
      }
      function choices(key, options, heading) {
        return `<article class="climate"><strong>${heading}</strong><div class="segments" role="group" aria-label="${heading}">${options
          .map((option) => {
            const active = settings[key] === option
            return button(
              key + ' ' + option,
              ic(icons[option], 18) + option[0].toUpperCase() + option.slice(1),
              `aria-pressed="${active}" class="${active ? 'selected' : ''}"`,
            )
          })
          .join('')}</div></article>`
      }
      html = `<article><strong>Graphics</strong><div class="segments">${['Low', 'Balanced', 'High'].map((x, i) => button('quality ' + i, x, settings.quality === i ? 'class="selected"' : '')).join('')}${button('adaptive', settings.adaptive ? 'Auto res · On' : 'Auto res · Off', 'aria-pressed="' + settings.adaptive + '" title="Adjust 3D resolution with frame time"')}</div></article>
   <article><strong>Sound effects</strong>${button('sound', ic(settings.sound ? Volume2 : VolumeX) + (settings.sound ? ' On' : ' Off'))}</article>
   ${w.multiplayer ? '<article><strong>Time and weather</strong>Shared across the room</article>' : choices('daytime', dayModes, 'Time of day') + choices('weather', weatherModes, 'Weather')}
   <article><strong>Look sensitivity</strong><div class="segments">${sensitivities.map((v, i) => button('sensitivity ' + v, ['Low', 'Normal', 'High'][i], 'aria-pressed="' + (v === settings.sensitivity) + '" class="' + (v === settings.sensitivity ? 'selected' : '') + '"')).join('')}</div></article>
   <article><strong>Camera</strong><div class="segments">${button('freeLook', settings.freeLook ? 'Free look' : 'Drag look')}${button('invert', settings.invert ? 'Y inverted' : 'Y normal')}${button('fov', 'FOV · ' + settings.fov + '°')}</div></article>
   <article><strong>Aim sensitivity</strong><div class="segments">${sensitivities.map((v, i) => button('aimSensitivity ' + v, ['Low', 'Normal', 'High'][i], settings.aimSensitivity === v ? 'class="selected"' : '')).join('')}</div></article>
   <article><strong>Camera shake</strong>${button('steady', settings.steady ? 'Off' : 'On', 'aria-pressed="' + !settings.steady + '"')}</article>
   <article><strong>Display</strong><div class="segments">${w.multiplayer || w.drill ? '' : '<button data-command="export">Export solo save</button>'}${button('cap', settings.cap ? settings.cap + ' FPS' : 'FPS · Auto', 'title="Cycle frame limit between display rate, 60 and 30"')}${button('fullscreen', ic(Maximize) + ' Fullscreen')}</div></article>
   <article><strong>How to play</strong>${button('controls', ic(Keyboard) + ' Controls')}</article>
   ${w.drill ? '<p>Practice progress is temporary. Your solo expedition is safe.</p>' : w.multiplayer ? '<p>The expedition keeps running while settings are open.</p>' : '<p>Cycle runs a full day in 12 minutes. Auto changes the weather as you travel. Solo progress saves on this device.</p>'}
   ${button(w.drill || w.multiplayer ? 'leave' : 'confirm', w.drill ? 'Leave range' : w.multiplayer ? 'Return to solo' : 'Restart expedition')}
   ${button('close', 'Resume', 'class="primary"')}`
    }
    if (panel === 'controls') {
      title = 'Controls'
      html =
        '<div class="keys">' +
        controls.map(([k, v]) => `<div><kbd>${k}</kbd> ${v}</div>`).join('') +
        '</div>' +
        button('settings', 'Back')
    }
    if (panel === 'map') {
      title = 'Valley map'
      label = regions[biomeAt(p.x, p.z).id].name
      html = atlasPanel(p, waypoint)
    }
    if (['magazine', 'pantry', 'online'].includes(panel)) {
      title = { magazine: 'Lodge chest', pantry: 'Pantry & stores', online: 'Your crew' }[panel]
      html =
        stationPanel(panel, p, crew, you, w, room) ||
        `<h2>Room ${room}</h2><p>${w.actors.length} / 8 pilots. Share the code to invite rivals.</p>${button('leave', 'Leave arena', 'class="primary"')}`
    }
    if (panel === 'magazine' && w.crew && you.pack) {
      html = `<div class="locker"><aside>
        <label>Field mechanic</label>
        <canvas id="pilot-stand" width="352" height="600" aria-label="Your crew uniform"></canvas>
        <div>${button('spin -1', icons.left, 'aria-label="Rotate pilot left"')}<span>Inspect</span>${button('spin 1', icons.right, 'aria-label="Rotate pilot right"')}</div>
        </aside><div>${html}</div></div>`
    }
    if (['confirm', 'dead', 'won'].includes(panel)) {
      title = { confirm: 'Restart expedition?', dead: 'House destroyed', won: 'Valley secured' }[panel]
      html = `<p>${p.kills} rivals defeated · ${p.loot} caches salvaged · ${p.delivered.length} deliveries</p>`
      if (w.duel) {
        title = { victory: 'Duel won', defeat: 'Duel lost', draw: 'Duel drawn' }[w.duel.result] ?? title
        html = `<p>${w.duel.forfeit ? 'The opposing crew left the battle.' : classes[w.actors[1].size].name + ' · ' + w.actors[1].hp + ' hull remaining'}</p><p>Your house · ${p.hp} / ${maxHP} hull　 ${Math.floor(w.time)} seconds</p>`
      }
      if (w.lobby) html += button('leave', 'Return to selection', 'class="primary"')
      else if (w.multiplayer)
        html += button('respawn', 'Redeploy', 'class="primary"') + button('leave', 'Return to solo')
      else
        html +=
          '<p>Starting a new expedition replaces your current solo save.</p>' +
          button('restart', 'New expedition', 'class="primary"') +
          (panel === 'confirm' ? button('settings', 'Cancel') : '')
    }
    if (['workshop', 'journal', 'magazine', 'pantry'].includes(panel))
      html += '<footer class="order-status" role="status">' + lastReceipt + '</footer>'
    overlay.innerHTML = `<div role="dialog" aria-label="${title}" class="panel ${panel}${panel === 'workshop' && tab === 4 ? ' painting' : ''}"><header><div><label>${label}</label><h1>${title}</h1></div>${['dead', 'won'].includes(panel) ? '' : button('close', ic(X), 'aria-label="Close"')}</header>${html}</div>`
    const stand = $('pilot-stand')
    if (stand) api.previewPilot(stand, you.id, pilotAngle)
    if (panel === 'workshop' && tab === 4) api.previewPaint($('turntable'), p, selected, angle)
  }
  function dispatch(e) {
    const pin = e.target.closest('[data-do^="waypoint "]')
    if (pin || e.target.id === 'bigmap') {
      const target = pin ? villages[Number(pin.dataset.do.split(' ')[1])] : pickVillage(e.target, e)
      if (target) {
        waypoint = target === waypoint ? null : target
        render()
        const { w, p } = api.state()
        radar($('bigmap'), map, w, p, 0, true, waypoint)
      }
      return
    }
    const cmd = e.target.closest('[data-command]')
    if (cmd) {
      api.command(cmd.dataset.command, cmd)
      if (panel && panel !== 'online') render()
      return
    }
    const el = e.target.closest('button[data-do]')
    if (!el) return
    if (!panel) el.blur()
    const [op, a, b, c] = el.dataset.do.split(' '),
      { p, settings } = api.state()
    if (op === 'online' && !api.state().w.multiplayer) api.command('dispatch')
    else if (op === 'view' || op === 'walk') api.command(op)
    else if (op === 'close') open()
    else if (op === 'route') {
      route = +a
      lastReceipt = ''
      render()
    } else if (op === 'dispatch') {
      api.act(['dispatch', +a])
      syncJob(p)
    } else if (op === 'plot') {
      waypoint = villages[+a]
      open('map')
    } else if (op === 'spin') {
      pilotAngle += (Number(a) * Math.PI) / 4
      api.previewPilot($('pilot-stand'), api.state().you.id, pilotAngle)
    } else if (op === 'rotate') {
      angle += (Number(a) * Math.PI) / 4
      api.previewPaint($('turntable'), p, selected, angle)
    } else if (op === 'seller') {
      merchant = +a
      lastReceipt = ''
      render()
    } else if (op === 'trade') api.act(['trade', a])
    else if (op === 'tab') {
      tab = +a
      lastReceipt = ''
      selected = tab === 4 ? p.paint : 0
      render()
    } else if (op === 'select') {
      lastReceipt = ''
      selected = +a
      render()
    } else if (op === 'buy') {
      api.act(['buy', a, +b, +c])
      render()
    } else if (op === 'slot') api.command('weapon ' + a)
    else if (
      [
        'quality',
        'daytime',
        'weather',
        'sound',
        'steady',
        'sensitivity',
        'aimSensitivity',
        'freeLook',
        'invert',
        'adaptive',
      ].includes(op)
    ) {
      settings[op] = ['quality', 'sensitivity', 'aimSensitivity'].includes(op)
        ? +a
        : ['steady', 'sound', 'adaptive', 'freeLook', 'invert'].includes(op)
          ? !settings[op]
          : a
      api.apply()
      render()
    } else if (op === 'fov') {
      settings.fov = settings.fov === 80 ? 60 : settings.fov + 10
      api.apply()
      render()
    } else if (op === 'cap') {
      settings.cap = settings.cap === 0 ? 60 : settings.cap === 60 ? 30 : 0
      api.apply()
      render()
    } else if (op === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen().catch(() => toast('Fullscreen unavailable'))
    } else if (['leave', 'respawn', 'restart'].includes(op)) api.reset(op)
    else open(op)
  }
  hud.addEventListener('click', dispatch)
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && !['dead', 'won'].includes(panel)) open()
    else dispatch(e)
  })
  function syncJob(p) {
    if (tracked === p.job) return
    if (p.job >= 0 || waypoint === villages[tracked]) waypoint = villages[p.job]
    tracked = p.job
  }
  function update(dir, markers) {
    const { w, p, room, crew, you, view } = api.state(),
      maxHP = hull(p)
    const slot = slotFor(p, you)
    if (performance.now() > nextToast) $('toast').className = ''
    syncJob(p)
    $('journal-key').hidden = !available(w)
    $('journal-key').querySelector('span').textContent =
      p.job >= 0 ? villages[p.job].name : 'Deliveries'
    const outpost = marketNear(p)
    $('market-key').hidden = !outpost || climbing(you) || aloft(you)
    $('market-key').classList.toggle('battle', !!w.duel)
    if (outpost) $('market-key').querySelector('span').textContent = outpost.name + ' Market'
    if (!outpost && panel === 'market') {
      open()
      toast('Out of trading range')
    }
    if (panel === 'map') radar($('bigmap'), map, w, p, 0, true, waypoint)
    if (
      panel === 'journal' ||
      panel === 'market' ||
      panel === 'workshop' ||
      panel === 'magazine' ||
      panel === 'pantry' ||
      (panel === 'online' && w.multiplayer)
    ) {
      const id = JSON.stringify([
        gold(p),
        p.paint,
        p.job,
        p.delivered,
        outpost?.name,
        p.fittings,
        crew[0]?.id,
        p.stash,
        p.weapons,
        p.decor,
        p.hp,
        p.armor,
        p.levels,
        p.drive,
        p.food,
        you.pack,
        p.reserve,
        p.ammo,
        p.reload.map(Boolean),
        Math.ceil(p.boost),
        crew.map((u) => u.seat),
        w.actors.length,
      ])
      if (id !== cache) {
        cache = id
        render()
      }
    }
    const angle = (Math.round((dir * 180) / Math.PI) + 360) % 360
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
    if (angle !== prevKey) {
      let ticks = ''
      for (let i = -80; i <= 80; i++) {
        const n = (angle + i + 360) % 360
        if (n % 5 === 0)
          ticks += `<span style="left:${50 + i * 0.67}%">${n % 45 === 0 ? '<b>' + dirs[n / 45] + '</b>' : n % 15 === 0 ? n : ''}<i></i></span>`
      }
      $('ticks').innerHTML = ticks
      $('bearing').textContent = String(angle).padStart(3, '0') + '°'
      $('north').style.transform = 'rotate(' + -dir + 'rad) translateY(-415%) rotate(' + dir + 'rad)'
      prevKey = angle
    }
    const town = villages.find((v) => distance(p, v) < 48)
    const loc = town?.name ?? regions[biomeAt(p.x, p.z).id].name
    $('waypoint').hidden = !waypoint
    if (waypoint) {
      const range = distance(p, waypoint)
      $('waypoint').querySelector('span').textContent =
        waypoint.name + ' · ' + (range < 29 ? 'Arrived' : metres(range))
      $('waypoint').querySelector('svg').style.transform =
        'rotate(' + (heading(p, waypoint) - dir) + 'rad)'
    }
    $('versus').hidden = !w.duel
    $('countdown').hidden = !w.duel?.countdown
    if (w.duel) {
      const enemy = w.actors[1]
      $('rival').textContent =
        'Rival · ' + classes[enemy.size].name + '　' + enemy.hp + ' / ' + hull(enemy)
      $('rival-hp').style.width = (enemy.hp / hull(enemy)) * 100 + '%'
      $('countdown').textContent = 'Crew duel begins in ' + w.duel.countdown
    }
    $('practice-hint').hidden = !w.drill || view !== 'outside' || you.seat !== 'helm'
    $('practice-hint').textContent = w.drill?.roof
      ? 'F leave wheel  ·  S walk aft  ·  E open hatch'
      : 'Right-drag to aim · Click to fire · Q gyro · G reset · C sight'
    $('location').textContent = w.drill ? 'Gunnery range' : loc
    $('conditions').textContent = w.drill ? '' : describeClimate(api.state().climate)
    $('mode').textContent = w.drill
      ? w.drill.hits + ' / ' + w.drill.shots + ' hits · ' + w.drill.damage + ' damage'
      : w.multiplayer
        ? w.crew
          ? (crew[0] === you ? 'Leader' : 'Member') + ' · ' + crew.length + ' aboard'
          : 'Battle · ' + room
        : p.kills + ' / ' + (w.actors.length - 1) + ' rivals'
    const onFoot = you.seat === 'walk',
      near = onFoot ? nearby(you) : null
    hud.classList.toggle('inside', view !== 'outside')
    hud.classList.toggle('walking', onFoot)
    hud.classList.toggle('gunning', you.seat.startsWith('gun'))
    const badge = $('pilot-status')
    badge.hidden = !onFoot
    if (onFoot) {
      const pace = Math.hypot(you.dx || 0, you.dz || 0) * classes[p.size].scale
      const ladder = climbing(you)
      const stance = ladder
        ? 'Climbing'
        : you.jumpY > 0
          ? 'Airborne'
          : you.land > 0.4
            ? 'Landing'
            : you.duck > 0.42
              ? 'Crouched'
              : pace < 0.1
                ? 'Standing'
                : pace > 3.15
                  ? 'Sprinting'
                  : pace > 2.16
                    ? 'Jogging'
                    : Math.abs(
                          (you.dx || 0) * Math.cos(you.look) + (you.dz || 0) * Math.sin(you.look),
                        ) *
                          classes[p.size].scale >
                          pace * 0.68 && !you.travel
                      ? 'Strafing'
                      : 'Walking'
      $('pilot-deck').textContent =
        classes[p.size].name +
        '   /   ' +
        (ladder ? 'Ladder' : aloft(you) ? 'Upper deck' : 'Wheelhouse')
      $('pilot-action').textContent =
        stance + '   ·   ' + (ladder ? Math.round(you.climb * 100) + '%' : pace.toFixed(1) + ' m/s')
      badge.style.setProperty('--pace', String(ladder ? you.climb : Math.min(1, pace / 3.85)))
    }
    const belt = $('field-belt')
    belt.hidden = !w.crew || !onFoot || climbing(you)
    const held = (you.pack || []).join('-') + '!'
    if (!belt.hidden && belt.dataset.held !== held) {
      belt.dataset.held = held
      belt.innerHTML =
        '<button class="pack-key" data-do="magazine" aria-label="Open field pack">' +
        ic(Backpack, 22) +
        '<small>Pack <kbd>I</kbd></small></button>' +
        [0, 1]
          .map((i) => {
            const id = you.pack[i]
            const name = id === undefined ? 'Empty pocket' : (guns[id]?.name ?? 'Field ration')
            return (
              '<button class="pocket ' +
              (id === undefined ? 'vacant' : 'filled') +
              '" title="' +
              name +
              '" aria-label="' +
              name +
              '" ' +
              (id === undefined ? 'data-do="magazine"' : 'data-command="equip ' + id + '"') +
              '><kbd>' +
              (4 + i) +
              '</kbd>' +
              (id === undefined
                ? '<span>+</span>'
                : cargoIcons[id] + '<b>' + (guns[id]?.clip ?? 1) + '</b>') +
              '</button>'
            )
          })
          .join('')
    }
    hud.dataset.deck = climbing(you) ? 'ladder' : aloft(you) ? 'roof' : 'cabin'
    const tutorial = w.drill?.roof
    const prompt = climbing(you)
      ? 'W up  ·  S down  ·  F cancel   /   ' + Math.round(you.climb * 100) + '%'
      : onFoot
        ? near
          ? tutorial && !aloft(you) && near.id === 'helm'
            ? 'S walk aft to the ladder'
            : 'E   ' +
              near.name +
              (near.id === 'ladder' ? (aloft(you) ? '   ·   W toward gun' : '   ·   W climb') : '')
          : aloft(you)
            ? 'W toward gun  ·  S toward hatch'
            : 'WASD move  ·  V view  ·  S toward ladder'
        : view === 'helm'
          ? 'WASD steer  ·  F leave wheel  ·  V chase view'
          : you.seat.startsWith('gun')
            ? 'Left click fire  ·  R reload  ·  F leave gun'
            : ''
    const hint = $('prompts')
    if (hint.dataset.text !== prompt) {
      hint.dataset.text = prompt
      const match = /^(WASD|W|S|E|F) (.*)/.exec(prompt)
      if (match) {
        const k = document.createElement('kbd')
        k.textContent = match[1]
        hint.replaceChildren(k, ' ' + match[2])
      } else hint.textContent = prompt
    }
    $('station-view').textContent = climbing(you)
      ? 'Ladder'
      : onFoot
        ? view === 'person'
          ? 'First person'
          : 'Third person'
        : view === 'helm'
          ? 'Chase view'
          : you.seat.startsWith('gun')
            ? hud.classList.contains('sight')
              ? 'Chase view'
              : 'Gun sight'
            : 'Wheelhouse'
    $('station-walk').textContent = climbing(you)
      ? 'Cancel climb'
      : aloft(you)
        ? onFoot
          ? 'Find hatch'
          : 'Leave gun'
        : onFoot
          ? 'Take wheel'
          : 'Walk inside'
    $('online').className = w.multiplayer ? 'selected' : ''
    radar($('mini'), map, w, p, dir, false, waypoint)
    const stash = p.stash.join('-')
    if (stash !== prevStock) {
      $('resources').innerHTML = stock(p.stash)
      prevStock = stash
    }
    $('hp').textContent = p.hp + ' / ' + maxHP
    $('health').style.width = (p.hp / maxHP) * 100 + '%'
    $('health').style.background = p.hp < 300 ? '#ff7a5d' : '#89db8a'
    const state =
      p.lift === 0
        ? 'Seated'
        : p.lift === 1
          ? p.braking
            ? 'Braking'
            : p.vel < -0.1
              ? 'Reversing'
              : Math.abs(p.sideSpeed || 0) > 0.1
                ? 'Side step'
                : p.vel > 0.1
                  ? 'Walking'
                  : Math.abs(p.turn) > 0.05
                    ? 'Turning'
                    : 'Standing'
          : (p.sit ? 'Folding ' : 'Rising ') + Math.round((p.sit ? 1 - p.lift : p.lift) * 100) + '%'
    if (state !== prevState) {
      $('state').innerHTML = ic(p.lift === 0 ? House : Footprints, 16) + ' ' + state
      prevState = state
    }
    $('speed').textContent = Math.round(Math.hypot(p.vel, p.sideSpeed || 0) * 3.6) + ' km/h'
    $('sit').textContent = p.sit ? 'Stand up' : 'Sit down'
    const key = JSON.stringify([
      slot,
      you.seat,
      p.weapons,
      p.reserve,
      p.ammo,
      p.reload.map((r) => r.toFixed(1)),
    ])
    if (key !== prevSlots) {
      $('title').textContent =
        slot === 0 && ring(p)
          ? you.seat === 'gun0'
            ? 'Crown · Rotary gun'
            : 'Rotary · Roof access'
          : guns[p.weapons[slot]].name
      $('slots').innerHTML = p.weapons
        .map(
          (v, i) =>
            `<button aria-label="${guns[v].name}" data-do="slot ${i}" class="${slot === i ? 'active' : ''}"><b>${i + 1}</b>${art(v)}<small>${p.reload[i] ? p.reload[i].toFixed(1) + 's' : p.ammo[i] + ' <em>/ ' + p.reserve[v] + '</em>'}</small></button>`,
        )
        .join('')
      prevSlots = key
    }
    $('markers').innerHTML = markers
  }
  function hurt() {
    $('hurt').animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 480 })
  }
  return {
    update,
    begin(p) {
      waypoint = villages[p.job]
      tracked = p.job
      tab = selected = 0
    },
    shop(index) {
      merchant = index
      open('market')
    },
    receipt(message) {
      lastReceipt = message
      if (['market', 'workshop', 'magazine', 'pantry', 'journal'].includes(panel)) render()
      else toast(message)
    },
    open,
    toast,
    hurt,
    get panel() {
      return panel
    },
    networkError(msg) {
      if ($('netinfo')) $('netinfo').textContent = msg
      else toast(msg)
    },
  }
}
