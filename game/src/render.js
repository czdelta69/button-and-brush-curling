// Drawing the rink from above: pebbled ice, the house, stones with granite
// shading, sweepers and their brush trail, and a scoreboard that carries
// the end, the hammer and every end's score.
import { VIEW, SHEET, TEAMS, COLORS, MATCH } from './config.js';
import { stonesInHouse } from './physics.js';
import { MODES, RIVALS } from './modes.js';

const pebbles = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 900; i++) {
    pebbles.push({
      x: SHEET.left + rand() * (SHEET.right - SHEET.left),
      y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
      r: 0.7 + rand() * 1.5, a: 0.05 + rand() * 0.12,
    });
  }
}

export function drawScene(ctx, state, now) {
  drawBackdrop(ctx);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail);
  if (state.phase === 'aim' || state.phase === 'charge') drawAim(ctx, state, now);
  for (const stone of state.stones) if (!stone.gone) drawStone(ctx, stone, state);
  if (state.delivered && state.delivered.moving && !state.delivered.gone) {
    drawSweepers(ctx, state, now);
  }
  drawScoreboard(ctx, state);
  drawMessage(ctx, state, now);
  if (state.phase === 'title') drawTitle(ctx, state, now);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
}

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#16283a'); g.addColorStop(0.5, '#0d1d2c'); g.addColorStop(1, '#07121d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Timber wall panels of the lantern rink.
  for (let x = 0; x < VIEW.w; x += 86) {
    ctx.fillStyle = 'rgba(255,190,110,0.045)';
    ctx.fillRect(x, 0, 42, VIEW.h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 42, 0, 2, VIEW.h);
  }
  drawLanterns(ctx);
  drawCrowd(ctx);
}

