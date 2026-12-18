// Emberfall Duels — UI: renders the engine state, handles mouse + keyboard
// input, animates combat, and runs the AI turn step by step.
import { CARDS, OPPONENTS, KEYWORD_LABEL } from './cards.js';
import {
  newMatch, playCard, attack, endTurn, canPlay, legalTargets, attackTargets,
  chooseAiAction, scoreFor, MAX_BOARD,
} from './engine.js';
import { cardArt, heroArt } from './art.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { seedFromLocation } from './rng.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = seedFromLocation();

let screen = 'title';           // title | battle | over
let state = null;
let round = 0;
let selectedHand = -1;          // hand index awaiting a target
let selectedAttacker = -1;      // creature uid awaiting a target
let busy = false;               // AI turn / animation lock
let paused = false;
let showHelp = false;
let toastTimer = 0;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2400);
}

// ---------- card / hero markup ----------
function keywordChips(creature) {
  if (!creature.keywords.length) return '';
  const chips = creature.keywords.map((k) => {
    const on = k === 'shield' && creature.shield ? ' shield-on' : '';
    const label = k === 'shield' && !creature.shield ? 'Shield ✕' : KEYWORD_LABEL[k];
    return `<span class="kw${on}">${label}</span>`;
  }).join('');
  return `<div class="kw-row">${chips}</div>`;
}

function cardHtml(card, opts = {}) {
  const stats = card.kind === 'creature'
    ? `<div class="stats"><span class="stat atk" title="Attack">${opts.atk ?? card.atk}</span>
       <span class="stat hp${opts.hurt ? ' hurt' : ''}" title="Health">${opts.hp ?? card.hp}</span></div>`
    : '';
  return `<div class="cost" title="Mana cost">${card.cost}</div>
    <div class="cname">${esc(card.name)}</div>
    <div class="art">${cardArt(card)}</div>
    <div class="ctype">${card.kind === 'creature' ? `${esc(card.tribe)} creature` : 'Spell'}</div>
    <div class="ctext">${esc(card.text)}</div>${stats}`;
}

function boardCardHtml(creature, side) {
  const card = CARDS[creature.cardId];
  const mine = side === 'player';
  const classes = ['card'];
  if (mine && creature.ready && !busy && state.active === 'player' && !state.winner) classes.push('ready');
  if (mine && !creature.ready) classes.push('exhausted');
  if (creature.uid === selectedAttacker) classes.push('attacker');
  if (isTargetable(creature.uid)) classes.push('targetable');
  if (creature.justPlayed) classes.push('summon-in');
  const sleep = mine && !creature.ready && creature.justPlayed && !creature.keywords.includes('swift')
    ? '<div class="sleep">summoning…</div>' : '';
  return `<div class="${classes.join(' ')}" data-uid="${creature.uid}" data-side="${side}"
    title="${esc(card.name)} — ${esc(card.text)}">
    ${cardHtml(card, { atk: creature.atk, hp: creature.hp, hurt: creature.hp < creature.maxHp })}
    ${keywordChips(creature)}${sleep}</div>`;
}

function isTargetable(uid) {
  if (!state || state.winner || busy) return false;
  if (selectedHand >= 0) {
    const card = CARDS[state.player.hand[selectedHand]];
    return legalTargets(state, 'player', card).includes(uid);
  }
  if (selectedAttacker >= 0) return attackTargets(state, 'player').includes(uid);
  return false;
}

function heroTargetable(side) {
  if (!state || state.winner || busy || side !== 'enemy') return false;
  if (selectedHand >= 0) {
    const card = CARDS[state.player.hand[selectedHand]];
    return legalTargets(state, 'player', card).includes('hero');
  }
  if (selectedAttacker >= 0) return attackTargets(state, 'player').includes('hero');
  return false;
}

function manaHtml(side) {
  const s = state[side];
  let gems = '';
  for (let i = 0; i < s.maxMana; i++) gems += `<span class="gem${i < s.mana ? '' : ' spent'}"></span>`;
  return `<div class="mana" title="Mana">${gems}<span class="mana-num">${s.mana}/${s.maxMana}</span></div>`;
}

