// Original inline-SVG card art: one simple emblem per tribe, tinted by the
// card's hue over a layered gradient scene. No image files are loaded.
const EMBLEMS = {
  Imp:      '<path d="M50 18 L62 44 L86 34 L70 58 L84 84 L50 70 L16 84 L30 58 L14 34 L38 44 Z"/>',
  Sprite:   '<circle cx="50" cy="46" r="17"/><path d="M36 40 Q10 22 14 48 Q28 58 38 52 Z"/><path d="M64 40 Q90 22 86 48 Q72 58 62 52 Z"/><path d="M44 62 Q50 84 56 62 L50 92 Z"/>',
  Golem:    '<path d="M32 30 L68 30 L78 52 L66 86 L34 86 L22 52 Z"/><circle cx="41" cy="50" r="5" class="eye"/><circle cx="59" cy="50" r="5" class="eye"/><path d="M38 68 L62 68 L56 76 L44 76 Z" class="eye"/>',
  Elf:      '<path d="M50 12 L58 44 L88 30 L64 56 L80 88 L50 68 L20 88 L36 56 L12 30 L42 44 Z"/>',
  Beast:    '<path d="M18 70 Q14 38 44 30 L40 16 L56 26 Q84 28 86 52 L70 58 Q78 74 64 84 L56 68 L34 72 L30 86 L20 84 Z"/><circle cx="66" cy="42" r="4" class="eye"/>',
  Cleric:   '<circle cx="50" cy="30" r="13"/><path d="M50 44 L66 88 L34 88 Z"/><path d="M50 52 L50 76 M40 62 L60 62" class="line"/>',
  Bird:     '<path d="M50 58 Q20 20 8 26 Q22 58 44 66 Q30 76 22 90 Q44 84 50 74 Q56 84 78 90 Q70 76 56 66 Q78 58 92 26 Q80 20 50 58 Z"/>',
  Knight:   '<path d="M50 10 L76 22 L76 52 Q76 78 50 92 Q24 78 24 52 L24 22 Z"/><path d="M50 24 L50 78 M34 42 L66 42" class="line"/>',
  Titan:    '<path d="M50 14 L62 34 L84 30 L70 52 L80 88 L58 76 L50 90 L42 76 L20 88 L30 52 L16 30 L38 34 Z"/>',
  Phoenix:  '<path d="M50 8 Q66 34 58 52 Q78 40 88 18 Q92 52 68 68 Q82 76 84 90 Q62 82 50 66 Q38 82 16 90 Q18 76 32 68 Q8 52 12 18 Q22 40 42 52 Q34 34 50 8 Z"/>',
  Kraken:   '<circle cx="50" cy="40" r="21"/><path d="M32 56 Q24 78 14 84 M44 60 Q42 82 34 90 M56 60 Q58 82 66 90 M68 56 Q76 78 86 84" class="line"/><circle cx="42" cy="38" r="4" class="eye"/><circle cx="58" cy="38" r="4" class="eye"/>',
  Dragon:   '<path d="M30 84 Q22 48 48 34 L38 14 L58 28 Q84 30 88 52 L70 56 Q80 70 66 84 L56 66 L40 70 Z"/><path d="M48 34 Q30 12 12 16 Q26 40 42 46 Z"/><circle cx="70" cy="42" r="4" class="eye"/>',
  Spell:    '<path d="M50 8 L59 38 L90 40 L65 58 L74 90 L50 70 L26 90 L35 58 L10 40 L41 38 Z"/>',
};

export function cardArt(card) {
  const h = card.hue;
  const emblem = EMBLEMS[card.tribe] || EMBLEMS.Spell;
  return `<svg viewBox="0 0 100 100" class="art-svg" aria-hidden="true">
    <defs><linearGradient id="g-${card.id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="hsl(${h},72%,46%)"/>
      <stop offset="0.55" stop-color="hsl(${(h + 40) % 360},68%,30%)"/>
      <stop offset="1" stop-color="hsl(${(h + 90) % 360},62%,18%)"/>
    </linearGradient></defs>
    <rect width="100" height="100" fill="url(#g-${card.id})"/>
    <circle cx="78" cy="20" r="13" fill="hsla(${h},90%,82%,0.55)"/>
    <path d="M0 78 L26 58 L46 74 L66 54 L100 76 L100 100 L0 100 Z" fill="hsla(${(h + 60) % 360},55%,14%,0.55)"/>
    <g fill="hsla(${h},85%,88%,0.92)" stroke="hsla(${h},70%,16%,0.65)" stroke-width="1.6">${emblem}</g>
    <style>.eye{fill:hsl(${h},70%,16%);stroke:none}.line{fill:none;stroke:hsla(${h},85%,88%,0.95);stroke-width:5;stroke-linecap:round}</style>
  </svg>`;
}

export function heroArt(hue, initial) {
  return `<svg viewBox="0 0 100 100" class="hero-svg" aria-hidden="true">
    <defs><radialGradient id="hero-${hue}" cx="0.38" cy="0.3" r="0.95">
      <stop offset="0" stop-color="hsl(${hue},80%,62%)"/>
      <stop offset="1" stop-color="hsl(${hue},72%,26%)"/>
    </radialGradient></defs>
    <circle cx="50" cy="50" r="47" fill="url(#hero-${hue})"/>
    <path d="M50 14 L60 38 L86 40 L66 56 L73 82 L50 66 L27 82 L34 56 L14 40 L40 38 Z" fill="hsla(${hue},90%,90%,0.28)"/>
    <text x="50" y="63" text-anchor="middle" font-size="36" font-weight="800" fill="#fff7e8">${initial}</text>
  </svg>`;
}