// Warm paper lanterns strung over the sheet — the rink's character.
function drawLanterns(ctx) {
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 138;
    const y = 108 + Math.sin(i * 1.7) * 4;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
    glow.addColorStop(0, 'rgba(255,196,96,0.5)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i % 2 ? '#e8b33c' : '#d96b4a';
    ctx.beginPath(); ctx.ellipse(x, y, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,10,0.55)'; ctx.lineWidth = 1;
    for (const dx of [-8, -4, 0, 4, 8]) {
      ctx.beginPath(); ctx.ellipse(x + dx * 0.4, y, 13 - Math.abs(dx), 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

// Spectator silhouettes along the bottom boards.
function drawCrowd(ctx) {
  let seed = 987654;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let x = 24; x < VIEW.w - 10; x += 26) {
    const y = 692 + rand() * 16;
    ctx.fillStyle = `rgba(${20 + rand() * 40},${34 + rand() * 30},${48 + rand() * 30},0.9)`;
    ctx.beginPath(); ctx.arc(x, y, 8 + rand() * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 9, y + 6, 18, 22);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, COLORS.iceA); ice.addColorStop(0.55, '#e2eff6'); ice.addColorStop(1, COLORS.iceB);
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.clip();
  // Mowing stripes along the sheet.
  for (let x = left, i = 0; x < right; x += 57, i++) {
    if (i % 2) { ctx.fillStyle = 'rgba(70,130,165,0.055)'; ctx.fillRect(x, top, 57, bottom - top); }
  }
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(90,140,170,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(61,107,130,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left, SHEET.teeY); ctx.lineTo(right, SHEET.teeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, top); ctx.lineTo(SHEET.teeX, bottom); ctx.stroke();
  // Hog lines.
  ctx.fillStyle = COLORS.hog;
  ctx.fillRect(SHEET.hogNearX - 3, top, 6, bottom - top);
  ctx.fillRect(SHEET.hogFarX - 3, top, 6, bottom - top);
  // Back line.
  ctx.fillStyle = 'rgba(61,107,130,0.75)';
  ctx.fillRect(SHEET.teeX + SHEET.houseR[0] + 26, top, 3, bottom - top);
  drawHouse(ctx);
  drawHack(ctx);
  ctx.restore();

  ctx.strokeStyle = 'rgba(18,36,47,0.35)'; ctx.lineWidth = 2;
  roundRect(ctx, left, top, right - left, bottom - top, 18); ctx.stroke();
  label(ctx, 'HOG LINE', SHEET.hogFarX, top - 10, 12, COLORS.muted, 'center');
  label(ctx, 'TEE', SHEET.teeX, bottom + 24, 12, COLORS.muted, 'center');
}

function drawHouse(ctx) {
  const rings = [
    [SHEET.houseR[0], COLORS.ringBlue], [SHEET.houseR[1], COLORS.ringWhite],
    [SHEET.houseR[2], COLORS.ringRed], [SHEET.houseR[3], COLORS.ringWhite],
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(18,36,47,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, 3.5, 0, Math.PI * 2); ctx.fill();
}

function drawHack(ctx) {
  ctx.fillStyle = '#274b5e';
  roundRect(ctx, SHEET.hackX - 26, SHEET.teeY - 30, 16, 60, 5); ctx.fill();
  ctx.fillStyle = '#3d6b82';
  roundRect(ctx, SHEET.hackX - 22, SHEET.teeY - 24, 8, 20, 3); ctx.fill();
  roundRect(ctx, SHEET.hackX - 22, SHEET.teeY + 4, 8, 20, 3); ctx.fill();
}

export function label(ctx, text, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function drawBrushTrail(ctx, trail) {
  if (!trail || trail.length < 2) return;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    const fade = i / trail.length;
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + fade * 0.5})`;
    ctx.lineWidth = 7 + fade * 13;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // Brush strokes across the polished path.
    ctx.strokeStyle = `rgba(120,175,205,${fade * 0.35})`;
    ctx.lineWidth = 2;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(b.x - nx * 13, b.y - ny * 13);
    ctx.lineTo(b.x + nx * 13, b.y + ny * 13);
    ctx.stroke();
  }
}

function drawAim(ctx, state, now) {
  const { aimAngle, aimSpeed, aimSpin } = state;
  // Ghost path: where this weight and line would settle, curl included.
  const path = state.previewPath || [];
  ctx.save();
  ctx.setLineDash([3, 11]);
  ctx.strokeStyle = 'rgba(18,36,47,0.55)';
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  if (path.length) {
    const end = path[path.length - 1];
    const pulse = 1 + Math.sin(now / 180) * 0.12;
    ctx.strokeStyle = TEAMS[state.turn].main; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(end.x, end.y, SHEET.stoneR * pulse, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  // The stone on the hack, handle turned with the called curl.
  drawStoneBody(ctx, SHEET.hackX, SHEET.teeY, state.turn, aimSpin * 0.7);
  // Weight meter.
  const frac = (aimSpeed - 250) / (560 - 250);
  const mx = SHEET.hackX - 58, my = SHEET.bottom + 34;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, mx, my, 300, 14, 7); ctx.fill();
  const grad = ctx.createLinearGradient(mx, 0, mx + 300, 0);
  grad.addColorStop(0, '#57b6c9'); grad.addColorStop(0.55, '#e8b33c'); grad.addColorStop(1, '#c62f3b');
  ctx.fillStyle = grad;
  roundRect(ctx, mx, my, Math.max(14, 300 * frac), 14, 7); ctx.fill();
  const drawFrac = (398 - 250) / 310;
  ctx.fillStyle = '#fff';
  ctx.fillRect(mx + 300 * drawFrac - 1, my - 5, 2, 24);
  label(ctx, 'DRAW', mx + 300 * drawFrac, my + 30, 11, COLORS.muted, 'center');
  label(ctx, weightName(aimSpeed), mx, my - 18, 15, COLORS.text, 'left', 800);
  label(ctx, aimSpin < 0 ? 'CURL ⟲ in-turn (A/D)' : 'CURL ⟳ out-turn (A/D)', mx + 300, my - 18, 13, COLORS.muted, 'right');
  void aimAngle;
}

export function weightName(speed) {
  if (speed < 345) return 'GUARD WEIGHT';
  if (speed < 382) return 'DRAW WEIGHT';
  if (speed < 425) return 'TEE WEIGHT';
  if (speed < 475) return 'HIT WEIGHT';
  return 'TAKE-OUT WEIGHT';
}

function drawStone(ctx, stone, state) {
  const counting = state.counting && state.counting.includes(stone);
  if (counting) {
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(stone.x, stone.y, SHEET.stoneR + 5, 0, Math.PI * 2); ctx.stroke();
  }
  drawStoneBody(ctx, stone.x, stone.y, stone.team, stone.angle);
}

function drawStoneBody(ctx, x, y, team, angle) {
  const r = SHEET.stoneR;
  ctx.save();
  ctx.fillStyle = 'rgba(18,36,47,0.28)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 5, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.2, x, y, r);
  granite.addColorStop(0, '#8d9aa3'); granite.addColorStop(0.65, '#5d6a72'); granite.addColorStop(1, '#39444b');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,28,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Running band.
  ctx.strokeStyle = 'rgba(230,240,245,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r - 2.5, 0, Math.PI * 2); ctx.stroke();
  // Coloured handle, turned by the stone's rotation.
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = TEAMS[team].main;
  roundRect(ctx, -r * 0.62, -4.5, r * 1.24, 9, 4.5); ctx.fill();
  ctx.fillStyle = TEAMS[team].dark;
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(-1.4, -1.4, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Two sweepers skating ahead of the stone, brushes scrubbing the ice.
function drawSweepers(ctx, state, now) {
  const st = state.delivered;
  const sp = Math.hypot(st.vx, st.vy) || 1;
  const ux = st.vx / sp, uy = st.vy / sp;
  const nx = -uy, ny = ux;
  const scrub = Math.sin(now / 55) * (state.sweeping ? 13 : 4);
  for (const side of [-1, 1]) {
    const bx = st.x + ux * 34 + nx * side * 17;
    const by = st.y + uy * 34 + ny * side * 17;
    const brushX = bx + ux * scrub, brushY = by + uy * scrub;
    ctx.strokeStyle = state.sweeping ? '#e8b33c' : '#7d99a8';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(brushX, brushY); ctx.stroke();
    ctx.strokeStyle = TEAMS[st.team].main; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(brushX - nx * 11, brushY - ny * 11);
    ctx.lineTo(brushX + nx * 11, brushY + ny * 11);
    ctx.stroke();
    // Skater: shoulders and head from above.
    ctx.fillStyle = TEAMS[st.team].dark;
    ctx.beginPath(); ctx.ellipse(bx, by, 10, 7, Math.atan2(uy, ux), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0c8a8';
    ctx.beginPath(); ctx.arc(bx + ux * 4, by + uy * 4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = TEAMS[st.team].main;
    ctx.beginPath(); ctx.arc(bx + ux * 4, by + uy * 4, 5, Math.PI, Math.PI * 2); ctx.fill();
  }
  if (state.sweeping) {
    label(ctx, 'SWEEPING!', st.x, st.y - 44, 15, '#8a5a00', 'center', 900);
  }
}

function drawScoreboard(ctx, state) {
  const x = 70, y = 18, w = 1140, h = 82;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 1.5; ctx.stroke();

  label(ctx, 'BUTTON & BRUSH II', x + 22, y + 27, 21, COLORS.text, 'left', 900);
  label(ctx, `END ${Math.min(state.end, state.endsTotal)} / ${state.endsTotal} · ${state.mode.name}`, x + 22, y + 58, 14, COLORS.gold, 'left', 800);
  label(ctx, `🔨 HAMMER: ${state.hammer === 0 ? 'YOU' : state.rival.name}`, x + 262, y + 58, 12.5, COLORS.text, 'left', 800);

  // Per-end scores, curling-club style.
  const tableX = x + 520, colW = state.endsTotal > 6 ? 34 : 52;
  label(ctx, 'END', tableX, y + 22, 11, COLORS.muted, 'center');
  for (let e = 0; e < state.endsTotal; e++) {
    label(ctx, String(e + 1), tableX + colW * (e + 1), y + 22, 12,
      e + 1 === state.end ? COLORS.gold : COLORS.muted, 'center', 800);
  }
  label(ctx, 'TOTAL', tableX + colW * (state.endsTotal + 1) + 16, y + 22, 11, COLORS.muted, 'center');
  TEAMS.forEach((team, t) => {
    const rowY = y + 44 + t * 24;
    ctx.fillStyle = team.main;
    ctx.beginPath(); ctx.arc(tableX - 44, rowY, 8, 0, Math.PI * 2); ctx.fill();
    label(ctx, t === 0 ? team.name : state.rival.name.split(' ')[0], tableX - 30, rowY, 14, COLORS.text, 'left', 800);
    for (let e = 0; e < state.endsTotal; e++) {
      const v = state.endScores[e] ? state.endScores[e][t] : null;
      label(ctx, v === null || v === undefined ? '·' : String(v), tableX + colW * (e + 1), rowY, 15,
        v ? COLORS.text : COLORS.muted, 'center', 800);
    }
    label(ctx, String(state.totals[t]), tableX + colW * (state.endsTotal + 1) + 16, rowY, 19, COLORS.gold, 'center', 900);
  });

  // Stones still to throw this end, and whose turn it is.
  const rightX = x + w - 22;
  label(ctx, state.phase === 'title' ? 'FIRST END' : `${state.turn === 0 ? 'YOU' : state.rival.name.split(' ')[0]} TO THROW`,
    rightX, y + 26, 15, TEAMS[state.turn].light, 'right', 900);
  for (let t = 0; t < 2; t++) {
    const left = state.stonesLeft[t];
    for (let i = 0; i < state.stonesPerEnd; i++) {
      const cx = rightX - i * 16, cy = y + 52 + t * 0;
      if (t === 1) continue;
      ctx.fillStyle = i < left ? TEAMS[t].main : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  const aiLeft = state.stonesLeft[1];
  for (let i = 0; i < state.stonesPerEnd; i++) {
    ctx.fillStyle = i < aiLeft ? TEAMS[1].main : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(rightX - i * 16, y + 72, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  // Shot clock bar for the current delivery.
  if (state.phase === 'aim' || state.phase === 'charge') {
    const frac = Math.max(0, state.shotClock / 30);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x + 22, y + h - 9, 210, 4, 2); ctx.fill();
    ctx.fillStyle = frac < 0.25 ? '#c62f3b' : COLORS.gold;
    roundRect(ctx, x + 22, y + h - 9, 210 * frac, 4, 2); ctx.fill();
  }
}

function drawMessage(ctx, state, now) {
  if (!state.message) return;
  const age = now - state.messageAt;
  const alpha = state.frozen ? 1 : age < 2600 ? 1 : Math.max(0, 1 - (age - 2600) / 700);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 25px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(state.message).width + 52;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, VIEW.w / 2 - w / 2, 104, w, 44, 12); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 1.5; ctx.stroke();
  label(ctx, state.message, VIEW.w / 2, 127, 24, COLORS.text, 'center', 800);
  ctx.restore();
}

function drawTitle(ctx, state, now) {
  ctx.fillStyle = 'rgba(6,17,27,0.66)';
  ctx.fillRect(0, 100, VIEW.w, 560);
  label(ctx, 'BUTTON & BRUSH II', VIEW.w / 2, 196, 72, COLORS.text, 'center', 900);
  label(ctx, 'Lantern Rink Championship — sweep physics, hammer ends, three rival skips.',
    VIEW.w / 2, 242, 21, COLORS.gold, 'center', 700);
  // Mode cards, keys 1-3.
  MODES.forEach((mode, i) => {
    const cx = VIEW.w / 2 + (i - 1) * 330, cy = 316;
    const active = state.modeIndex === i;
    ctx.fillStyle = active ? 'rgba(232,179,60,0.92)' : 'rgba(16,38,54,0.92)';
    roundRect(ctx, cx - 152, cy - 42, 304, 84, 14); ctx.fill();
    ctx.strokeStyle = active ? '#fff2cf' : COLORS.panelLine; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, `${i + 1} · ${mode.name}`, cx, cy - 16, 17, active ? '#23180a' : COLORS.text, 'center', 900);
    label(ctx, mode.blurb, cx, cy + 14, 13, active ? '#4a3510' : COLORS.muted, 'center', 650);
  });
  // Rival ladder, Q/W to choose.
  label(ctx, 'RIVAL SKIP  (Q / W)', VIEW.w / 2, 392, 13, COLORS.muted, 'center', 800);
  RIVALS.forEach((rival, i) => {
    const cx = VIEW.w / 2 + (i - 1) * 330, cy = 436;
    const active = state.rivalIndex === i;
    ctx.fillStyle = active ? 'rgba(14,124,134,0.95)' : 'rgba(16,38,54,0.85)';
    roundRect(ctx, cx - 152, cy - 30, 304, 60, 12); ctx.fill();
    ctx.strokeStyle = active ? '#8fd3d9' : COLORS.panelLine; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, `${rival.name} — ${rival.title}`, cx, cy - 9, 14, COLORS.text, 'center', 900);
    label(ctx, rival.motto, cx, cy + 14, 13.5, active ? '#d7f2f4' : COLORS.muted, 'center', 600);
  });
  label(ctx, 'MOUSE aim · HOLD + RELEASE weight · A/D curl · HOLD MOUSE or S to sweep',
    VIEW.w / 2, 512, 18, COLORS.text, 'center', 650);
  const pulse = 0.72 + Math.sin(now / 320) * 0.28;
  ctx.save(); ctx.globalAlpha = pulse;
  label(ctx, 'CLICK OR PRESS SPACE TO PLAY', VIEW.w / 2, 556, 26, COLORS.gold, 'center', 900);
  ctx.restore();
}

function drawMatchEnd(ctx, state) {
  ctx.fillStyle = 'rgba(6,17,27,0.66)';
  ctx.fillRect(0, 100, VIEW.w, 560);
  const [you, ai] = state.totals;
  const headline = you > ai ? 'YOU WIN THE MATCH!' : you < ai ? `${state.rival.name} TAKES IT` : 'A PEEL — ALL SQUARE';
  label(ctx, headline, VIEW.w / 2, 300, 54, COLORS.gold, 'center', 900);
  label(ctx, `Final score  YOU ${you} — ${ai} ${state.rival.name}`, VIEW.w / 2, 364, 30, COLORS.text, 'center', 800);
  label(ctx, 'Click or press R for a rematch', VIEW.w / 2, 430, 20, COLORS.muted, 'center', 650);
}

export function houseSummary(state) {
  const ranked = stonesInHouse(state.stones);
  if (!ranked.length) return 'House is empty';
  const leader = TEAMS[ranked[0].stone.team].name;
  return `${leader} sitting shot`;
}