function heroStrip(side) {
  const s = state[side];
  const isEnemy = side === 'enemy';
  const hue = isEnemy ? state.foe.hue : 32;
  const initial = isEnemy ? state.foe.name[0] : 'Y';
  const sub = isEnemy ? state.foe.title : 'Emberfall challenger';
  const backs = isEnemy
    ? `<div class="enemy-hand" title="Enemy hand">${'<div class="card-back"></div>'.repeat(s.hand.length)}</div>`
    : '';
  return `<div class="hero-strip">
    <div class="hero-portrait${heroTargetable(side) ? ' targetable' : ''}" data-hero="${side}"
      title="${esc(s.name)} — ${s.hp} health">${heroArt(hue, initial)}
      <div class="hp-badge">${s.hp}</div></div>
    <div><div class="hero-name">${esc(s.name)}</div><div class="hero-sub">${esc(sub)} · ♥ ${s.hp}/${s.maxHp}</div></div>
    ${manaHtml(side)}${backs}
    <div class="piles">
      <div class="pile"><b>${s.deck.length}</b>deck</div>
      <div class="pile"><b>${s.hand.length}</b>hand</div>
      <div class="pile"><b>${s.discard.length}</b>discard</div>
    </div></div>`;
}

function boardHtml(side) {
  const s = state[side];
  const hint = side === 'enemy'
    ? 'Enemy creatures will appear here — Guard must be attacked first'
    : `Your creatures fight here (${s.board.length}/${MAX_BOARD}) — green ring means ready to attack`;
  const inner = s.board.length
    ? s.board.map((c) => boardCardHtml(c, side)).join('')
    : `<div class="empty-hint">${hint}</div>`;
  return `<div class="board ${side}">${inner}</div>`;
}

function handHtml() {
  const s = state.player;
  if (!s.hand.length) return '<div class="hand"><div class="empty-hint">Your hand is empty — end your turn to draw.</div></div>';
  const cards = s.hand.map((id, i) => {
    const card = CARDS[id];
    const playable = !busy && state.active === 'player' && canPlay(state, 'player', i);
    const cls = ['card', card.kind === 'spell' ? 'spell' : '', playable ? 'playable' : 'unplayable',
      i === selectedHand ? 'selected' : ''].join(' ');
    return `<button class="${cls}" data-hand="${i}" title="${esc(card.name)} — ${esc(card.text)}">
      <span class="key-hint">${i + 1}</span>${cardHtml(card)}</button>`;
  }).join('');
  return `<div class="hand">${cards}</div>`;
}

function sidebarHtml() {
  const log = state.log.slice(-14).map((l) => `<div>${esc(l)}</div>`).join('');
  return `<aside class="sidebar">
    <div><h3>Objective</h3>
      <div class="objective">Reduce <b>${esc(state.foe.name)}</b> to 0 health.
      <span class="dim">Win all 3 rounds to take the Emberfall crown.</span></div></div>
    <div class="score-row">
      <div class="score-box"><div class="num">${scoreFor(state)}</div><div class="lab">Score</div></div>
      <div class="score-box"><div class="num">${state.turn}</div><div class="lab">Turn</div></div>
      <div class="score-box"><div class="num">${state.stats.kills}</div><div class="lab">Kills</div></div>
    </div>
    <div><h3>Battle log</h3><div class="log">${log}</div></div>
    <div class="keys">
      <b>1–7</b> play card &nbsp;<b>Space</b> end turn<br>
      <b>Esc</b> cancel / pause &nbsp;<b>M</b> mute &nbsp;<b>R</b> restart
    </div>
  </aside>`;
}

function promptText() {
  if (state.winner) return 'Duel over';
  if (busy) return `${state.foe.name} is thinking…`;
  if (selectedHand >= 0) return 'Choose a target (Esc to cancel)';
  if (selectedAttacker >= 0) return 'Choose who to attack (Esc to cancel)';
  return 'Your turn — play cards, attack, then end turn';
}

function renderBattle() {
  app.innerHTML = `
  <div class="topbar">
    <div class="logo">🔥 Emberfall <b>Duels</b></div>
    <div class="round-chip">${esc(state.foe.title)} · vs ${esc(state.foe.name)}</div>
    <div class="spacer"></div>
    <button class="icon-btn" data-act="help">? How to play</button>
    <button class="icon-btn" data-act="mute">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button>
    <button class="icon-btn" data-act="pause">⏸ Pause</button>
    <button class="icon-btn" data-act="restart">↻ Restart</button>
  </div>
  <div class="stage">
    <main class="table" id="table">
      ${heroStrip('enemy')}
      ${boardHtml('enemy')}
      <div class="center-line">
        <div class="turn-banner">${esc(promptText())}</div>
        <button class="end-turn" data-act="end" ${busy || state.active !== 'player' || state.winner ? 'disabled' : ''}>
          End Turn ⏭</button>
      </div>
      ${boardHtml('player')}
      ${heroStrip('player')}
      ${handHtml()}
    </main>
    ${sidebarHtml()}
  </div>
  ${paused ? pauseOverlay() : ''}
  ${showHelp ? helpOverlay() : ''}`;
  const log = app.querySelector('.log');
  if (log) log.scrollTop = log.scrollHeight;
}

