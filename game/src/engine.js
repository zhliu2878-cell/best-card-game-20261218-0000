// Emberfall Duels engine: pure match state and rules. The UI (main.js) renders
// this state and animates the events each action returns; the AI picks actions
// through chooseAiAction. No DOM access lives here.
import { CARDS, DECK_RECIPE, OPPONENTS } from './cards.js';
import { makeRng, shuffled } from './rng.js';

export const MAX_BOARD = 5;
export const MAX_HAND = 7;
export const MAX_MANA = 10;

let uidCounter = 1;

function makeSide(name, hp, deckIds) {
  return {
    name, hp, maxHp: hp, mana: 0, maxMana: 0,
    deck: deckIds.slice(), hand: [], board: [], discard: [], fatigue: 0,
  };
}

export function newMatch(round, seed) {
  uidCounter = 1;
  const rng = makeRng(seed + round * 7919);
  const foe = OPPONENTS[Math.min(round, OPPONENTS.length - 1)];
  const state = {
    round, seed, rng, foe, turn: 1, active: 'player', phase: 'play',
    winner: null, log: [], stats: { played: 0, damage: 0, kills: 0, spells: 0 },
    player: makeSide('You', 24, shuffled(DECK_RECIPE, rng)),
    enemy: makeSide(foe.name, foe.hp, shuffled(DECK_RECIPE, rng)),
  };
  drawCards(state, 'player', 4);
  drawCards(state, 'enemy', 4);
  startTurn(state, 'player', true);
  pushLog(state, `Round ${round + 1}: ${foe.name} — ${foe.blurb}`);
  pushLog(state, 'Your turn. Play cards, then attack, then end your turn.');
  return state;
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function other(side) { return side === 'player' ? 'enemy' : 'player'; }

export function drawCards(state, side, count) {
  const s = state[side];
  const events = [];
  for (let i = 0; i < count; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      s.hp -= s.fatigue;
      events.push({ type: 'fatigue', side, amount: s.fatigue });
      pushLog(state, `${s.name} has no cards left — fatigue deals ${s.fatigue}.`);
    } else {
      const id = s.deck.pop();
      if (s.hand.length >= MAX_HAND) {
        s.discard.push(id);
        pushLog(state, `${s.name}'s hand is full — ${CARDS[id].name} is discarded.`);
      } else {
        s.hand.push(id);
        events.push({ type: 'draw', side, cardId: id });
      }
    }
  }
  checkWinner(state);
  return events;
}

export function startTurn(state, side, first = false) {
  const s = state[side];
  state.active = side;
  s.maxMana = Math.min(MAX_MANA, s.maxMana + 1);
  s.mana = s.maxMana;
  for (const c of s.board) c.ready = true;
  if (!first) drawCards(state, side, 1);
}

