// The teal skip. It reads the house, tries a spread of draws, guards and
// take-outs through the same physics the player gets, and plays the shot
// whose settled stones leave it best off. A little execution noise keeps
// it human: it can miss, and the hammer end is where it earns its keep.
import { SHEET, ICE } from './config.js';
import { simulate, scoreEnd, stonesInHouse } from './physics.js';

function settledValue(stones, team, stonesLeftAfter, hammerTeam) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 10;
  else if (result.team !== -1) value -= result.points * 10;
  // Stones sitting in the house are future points and future trouble.
  for (const e of stonesInHouse(stones)) {
    const closeness = 1 - e.dist / (SHEET.houseR[0] + 6);
    value += (e.stone.team === team ? 1 : -1) * closeness * 2.2;
  }
  // Guards in front of the house protect a lead; with the hammer and
  // stones to come, keeping the house open matters more.
  const guards = stones.filter((s) => !s.gone && s.x > SHEET.hogFarX && s.x < SHEET.teeX - SHEET.houseR[0]
    && Math.abs(s.y - SHEET.teeY) < 120);
  for (const g of guards) value += (g.team === team ? 0.7 : -0.7);
  if (hammerTeam === team && stonesLeftAfter > 0) value += 0.4;
  return value;
}

function angleTo(x, y) { return Math.atan2(y - SHEET.teeY, x - SHEET.hackX); }

// Candidate deliveries: draws to spots in and around the house, guards,
// and take-out weight at every opposing stone that matters.
function candidates(stones, team) {
  const list = [];
  const spots = [
    [SHEET.teeX, SHEET.teeY], [SHEET.teeX - 34, SHEET.teeY - 30], [SHEET.teeX - 34, SHEET.teeY + 30],
    [SHEET.teeX + 40, SHEET.teeY], [SHEET.teeX - 70, SHEET.teeY], [SHEET.teeX - 10, SHEET.teeY - 62],
    [SHEET.teeX - 10, SHEET.teeY + 62],
  ];
  for (const [x, y] of spots) {
    for (const spin of [-1, 1]) {
      // Aim off-line against the curl, like a skip calling the broom.
      list.push({ angle: angleTo(x, y - spin * 46), speed: ICE.drawSpeed + (x - SHEET.teeX) * 0.35, spin, kind: 'draw' });
    }
  }
  for (const gy of [SHEET.teeY - 52, SHEET.teeY, SHEET.teeY + 52]) {
    list.push({ angle: angleTo(SHEET.teeX - 215, gy), speed: ICE.drawSpeed - 58, spin: gy < SHEET.teeY ? 1 : -1, kind: 'guard' });
  }
  for (const s of stones) {
    if (s.gone || s.team === team) continue;
    const inPlay = Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY) < SHEET.houseR[0] + 70;
    if (!inPlay) continue;
    for (const spin of [-1, 1]) {
      list.push({ angle: angleTo(s.x, s.y - spin * 18), speed: 505, spin, kind: 'takeout' });
      list.push({ angle: angleTo(s.x, s.y - spin * 26), speed: 452, spin, kind: 'hit-and-roll' });
    }
  }
  return list;
}

const STYLE_BONUS = {
  draw: { draw: 2.2, guard: 0.9, 'hit-and-roll': -0.4, takeout: -1.4 },
  balanced: { draw: 1.3, guard: 0.9, 'hit-and-roll': 0.1, takeout: -0.7 },
  takeout: { draw: 0.2, guard: 0.2, 'hit-and-roll': 0.9, takeout: 0.8 },
};

export function chooseShot(stones, team, stonesLeftAfter, hammerTeam, rng, rival = null) {
  const style = STYLE_BONUS[rival ? rival.callStyle : 'balanced'];
  const noiseScale = rival ? rival.noise : 1;
  let best = null;
  for (const cand of candidates(stones, team)) {
    for (const speedTrim of [-9, 0, 9]) {
      const settled = simulate(stones, team, cand.angle, cand.speed + speedTrim, cand.spin, null);
      const styleBonus = style[cand.kind] || 0;
      const value = settledValue(settled, team, stonesLeftAfter, hammerTeam) + styleBonus;
      if (!best || value > best.value) best = { ...cand, speed: cand.speed + speedTrim, value };
    }
  }
  // Execution noise: small on draws, larger when it throws heat.
  const wobble = (best.kind === 'takeout' ? 0.0038 : 0.0026) * noiseScale;
  best.angle += (rng() * 2 - 1) * wobble;
  best.speed += (rng() * 2 - 1) * (best.kind === 'takeout' ? 9 : 6) * noiseScale;
  best.speed = Math.max(ICE.minSpeed, Math.min(ICE.maxSpeed, best.speed));
  return best;
}

export function shotCallLabel(shot) {
  if (!shot) return '';
  if (shot.kind === 'takeout') return 'Take-out weight!';
  if (shot.kind === 'hit-and-roll') return 'Hit and roll…';
  if (shot.kind === 'guard') return 'Guard up front.';
  return 'Draw to the house.';
}