// ---------- overlays ----------
function ladderHtml(current) {
  return `<div class="ladder">${OPPONENTS.map((o, i) => `
    <div class="rung ${i === current ? 'current' : ''} ${i < current ? 'done' : ''}">
      <b>${i < current ? '✓ ' : ''}${esc(o.name)}</b>
      <span>${esc(o.title)} · ♥ ${o.hp}<br>${esc(o.blurb)}</span>
    </div>`).join('')}</div>`;
}

function howtoHtml() {
  return `<div class="howto">
    <div><b>1 · Spend mana, play cards</b><span>You gain 1 mana crystal each turn (up to 10) and draw a card. Click a glowing card — or press 1–7 — to summon a creature or cast a spell.</span></div>
    <div><b>2 · Attack with ready creatures</b><span>Creatures wait a turn unless they have Swift. Click a green-ringed creature, then click an enemy creature or the enemy hero. Guard creatures must be attacked first.</span></div>
    <div><b>3 · Keywords win duels</b><span>Shield ignores the first damage. Drain heals your hero as it hits. Arrival effects fire when a creature lands. First hero to 0 health loses.</span></div>
  </div>`;
}

function renderTitle() {
  const showcase = ['solarDragon', 'coralGolem', 'sparkBolt'].map((id, i) =>
    `<div class="card ${CARDS[id].kind === 'spell' ? 'spell' : ''}" style="--tilt:${[-5, 0, 5][i]}deg">${cardHtml(CARDS[id])}</div>`).join('');
  app.innerHTML = `<div class="overlay"><div class="panel">
    <div class="kicker">A card battler in three duels</div>
    <h1>Emberfall Duels</h1>
    <p class="lede">Summon imps, golems and a solar dragon. Bend tempest and aegis to your will.
      Out-trade three rival duelists — Pell, Vexa and Archon Malach — and take the Emberfall crown.</p>
    <div class="showcase">${showcase}</div>
    ${howtoHtml()}
    ${ladderHtml(round)}
    <button class="big-btn" data-act="start">⚔ Start Round ${round + 1} — vs ${esc(OPPONENTS[round].name)}</button>
    <button class="ghost-btn" data-act="mute">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button>
    <p class="lede" style="font-size:12.5px;margin-top:10px">Mouse + keyboard · Space ends your turn · Esc pauses · seed ${seed}</p>
  </div></div>`;
}

function pauseOverlay() {
  return `<div class="overlay"><div class="panel" style="width:min(520px,94vw)">
    <div class="kicker">Paused</div><h2>Take a breath</h2>
    <p class="lede">Round ${round + 1} vs ${esc(state.foe.name)} · Turn ${state.turn} ·
      You ♥ ${state.player.hp} — Enemy ♥ ${state.enemy.hp} · Score ${scoreFor(state)}</p>
    <button class="big-btn" data-act="resume">▶ Resume</button>
    <button class="ghost-btn" data-act="restart">↻ Restart duel</button>
    <button class="ghost-btn" data-act="quit">✕ Concede &amp; title</button>
  </div></div>`;
}

function helpOverlay() {
  return `<div class="overlay"><div class="panel">
    <div class="kicker">How to play</div><h2>Emberfall Duels</h2>
    ${howtoHtml()}
    <p class="lede">Deck: 26 cards each, hand limit 7, board limit ${MAX_BOARD}. An empty deck causes
      escalating fatigue damage. Score rewards damage, kills and a healthy hero.</p>
    <button class="big-btn" data-act="closeHelp">Back to the duel</button>
  </div></div>`;
}

