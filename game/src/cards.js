// Emberfall Duels — the card pool. Every card is original to this game.
// kind: 'creature' | 'spell'. Keywords: swift (attacks at once), guard (must be
// attacked first), shield (ignores the first damage), drain (heals your hero
// for the damage it deals). battlecry / spell effects are resolved in engine.js.
export const CARDS = {
  emberImp:      { id:'emberImp', name:'Ember Imp', kind:'creature', cost:1, atk:2, hp:1, tribe:'Imp', hue:18,
                   keywords:['swift'], text:'Swift. A spark with opinions.' },
  tideSprite:    { id:'tideSprite', name:'Tide Sprite', kind:'creature', cost:1, atk:1, hp:3, tribe:'Sprite', hue:196,
                   keywords:[], battlecry:'draw1', text:'Arrival: draw a card.' },
  stoneSquire:   { id:'stoneSquire', name:'Stone Squire', kind:'creature', cost:2, atk:2, hp:3, tribe:'Golem', hue:42,
                   keywords:['guard'], text:'Guard. Holds the gate, politely.' },
  thornArcher:   { id:'thornArcher', name:'Thorn Archer', kind:'creature', cost:2, atk:3, hp:2, tribe:'Elf', hue:128,
                   keywords:[], battlecry:'spark1', text:'Arrival: 1 damage to enemy hero.' },
  mistPanther:   { id:'mistPanther', name:'Mist Panther', kind:'creature', cost:3, atk:4, hp:2, tribe:'Beast', hue:262,
                   keywords:['swift'], text:'Swift. You hear it after it leaves.' },
  coralGolem:    { id:'coralGolem', name:'Coral Golem', kind:'creature', cost:3, atk:2, hp:6, tribe:'Golem', hue:336,
                   keywords:['guard','shield'], text:'Guard. Shield. Reef with a grudge.' },
  runeCleric:    { id:'runeCleric', name:'Rune Cleric', kind:'creature', cost:3, atk:2, hp:4, tribe:'Cleric', hue:52,
                   keywords:[], battlecry:'mend2', text:'Arrival: restore 2 health.' },
  stormRoc:      { id:'stormRoc', name:'Storm Roc', kind:'creature', cost:4, atk:4, hp:4, tribe:'Bird', hue:212,
                   keywords:[], battlecry:'spark2', text:'Arrival: 2 damage to enemy hero.' },
  obsidianKnight:{ id:'obsidianKnight', name:'Obsidian Knight', kind:'creature', cost:4, atk:4, hp:5, tribe:'Knight', hue:276,
                   keywords:['shield'], text:'Shield. Black glass, bright oath.' },
  verdantTitan:  { id:'verdantTitan', name:'Verdant Titan', kind:'creature', cost:5, atk:5, hp:7, tribe:'Titan', hue:104,
                   keywords:['guard'], text:'Guard. The forest, standing up.' },
  phoenixAdept:  { id:'phoenixAdept', name:'Phoenix Adept', kind:'creature', cost:5, atk:5, hp:4, tribe:'Phoenix', hue:28,
                   keywords:['drain'], text:'Drain. Burns, then mends.' },
  abyssKraken:   { id:'abyssKraken', name:'Abyss Kraken', kind:'creature', cost:6, atk:6, hp:8, tribe:'Kraken', hue:186,
                   keywords:[], battlecry:'wave2', text:'Arrival: 2 damage to all enemy creatures.' },
  solarDragon:   { id:'solarDragon', name:'Solar Dragon', kind:'creature', cost:7, atk:7, hp:7, tribe:'Dragon', hue:38,
                   keywords:['swift'], text:'Swift. Dawn, arriving early.' },
  sparkBolt:     { id:'sparkBolt', name:'Spark Bolt', kind:'spell', cost:1, tribe:'Spell', hue:48,
                   target:'any', effect:'bolt3', text:'Deal 3 damage to any target.' },
  mend:          { id:'mend', name:'Mend', kind:'spell', cost:2, tribe:'Spell', hue:140,
                   target:'none', effect:'mendDraw', text:'Restore 6 health. Draw a card.' },
  warBanner:     { id:'warBanner', name:'War Banner', kind:'spell', cost:2, tribe:'Spell', hue:0,
                   target:'friendly', effect:'buff22', text:'Give a friendly creature +2/+2.' },
  arcaneInsight: { id:'arcaneInsight', name:'Arcane Insight', kind:'spell', cost:3, tribe:'Spell', hue:250,
                   target:'none', effect:'draw2', text:'Draw 2 cards.' },
  tempestWave:   { id:'tempestWave', name:'Tempest Wave', kind:'spell', cost:4, tribe:'Spell', hue:204,
                   target:'none', effect:'waveAll2', text:'Deal 2 damage to all enemy creatures.' },
  aegisBloom:    { id:'aegisBloom', name:'Aegis Bloom', kind:'spell', cost:5, tribe:'Spell', hue:160,
                   target:'none', effect:'aegis', text:'Your creatures gain Shield. Restore 4 health.' },
};

// One shared 26-card recipe for both duelists; the seeded shuffle decides the rest.
export const DECK_RECIPE = [
  'emberImp','emberImp','tideSprite','tideSprite','sparkBolt','sparkBolt',
  'stoneSquire','stoneSquire','thornArcher','thornArcher','warBanner','mend',
  'mistPanther','coralGolem','runeCleric','runeCleric','arcaneInsight',
  'stormRoc','obsidianKnight','obsidianKnight','tempestWave',
  'verdantTitan','phoenixAdept','aegisBloom','abyssKraken','solarDragon',
];

export const OPPONENTS = [
  { name:'Pell the Novice', title:'Round 1 · Novice', hp:20, skill:0.35, hue:150,
    blurb:'Learning the ropes, still dangerous with a dragon.' },
  { name:'Vexa the Adept', title:'Round 2 · Adept', hp:24, skill:0.7, hue:272,
    blurb:'Trades cleanly and saves her bolts for your best creature.' },
  { name:'Archon Malach', title:'Round 3 · Archon', hp:28, skill:1, hue:356,
    blurb:'The Emberfall champion. Every point of damage is planned.' },
];

export const KEYWORD_LABEL = { swift:'Swift', guard:'Guard', shield:'Shield', drain:'Drain' };
