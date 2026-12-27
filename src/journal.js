import { villages } from './routes.js'
import { regions, distance, marketNear } from './land.js'
import { classes } from './game.js'
import { paints, cargo, arrival, payout, finishFor, unlocked } from './dispatch.js'
import { metres } from './atlas.js'

const swatch = (color) => '<i style="--dye:#' + color.toString(16).padStart(6, '0') + '"></i>'

export function journal(p, selected, captain, button, icons) {
  const v = villages[selected]
  const finish = finishFor(v)
  const image = 'route-' + v.id
  const arrived = p.delivered.includes(v.id)
  const active = p.job === v.id
  const market = marketNear(p)
  const blocked = !captain
    ? 'Crew leader only'
    : arrived
      ? 'Delivered'
      : !active && p.job !== -1
        ? 'Cargo already aboard'
        : !active && !market
          ? 'Visit a market to accept'
          : ''
  const route = villages
    .map((dest) => {
      const done = p.delivered.includes(dest.id)
      const loaded = p.job === dest.id
      return button(
        'route ' + dest.id,
        '<b>' +
          (done ? icons.done : loaded ? icons.cargo : String(dest.id + 1).padStart(2, '0')) +
          '</b><span>' +
          dest.name +
          '<small>' +
          (done ? 'Delivered' : loaded ? 'Cargo aboard' : regions[dest.biome].name) +
          '</small></span><em>' +
          metres(distance(p, dest)) +
          '</em>',
        'aria-pressed="' + (dest === v) + '"',
      )
    })
    .join('')
  return `<div class="routes">
    <div class="route-list">${route}</div>
    <div class="brief">
      <div class="postcard"><img src="${window.OWW_MAPS?.[image] ?? './' + image + '.jpg'}" alt="${v.name} in ${regions[v.biome].name}">
      <div><label>${regions[v.biome].name}</label><h2>${v.name}</h2></div></div>
      <div class="manifest">
        <strong>${icons.cargo} ${cargo[v.id][0]}</strong>
        <p>${cargo[v.id][1]} Reach the village within ${arrival} m to deliver.</p>
        <div class="rewards"><span>${icons.coins} ${payout} crowns</span><span>${swatch(finish.color)} ${finish.name} ${unlocked(p, finish) ? 'unlocked' : 'paint'}</span></div>
        <div class="route-actions">
          ${button('dispatch ' + (active ? -1 : v.id), blocked || (active ? 'Cancel delivery' : 'Accept delivery'), blocked ? 'disabled' : active ? '' : 'class="primary"')}
          ${button('plot ' + v.id, icons.pin + ' Map')}
        </div>
      </div>
    </div>
  </div>
  <footer class="journey"><strong>${p.delivered.length} / ${villages.length} delivered</strong><span>${p.job >= 0 ? 'Cargo aboard for ' + villages[p.job].name : p.delivered.length === villages.length ? 'All routes complete · All paints unlocked' : market ? 'Collect one cargo at ' + market.name + ' Market.' : 'Return to any market to collect cargo.'}</span></footer>`
}

export function paintPanel(p, selected, captain, button, icons) {
  const f = paints[selected]
  const equipped = selected === p.paint
  const locked = !unlocked(p, f)
  return `<div class="paint-bay">
    <div class="showroom">
      <label>${classes[p.size].name} · ${f.name}</label>
      <canvas width="720" height="640" id="turntable" aria-label="Preview of ${f.name} paint"></canvas>
      <div>${button('rotate -1', icons.left, 'aria-label="Turn preview left"')}<span>Rotate</span>${button('rotate 1', icons.right, 'aria-label="Turn preview right"')}</div>
    </div>
    <div class="finish">
      <label>Roof &amp; trim</label>
      <div class="swatches">${paints.map((d, i) => button('select ' + i, swatch(d.color ?? classes[p.size].roof) + d.name + (i === p.paint ? icons.done : !unlocked(p, d) ? icons.lock : ''), 'aria-pressed="' + (selected === i) + '" aria-label="' + d.name + (i === p.paint ? ', fitted' : !unlocked(p, d) ? ', locked' : '') + '"')).join('')}</div>
      <p>${locked ? 'Complete a delivery in ' + regions[f.biome].name + ' to unlock this finish.' : equipped ? 'This finish is on your house.' : 'Try a new color. Repainting costs no materials.'}</p>
      ${locked ? button('journal', icons.cargo + ' View deliveries') : button('buy paint ' + selected, !captain ? 'Leader only' : equipped ? 'Fitted' : 'Apply ' + f.name, 'class="primary" ' + (!captain || equipped ? 'disabled' : ''))}
    </div>
  </div>`
}