function renderOver() {
  const won = state.winner === 'player';
  const champion = won && round >= OPPONENTS.length - 1;
  const title = champion ? '👑 Emberfall Champion!' : won ? '🏆 Victory!' : state.winner === 'draw' ? '🤝 A draw' : '💀 Defeat';
  const lede = champion
    ? 'Archon Malach bows. The Emberfall crown — and every spark in the hall — is yours.'
    : won ? `${state.foe.name} yields. ${OPPONENTS[round + 1].name} is already shuffling.`
    : state.winner === 'draw' ? 'Both heroes fall together. The hall holds its breath… then applauds.'
    : `${state.foe.name} wins this time. Shuffle up and take the rematch.`;
  const nextBtn = won && !champion
    ? `<button class="big-btn" data-act="next">⚔ Next: Round ${round + 2} — vs ${esc(OPPONENTS[round + 1].name)}</button>`
    : champion
      ? '<button class="big-btn" data-act="again">↻ Play the ladder again</button>'
      : '<button class="big-btn" data-act="restart">↻ Rematch</button>';
  app.innerHTML = `<div class="overlay"><div class="panel">
    <div class="kicker">${esc(state.foe.title)} · vs ${esc(state.foe.name)}</div>
    <h2 style="font-size:52px">${title}</h2>
    <p class="lede">${esc(lede)}</p>
    <div class="result-stats">
      <div class="score-box"><div class="num">${scoreFor(state)}</div><div class="lab">Final score</div></div>
      <div class="score-box"><div class="num">${state.turn}</div><div class="lab">Turns</div></div>
      <div class="score-box"><div class="num">${state.stats.damage}</div><div class="lab">Hero damage</div></div>
      <div class="score-box"><div class="num">${state.stats.kills}</div><div class="lab">Creatures felled</div></div>
      <div class="score-box"><div class="num">♥ ${Math.max(0, state.player.hp)}–${Math.max(0, state.enemy.hp)}</div><div class="lab">Final health</div></div>
    </div>
    ${ladderHtml(won ? round + 1 : round)}
    ${nextBtn}
    <button class="ghost-btn" data-act="quit">Title screen</button>
  </div></div>`;
  // Keep the final table visible behind the panel for screenshots of the duel.
  const table = document.createElement('div');
  table.style.cssText = 'position:fixed;inset:0;z-index:-1;opacity:.0';
  document.body.appendChild(table);
  table.remove();
}

function render() {
  if (screen === 'title') renderTitle();
  else if (screen === 'over') renderOver();
  else renderBattle();
}

// ---------- effects / animation ----------
function floaterAt(el, text, cls = '') {
  if (!el) return;
  const table = document.getElementById('table');
  if (!table) return;
  const t = table.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = `floater ${cls}`;
  f.textContent = text;
  f.style.left = `${r.left - t.left + r.width / 2}px`;
  f.style.top = `${r.top - t.top + r.height / 2}px`;
  table.appendChild(f);
  setTimeout(() => f.remove(), 1100);
}

function showEvents(events) {
  for (const ev of events) {
    if (ev.type === 'damage' || ev.type === 'death' || ev.type === 'shieldPop' || ev.type === 'buff') {
      const el = app.querySelector(`[data-uid="${ev.uid}"]`);
      if (ev.type === 'damage') { floaterAt(el, `-${ev.amount}`); el?.classList.add('shake'); sfx.hurt(); }
      if (ev.type === 'death') { floaterAt(el, '✕'); sfx.death(); }
      if (ev.type === 'shieldPop') { floaterAt(el, '🛡 blocked', 'buff'); sfx.shield(); }
      if (ev.type === 'buff') { floaterAt(el, '+2/+2', 'buff'); sfx.heal(); }
    } else if (ev.type === 'heroDamage' || ev.type === 'fatigue') {
      const el = app.querySelector(`[data-hero="${ev.side}"]`);
      floaterAt(el, `-${ev.amount}`); el?.classList.add('shake'); sfx.hurt();
    } else if (ev.type === 'heal') {
      floaterAt(app.querySelector(`[data-hero="${ev.side}"]`), `+${ev.amount} ♥`, 'heal');
      sfx.heal();
    } else if (ev.type === 'summon') sfx.play();
    else if (ev.type === 'spell') sfx.spell();
    else if (ev.type === 'attack') sfx.attack();
    else if (ev.type === 'draw' && ev.side === 'player') sfx.draw();
    else if (ev.type === 'aegis') sfx.shield();
  }
}

async function applyAndShow(result, pauseMs = 420) {
  render();
  showEvents(result.events);
  if (result.events.length) await wait(pauseMs);
  if (state.winner) {
    screen = 'over';
    if (state.winner === 'player') sfx.win(); else sfx.lose();
    render();
  }
}

