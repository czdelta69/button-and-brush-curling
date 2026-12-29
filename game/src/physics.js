// Stone physics: ice drag, curl that grows as the stone slows,
// sweeping that stretches the slide and straightens the line,
// and elastic stone-on-stone collisions for take-outs.
import { SHEET, ICE } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, moving: false, gone: false, touched: false, angle: 0 };
}

export function speedOf(stone) { return Math.hypot(stone.vx, stone.vy); }

export function launch(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;               // -1 curls up-sheet, +1 curls down-sheet
  stone.moving = true;
  stone.touched = false;
}

// Advance every stone by dt seconds. `sweeping` applies to the delivered
// stone while it slides. Returns events worth a sound or a flash.
export function stepStones(stones, dt, sweeping, delivered) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const st of stones) {
      if (st.gone || !st.moving) continue;
      const sp = speedOf(st);
      if (sp <= ICE.stopSpeed) { st.vx = 0; st.vy = 0; st.moving = false; continue; }
      const swept = sweeping && st === delivered;
      const drag = swept ? ICE.sweptFriction : ICE.friction;
      const ux = st.vx / sp, uy = st.vy / sp;
      // Curl bites hardest late: scale by how much speed has bled off.
      const late = Math.min(1, Math.max(0, 1 - sp / 430));
      const curlAcc = (swept ? ICE.sweptCurl : ICE.curl) * st.spin * (0.25 + 0.75 * late);
      st.vx += (-ux * drag - uy * curlAcc) * h;
      st.vy += (-uy * drag + ux * curlAcc) * h;
      st.x += st.vx * h;
      st.y += st.vy * h;
      st.angle += st.spin * h * 1.6;
      bounceOffSheet(st, events);
    }
    collideStones(stones, events);
  }
  for (const st of stones) {
    if (!st.gone && st.moving && speedOf(st) <= ICE.stopSpeed) {
      st.vx = 0; st.vy = 0; st.moving = false;
    }
    if (!st.gone && (st.x > SHEET.right + 26 || st.x < SHEET.left - 30)) st.gone = true;
  }
  return events;
}

function bounceOffSheet(st, events) {
  const r = SHEET.stoneR;
  if (st.y < SHEET.top + r) { st.y = SHEET.top + r; st.vy = Math.abs(st.vy) * ICE.wallBounce; events.push({ type: 'board', stone: st }); }
  if (st.y > SHEET.bottom - r) { st.y = SHEET.bottom - r; st.vy = -Math.abs(st.vy) * ICE.wallBounce; events.push({ type: 'board', stone: st }); }
}

// Equal-mass elastic collisions, with a whisper of energy loss so a
// take-out stone rolls out instead of following through forever.
function collideStones(stones, events) {
  const minD = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.gone) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.gone) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (minD - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = -(1 + ICE.stoneBounce) / 2 * rel;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = b.moving = true;
      a.touched = b.touched = true;
      const hit = Math.abs(rel);
      if (hit > 26) events.push({ type: 'hit', stone: b, strength: Math.min(1, hit / 320) });
    }
  }
}

export function anyMoving(stones) { return stones.some((s) => !s.gone && s.moving); }

// Stones counting toward the score: inside the 12-foot ring, closest first.
export function stonesInHouse(stones) {
  return stones
    .filter((s) => !s.gone)
    .map((s) => ({ stone: s, dist: Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY) }))
    .filter((e) => e.dist <= SHEET.houseR[0] + SHEET.stoneR * 0.4)
    .sort((a, b) => a.dist - b.dist);
}

// Standard end scoring: only the team owning the closest stone scores,
// one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const ranked = stonesInHouse(stones);
  if (!ranked.length) return { team: -1, points: 0, counting: [] };
  const winner = ranked[0].stone.team;
  const counting = [];
  for (const e of ranked) {
    if (e.stone.team !== winner) break;
    counting.push(e.stone);
  }
  return { team: winner, points: counting.length, counting };
}

// Simulate a delivery on a clone, for the AI and the aim preview.
// Returns the settled clone stones.
export function simulate(stones, team, angle, speed, spin, sweepPlan) {
  const clones = stones.filter((s) => !s.gone).map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
  const shot = makeStone(team, SHEET.hackX, SHEET.teeY);
  clones.push(shot);
  launch(shot, angle, speed, spin);
  let t = 0;
  while (anyMoving(clones) && t < 30) {
    const sweeping = sweepPlan ? sweepPlan(shot, t) : false;
    stepStones(clones, 1 / 60, sweeping, shot);
    t += 1 / 60;
  }
  return clones;
}