function checkWinner(state) {
  if (state.winner) return;
  if (state.enemy.hp <= 0 && state.player.hp <= 0) state.winner = 'draw';
  else if (state.enemy.hp <= 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'enemy';
  if (state.winner) state.phase = 'over';
}

function findCreature(state, uid) {
  for (const side of ['player', 'enemy']) {
    const c = state[side].board.find((x) => x.uid === uid);
    if (c) return { side, creature: c };
  }
  return null;
}

function damageCreature(state, side, creature, amount, events) {
  if (amount <= 0) return;
  if (creature.shield) {
    creature.shield = false;
    events.push({ type: 'shieldPop', uid: creature.uid, side });
    pushLog(state, `${creature.name}'s Shield absorbs the blow.`);
    return;
  }
  creature.hp -= amount;
  events.push({ type: 'damage', uid: creature.uid, side, amount });
}

function damageHero(state, side, amount, events, sourceSide) {
  if (amount <= 0) return;
  state[side].hp -= amount;
  events.push({ type: 'heroDamage', side, amount });
  if (sourceSide === 'player') state.stats.damage += amount;
}

function sweepDead(state, events) {
  for (const side of ['player', 'enemy']) {
    const s = state[side];
    const dead = s.board.filter((c) => c.hp <= 0);
    for (const c of dead) {
      events.push({ type: 'death', uid: c.uid, side, name: c.name });
      s.discard.push(c.cardId);
      pushLog(state, `${c.name} falls.`);
      if (side === 'enemy') state.stats.kills += 1;
    }
    s.board = s.board.filter((c) => c.hp > 0);
  }
  checkWinner(state);
}

function healHero(state, side, amount, events) {
  const s = state[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  if (healed > 0) {
    s.hp += healed;
    events.push({ type: 'heal', side, amount: healed });
  }
}

function applyEffect(state, side, effect, targetUid, events) {
  const foeSide = other(side);
  switch (effect) {
    case 'draw1': events.push(...drawCards(state, side, 1)); break;
    case 'draw2': events.push(...drawCards(state, side, 2)); break;
    case 'spark1': damageHero(state, foeSide, 1, events, side); break;
    case 'spark2': damageHero(state, foeSide, 2, events, side); break;
    case 'mend2': healHero(state, side, 2, events); break;
    case 'mendDraw':
      healHero(state, side, 6, events);
      events.push(...drawCards(state, side, 1));
      break;
    case 'wave2':
    case 'waveAll2':
      for (const c of state[foeSide].board.slice()) damageCreature(state, foeSide, c, 2, events);
      break;
    case 'bolt3': {
      if (targetUid === 'hero') damageHero(state, foeSide, 3, events, side);
      else if (targetUid === 'ownHero') damageHero(state, side, 3, events, side);
      else {
        const found = findCreature(state, targetUid);
        if (found) damageCreature(state, found.side, found.creature, 3, events);
      }
      break;
    }
    case 'buff22': {
      const found = findCreature(state, targetUid);
      if (found) {
        found.creature.atk += 2;
        found.creature.hp += 2;
        found.creature.maxHp += 2;
        events.push({ type: 'buff', uid: targetUid, side });
      }
      break;
    }
    case 'aegis':
      for (const c of state[side].board) c.shield = true;
      healHero(state, side, 4, events);
      events.push({ type: 'aegis', side });
      break;
    default: break;
  }
  sweepDead(state, events);
}

// Legal targets for a hand card, as uids plus 'hero' / 'ownHero' sentinels.
export function legalTargets(state, side, card) {
  if (card.kind === 'creature' || card.target === 'none') return [];
  if (card.target === 'friendly') return state[side].board.map((c) => c.uid);
  const foeSide = other(side);
  return ['hero', ...state[foeSide].board.map((c) => c.uid), ...state[side].board.map((c) => c.uid)];
}

export function canPlay(state, side, handIndex) {
  const s = state[side];
  const card = CARDS[s.hand[handIndex]];
  if (!card || state.winner || state.active !== side) return false;
  if (card.cost > s.mana) return false;
  if (card.kind === 'creature' && s.board.length >= MAX_BOARD) return false;
  if (card.kind === 'spell' && card.target === 'friendly' && s.board.length === 0) return false;
  return true;
}

export function playCard(state, side, handIndex, targetUid = null) {
  const events = [];
  if (!canPlay(state, side, handIndex)) return { ok: false, events };
  const s = state[side];
  const card = CARDS[s.hand[handIndex]];
  s.hand.splice(handIndex, 1);
  s.mana -= card.cost;
  if (side === 'player') state.stats.played += 1;
  if (card.kind === 'creature') {
    const creature = {
      uid: uidCounter++, cardId: card.id, name: card.name,
      atk: card.atk, hp: card.hp, maxHp: card.hp,
      keywords: card.keywords.slice(),
      shield: card.keywords.includes('shield'),
      ready: card.keywords.includes('swift'),
      justPlayed: true,
    };
    s.board.push(creature);
    events.push({ type: 'summon', side, uid: creature.uid, cardId: card.id });
    pushLog(state, `${s.name} plays ${card.name} (${card.atk}/${card.hp}).`);
    if (card.battlecry) applyEffect(state, side, card.battlecry, null, events);
  } else {
    s.discard.push(card.id);
    if (side === 'player') state.stats.spells += 1;
    events.push({ type: 'spell', side, cardId: card.id, targetUid });
    pushLog(state, `${s.name} casts ${card.name}.`);
    applyEffect(state, side, card.effect, targetUid, events);
  }
  sweepDead(state, events);
  return { ok: true, events };
}

export function attackTargets(state, side) {
  const foeSide = other(side);
  const guards = state[foeSide].board.filter((c) => c.keywords.includes('guard'));
  if (guards.length > 0) return guards.map((c) => c.uid);
  return ['hero', ...state[foeSide].board.map((c) => c.uid)];
}

export function attack(state, side, attackerUid, targetUid) {
  const events = [];
  const found = findCreature(state, attackerUid);
  if (!found || found.side !== side || state.winner || state.active !== side) return { ok: false, events };
  const attacker = found.creature;
  if (!attacker.ready || attacker.atk <= 0) return { ok: false, events };
  if (!attackTargets(state, side).includes(targetUid)) return { ok: false, events };
  const foeSide = other(side);
  attacker.ready = false;
  events.push({ type: 'attack', side, uid: attackerUid, targetUid });
  if (targetUid === 'hero') {
    damageHero(state, foeSide, attacker.atk, events, side);
    pushLog(state, `${attacker.name} strikes ${state[foeSide].name} for ${attacker.atk}.`);
    if (attacker.keywords.includes('drain')) healHero(state, side, attacker.atk, events);
  } else {
    const defender = findCreature(state, targetUid).creature;
    pushLog(state, `${attacker.name} attacks ${defender.name}.`);
    damageCreature(state, foeSide, defender, attacker.atk, events);
    if (attacker.keywords.includes('drain')) healHero(state, side, attacker.atk, events);
    damageCreature(state, side, attacker, defender.atk, events);
  }
  sweepDead(state, events);
  return { ok: true, events };
}

export function endTurn(state, side) {
  if (state.winner) return { ok: false, events: [] };
  for (const c of state[side].board) c.justPlayed = false;
  const next = other(side);
  if (next === 'player') state.turn += 1;
  startTurn(state, next);
  pushLog(state, next === 'player' ? `Turn ${state.turn} — your move.` : `${state.enemy.name} takes a turn.`);
  return { ok: true, events: [{ type: 'turn', side: next }] };
}

// ---- AI ---------------------------------------------------------------------
// One action at a time so the UI can animate each step. Skill scales how often
// the AI takes the greedy best line instead of a plausible random one.
export function chooseAiAction(state) {
  const side = 'enemy';
  const s = state.enemy;
  const skill = state.foe.skill;
  const smart = state.rng() < skill;

  // 1. Play cards: most expensive affordable first (novice: random order).
  const playable = s.hand.map((_, i) => i).filter((i) => canPlay(state, side, i));
  if (playable.length > 0) {
    let pick = playable[0];
    if (smart) {
      pick = playable.slice().sort((a, b) => CARDS[s.hand[b]].cost - CARDS[s.hand[a]].cost)[0];
      // Hold a bolt when nothing is worth 3 damage and the hero is healthy.
      const card = CARDS[s.hand[pick]];
      if (card.id === 'sparkBolt' && state.player.board.every((c) => c.hp > 3) && state.player.hp > 6
          && playable.length > 1) {
        pick = playable.find((i) => i !== pick);
      }
      if (card.id === 'tempestWave' && state.player.board.length < 2 && playable.length > 1) {
        pick = playable.find((i) => i !== pick);
      }
    } else {
      pick = playable[Math.floor(state.rng() * playable.length)];
    }
    const card = CARDS[s.hand[pick]];
    let target = null;
    if (card.target === 'any') {
      const best = state.player.board.slice().sort((a, b) => b.atk - a.atk)[0];
      target = best && best.hp <= 3 ? best.uid : 'hero';
      if (!smart && state.rng() < 0.4) target = 'hero';
    } else if (card.target === 'friendly') {
      const best = s.board.slice().sort((a, b) => b.atk - a.atk)[0];
      target = best ? best.uid : null;
    }
    return { kind: 'play', handIndex: pick, targetUid: target };
  }

  // 2. Attack with every ready creature.
  const ready = s.board.filter((c) => c.ready && c.atk > 0);
  if (ready.length > 0) {
    const attacker = ready[0];
    const targets = attackTargets(state, side);
    let target = targets[0];
    if (smart) {
      const lethal = ready.reduce((sum, c) => sum + c.atk, 0) >= state.player.hp
        && !state.player.board.some((c) => c.keywords.includes('guard'));
      const killable = state.player.board
        .filter((c) => targets.includes(c.uid) && c.hp <= attacker.atk && !c.shield)
        .sort((a, b) => b.atk - a.atk)[0];
      if (lethal) target = 'hero';
      else if (killable && (killable.atk >= 3 || attacker.hp <= killable.atk)) target = killable.uid;
      else if (targets.includes('hero')) target = 'hero';
      else target = targets.slice().sort((a, b) => {
        const ca = state.player.board.find((c) => c.uid === a);
        const cb = state.player.board.find((c) => c.uid === b);
        return (cb ? cb.atk : 0) - (ca ? ca.atk : 0);
      })[0];
    } else {
      target = targets[Math.floor(state.rng() * targets.length)];
    }
    return { kind: 'attack', attackerUid: attacker.uid, targetUid: target };
  }

  return { kind: 'end' };
}

export function scoreFor(state) {
  const s = state.stats;
  return s.damage * 10 + s.kills * 25 + s.played * 5 + s.spells * 8
    + Math.max(0, state.player.hp) * 4 - state.turn * 3;
}