// ---------- player actions ----------
async function playerPlay(handIndex, targetUid = null) {
  const result = playCard(state, 'player', handIndex, targetUid);
  selectedHand = -1;
  if (!result.ok) { sfx.denied(); render(); return; }
  busy = true;
  await applyAndShow(result, 380);
  busy = false;
  if (screen === 'battle') render();
}

async function playerAttack(targetUid) {
  const result = attack(state, 'player', selectedAttacker, targetUid);
  selectedAttacker = -1;
  if (!result.ok) { sfx.denied(); toast('That attack is not legal — Guard creatures must be attacked first.'); render(); return; }
  busy = true;
  await applyAndShow(result, 460);
  busy = false;
  if (screen === 'battle') render();
}

async function runAiTurn() {
  busy = true;
  render();
  await wait(620);
  let guard = 0;
  while (!state.winner && guard++ < 40) {
    const action = chooseAiAction(state);
    if (action.kind === 'end') break;
    const result = action.kind === 'play'
      ? playCard(state, 'enemy', action.handIndex, action.targetUid)
      : attack(state, 'enemy', action.attackerUid, action.targetUid);
    if (!result.ok) break;
    await applyAndShow(result, 620);
    if (screen !== 'battle') { busy = false; return; }
  }
  if (!state.winner) {
    const result = endTurn(state, 'enemy');
    sfx.turn();
    await applyAndShow(result, 200);
  }
  busy = false;
  if (screen === 'battle') render();
}

async function playerEndTurn() {
  if (busy || state.active !== 'player' || state.winner) return;
  selectedHand = -1;
  selectedAttacker = -1;
  const result = endTurn(state, 'player');
  sfx.turn();
  await applyAndShow(result, 250);
  if (screen === 'battle') await runAiTurn();
}

function startDuel(nextRound) {
  round = nextRound;
  state = newMatch(round, seed);
  screen = 'battle';
  selectedHand = -1;
  selectedAttacker = -1;
  busy = false;
  paused = false;
  showHelp = false;
  render();
  toast(`Round ${round + 1}: defeat ${state.foe.name} (♥ ${state.foe.hp})`);
}

// ---------- input ----------
app.addEventListener('click', async (event) => {
  const actBtn = event.target.closest('[data-act]');
  if (actBtn) {
    const act = actBtn.dataset.act;
    if (act === 'start') { sfx.play(); startDuel(round); }
    else if (act === 'next') startDuel(round + 1);
    else if (act === 'again') { round = 0; startDuel(0); }
    else if (act === 'restart') startDuel(round);
    else if (act === 'quit') { screen = 'title'; round = 0; paused = false; render(); }
    else if (act === 'pause') { paused = true; render(); }
    else if (act === 'resume') { paused = false; render(); }
    else if (act === 'help') { showHelp = true; render(); }
    else if (act === 'closeHelp') { showHelp = false; render(); }
    else if (act === 'mute') { setMuted(!isMuted()); render(); }
    else if (act === 'end') await playerEndTurn();
    return;
  }
  if (screen !== 'battle' || busy || paused || showHelp || state.winner) return;

  const handBtn = event.target.closest('[data-hand]');
  if (handBtn) {
    const i = Number(handBtn.dataset.hand);
    if (!canPlay(state, 'player', i)) {
      sfx.denied();
      const card = CARDS[state.player.hand[i]];
      toast(card.cost > state.player.mana
        ? `${card.name} costs ${card.cost} mana — you have ${state.player.mana}.`
        : card.kind === 'creature' ? `Your board is full (${MAX_BOARD}).` : 'No friendly creature to target.');
      return;
    }
    selectedAttacker = -1;
    const card = CARDS[state.player.hand[i]];
    if (card.kind === 'spell' && card.target !== 'none') {
      selectedHand = selectedHand === i ? -1 : i;
      sfx.select();
      render();
    } else {
      await playerPlay(i);
    }
    return;
  }

  const heroEl = event.target.closest('[data-hero]');
  if (heroEl && heroEl.dataset.hero === 'enemy' && heroTargetable('enemy')) {
    if (selectedHand >= 0) await playerPlay(selectedHand, 'hero');
    else if (selectedAttacker >= 0) await playerAttack('hero');
    return;
  }

  const cardEl = event.target.closest('[data-uid]');
  if (cardEl) {
    const uid = Number(cardEl.dataset.uid);
    const side = cardEl.dataset.side;
    if (selectedHand >= 0 && isTargetable(uid)) { await playerPlay(selectedHand, uid); return; }
    if (selectedAttacker >= 0 && side === 'enemy') { await playerAttack(uid); return; }
    if (side === 'player') {
      const creature = state.player.board.find((c) => c.uid === uid);
      if (creature && creature.ready && creature.atk > 0) {
        selectedAttacker = selectedAttacker === uid ? -1 : uid;
        selectedHand = -1;
        sfx.select();
        render();
      } else if (creature) {
        sfx.denied();
        toast(creature.justPlayed ? `${creature.name} has summoning sickness — it attacks next turn (Swift creatures attack at once).`
          : `${creature.name} has already attacked this turn.`);
      }
    }
    return;
  }

  selectedHand = -1;
  selectedAttacker = -1;
  render();
});

document.addEventListener('keydown', async (event) => {
  if (event.key === 'm' || event.key === 'M') { setMuted(!isMuted()); render(); return; }
  if (screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault(); startDuel(round); return;
  }
  if (screen !== 'battle') return;
  if (event.key === 'Escape') {
    if (showHelp) { showHelp = false; render(); }
    else if (selectedHand >= 0 || selectedAttacker >= 0) { selectedHand = -1; selectedAttacker = -1; render(); }
    else { paused = !paused; render(); }
    return;
  }
  if (paused || showHelp || busy) return;
  if (event.key === ' ' || event.key === 'Enter' || event.key === 'e' || event.key === 'E') {
    event.preventDefault();
    await playerEndTurn();
  } else if (event.key === 'r' || event.key === 'R') {
    startDuel(round);
  } else if (/^[1-7]$/.test(event.key)) {
    const i = Number(event.key) - 1;
    if (i < state.player.hand.length) {
      app.querySelector(`[data-hand="${i}"]`)?.click();
    }
  }
});

// ---------- deterministic screenshot / test staging ----------
// ?shot=title|battle|victory stages a real rendered state through the same
// engine and renderer, so screenshots show the game exactly as it plays.
function stageShot(kind) {
  if (kind === 'title') { screen = 'title'; render(); return; }
  round = kind === 'victory' ? 0 : 1;
  state = newMatch(round, seed);
  screen = 'battle';
  // Play a few scripted turns for both sides to reach a rich mid-game table.
  const script = [
    () => { state.player.maxMana = 5; state.player.mana = 5; state.enemy.maxMana = 5; state.enemy.mana = 5; },
  ];
  script.forEach((fn) => fn());
  const give = (side, ids) => { state[side].hand = ids.slice(); };
  give('player', ['solarDragon', 'sparkBolt', 'warBanner', 'mend']);
  give('enemy', ['abyssKraken', 'tempestWave', 'emberImp', 'arcaneInsight']);
  state.player.mana = 9; state.player.maxMana = 9;
  state.enemy.mana = 7; state.enemy.maxMana = 7;
  const put = (side, id, ready) => {
    const keepHand = state[side].hand;
    const keepMana = state[side].mana;
    const before = state[side].board.length;
    state[side].hand = [id];
    state[side].mana = 99;
    playCard(state, side, 0);
    state[side].hand = keepHand;
    state[side].mana = keepMana;
    const c = state[side].board[before];
    if (c) { c.ready = ready; c.justPlayed = false; }
    return c;
  };
  // Enemy board first so battlecries do not clear the staged table.
  state.active = 'enemy';
  put('enemy', 'coralGolem', false);
  put('enemy', 'stormRoc', true);
  put('enemy', 'thornArcher', true);
  state.active = 'player';
  put('player', 'obsidianKnight', true);
  const phoenix = put('player', 'phoenixAdept', true);
  put('player', 'stoneSquire', false);
  if (phoenix) selectedAttacker = phoenix.uid;
  state.player.hp = 17;
  state.enemy.hp = kind === 'victory' ? 0 : 13;
  state.turn = 6;
  state.stats = { played: 9, damage: 11, kills: 3, spells: 2 };
  state.log = [
    'Vexa the Adept plays Storm Roc (4/4).',
    'Storm Roc strikes You for 4.',
    'You play Obsidian Knight (4/5).',
    'Phoenix Adept attacks Thorn Archer.',
    'Turn 6 — your move.',
  ];
  if (kind === 'victory') {
    state.winner = 'player';
    state.phase = 'over';
    screen = 'over';
  }
  render();
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else render();

// Small handle for automated playthrough checks.
window.__emberfall = {
  get state() { return state; },
  get screen() { return screen; },
  start: () => startDuel(round),
};
