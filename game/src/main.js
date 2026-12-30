// Button & Brush — match flow: ends, hammer, alternating deliveries,
// hog-line and out-the-back rules, end scoring, and the AI's turns.
// Screenshot scenes (?shot=cover|aim|sweep|end) pose real game states so
// the entry pictures are honest renders of this code.
import { SHEET, ICE, MATCH, TEAMS } from './config.js';
import { makeStone, launch, stepStones, anyMoving, scoreEnd, simulate, speedOf } from './physics.js';
import { chooseShot, shotCallLabel } from './ai.js';
import { drawScene, houseSummary } from './render.js';
import { attachInput } from './input.js';
import { initAudio, setSlideSound, stoneClick, releaseThump, endChime } from './audio.js';
import { MODES, RIVALS, modeByIndex, rivalByIndex, DRILL_SETUPS } from './modes.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let rngState = (Number(params.get('seed')) || 20261229) >>> 0;
const rng = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; };

const state = {
  phase: 'title',            // title | aim | charge | sliding | aiThink | endBreak | matchEnd
  end: 1, hammer: 1, turn: 0,
  stones: [], delivered: null, trail: [],
  stonesLeft: [MATCH.stonesPerEnd, MATCH.stonesPerEnd],
  endScores: [], totals: [0, 0], counting: [],
  aimAngle: 0, aimSpeed: ICE.drawSpeed, aimSpin: 1, chargeDir: 1,
  previewPath: [], sweeping: false, sweepKey: false, mouseDown: false,
  shotClock: 30, message: '', messageAt: 0, phaseAt: performance.now(),
  aiShot: null, lastScorer: -1,
  modeIndex: 0, rivalIndex: 1, mode: MODES[0], rival: RIVALS[1],
  endsTotal: MATCH.ends, stonesPerEnd: MATCH.stonesPerEnd,
};

function say(text) { state.message = text; state.messageAt = performance.now(); }
function setPhase(phase) { state.phase = phase; state.phaseAt = performance.now(); }

function startMatch() {
  state.mode = modeByIndex(state.modeIndex);
  state.rival = rivalByIndex(state.rivalIndex);
  state.endsTotal = state.mode.ends;
  state.stonesPerEnd = state.mode.stonesPerEnd;
  state.end = 1; state.hammer = 1; state.totals = [0, 0]; state.endScores = [];
  startEnd();
}

function startEnd() {
  state.stones = []; state.delivered = null; state.trail = []; state.counting = [];
  state.stonesLeft = [state.stonesPerEnd, state.stonesPerEnd];
  if (state.mode.id === 'drills') {
    const setup = DRILL_SETUPS[(state.end - 1) % DRILL_SETUPS.length];
    for (const p of setup) {
      const s = makeStone(p.team, SHEET.teeX + p.dx, SHEET.teeY + p.dy);
      s.touched = true; s.angle = 0.7;
      state.stones.push(s);
    }
    state.hammer = 0;
  }
  state.counting = scoreEnd(state.stones).counting;
  state.turn = 1 - state.hammer;      // hammer throws last
  beginTurn();
  say(state.mode.id === 'drills'
    ? `Drill ${state.end} — last stone decides. Steal it!`
    : `End ${state.end} — ${state.hammer === 0 ? 'YOU' : state.rival.name} has the hammer 🔨`);
}

function beginTurn() {
  state.shotClock = 30;
  state.aimAngle = 0; state.aimSpeed = ICE.drawSpeed; state.aimSpin = 1;
  state.sweeping = false;
  updatePreview();
  if (state.turn === 1) {
    setPhase('aiThink');
  } else {
    setPhase('aim');
  }
}

function updatePreview() {
  const settled = simulate(state.stones, state.turn, state.aimAngle, state.aimSpeed, state.aimSpin, null);
  const shot = settled[settled.length - 1];
  // Re-run in steps to record the ghost path the aim line follows.
  const path = [{ x: SHEET.hackX, y: SHEET.teeY }];
  const clones = state.stones.filter((s) => !s.gone).map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
  const ghost = makeStone(state.turn, SHEET.hackX, SHEET.teeY);
  clones.push(ghost);
  launch(ghost, state.aimAngle, state.aimSpeed, state.aimSpin);
  let guard = 0;
  while (anyMoving(clones) && guard++ < 60 * 20) {
    stepStones(clones, 1 / 60, false, ghost);
    if (guard % 4 === 0 && !ghost.gone) path.push({ x: ghost.x, y: ghost.y });
  }
  if (!shot.gone) path.push({ x: shot.x, y: shot.y });
  state.previewPath = path;
}

function deliver(angle, speed, spin) {
  const stone = makeStone(state.turn, SHEET.hackX, SHEET.teeY);
  state.stones.push(stone);
  state.delivered = stone;
  state.trail = [];
  state.stonesLeft[state.turn] -= 1;
  launch(stone, angle, speed, spin);
  releaseThump();
  setPhase('sliding');
}

function finishDelivery() {
  const stone = state.delivered;
  // Hog-line rule: a stone that stops short of the far hog without
  // touching anything is pulled from play.
  if (stone && !stone.gone && !stone.touched && stone.x < SHEET.hogFarX) {
    stone.gone = true;
    say('Hogged! Pulled from play.');
  }
  state.counting = scoreEnd(state.stones).counting;
  const thrown = state.stonesPerEnd * 2 - state.stonesLeft[0] - state.stonesLeft[1];
  if (thrown >= state.stonesPerEnd * 2) { finishEnd(); return; }
  state.turn = 1 - state.turn;
  if (state.stonesLeft[state.turn] === 0) state.turn = 1 - state.turn;
  beginTurn();
  if (state.turn === 0) say(`${houseSummary(state)} — your stone.`);
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = [0, 0];
  if (result.team !== -1) {
    row[result.team] = result.points;
    state.totals[result.team] += result.points;
    state.hammer = 1 - result.team;   // blanked or scored-against keeps it simple:
    state.lastScorer = result.team;   // the team that did not score gets hammer
  } else {
    state.lastScorer = -1;            // blank end: hammer stays
  }
  state.endScores[state.end - 1] = row;
  endChime(result.team === 0);
  say(result.team === -1
    ? `End ${state.end} blanked — hammer stays with ${TEAMS[state.hammer].name}.`
    : `${TEAMS[result.team].name} scores ${result.points} in end ${state.end}!`);
  setPhase(state.end >= state.endsTotal ? 'matchEnd' : 'endBreak');
}

function aiDeliver() {
  const shot = chooseShot(state.stones, 1, state.stonesLeft[1] - 1, state.hammer, rng, state.rival);
  state.aiShot = shot;
  say(`${state.rival.name} calls: ${shotCallLabel(shot)}`);
  deliver(shot.angle, shot.speed, shot.spin);
}

// ---- input -------------------------------------------------------------
attachInput(canvas, {
  onMove(p) {
    if (state.phase !== 'aim' && state.phase !== 'charge') return;
    const dy = p.y - SHEET.teeY;
    state.aimAngle = Math.max(-0.16, Math.min(0.16, Math.atan2(dy, Math.max(120, p.x - SHEET.hackX))));
    updatePreview();
  },
  onDown() {
    initAudio();
    state.mouseDown = true;
    if (state.phase === 'title') { startMatch(); return; }
    if (state.phase === 'matchEnd') { startMatch(); return; }
    if (state.phase === 'endBreak') { state.end += 1; startEnd(); return; }
    if (state.phase === 'aim' && state.turn === 0) {
      state.aimSpeed = ICE.minSpeed; state.chargeDir = 1;
      setPhase('charge');
    }
  },
  onUp() {
    state.mouseDown = false;
    if (state.phase === 'charge' && state.turn === 0) {
      deliver(state.aimAngle, state.aimSpeed, state.aimSpin);
    }
  },
  onKey(code, down) {
    if (code === 'KeyS') state.sweepKey = down;
    if (!down) return;
    initAudio();
    if (code === 'KeyR') { startMatch(); return; }
    if (state.phase === 'title') {
      if (code === 'Digit1') state.modeIndex = 0;
      if (code === 'Digit2') state.modeIndex = 1;
      if (code === 'Digit3') state.modeIndex = 2;
      if (code === 'KeyQ') state.rivalIndex = Math.max(0, state.rivalIndex - 1);
      if (code === 'KeyW') state.rivalIndex = Math.min(RIVALS.length - 1, state.rivalIndex + 1);
      state.mode = modeByIndex(state.modeIndex);
      state.rival = rivalByIndex(state.rivalIndex);
      state.endsTotal = state.mode.ends;
      state.stonesPerEnd = state.mode.stonesPerEnd;
      if (code === 'Space') startMatch();
      return;
    }
    if (state.phase === 'endBreak' && (code === 'Space' || code === 'Enter')) {
      state.end += 1; startEnd(); return;
    }
    if (state.phase !== 'aim' || state.turn !== 0) return;
    if (code === 'KeyA') { state.aimSpin = -1; updatePreview(); }
    if (code === 'KeyD') { state.aimSpin = 1; updatePreview(); }
    if (code === 'ArrowUp') { state.aimAngle -= 0.0035; updatePreview(); }
    if (code === 'ArrowDown') { state.aimAngle += 0.0035; updatePreview(); }
    if (code === 'ArrowLeft') { state.aimSpeed = Math.max(ICE.minSpeed, state.aimSpeed - 6); updatePreview(); }
    if (code === 'ArrowRight') { state.aimSpeed = Math.min(ICE.maxSpeed, state.aimSpeed + 6); updatePreview(); }
    if (code === 'Space') deliver(state.aimAngle, state.aimSpeed, state.aimSpin);
  },
});

// ---- main loop ---------------------------------------------------------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.phase === 'charge') {
    state.aimSpeed += state.chargeDir * dt * 265;
    if (state.aimSpeed >= ICE.maxSpeed) { state.aimSpeed = ICE.maxSpeed; state.chargeDir = -1; }
    if (state.aimSpeed <= ICE.minSpeed) { state.aimSpeed = ICE.minSpeed; state.chargeDir = 1; }
    updatePreview();
  }
  if ((state.phase === 'aim' || state.phase === 'charge') && state.turn === 0) {
    state.shotClock -= dt;
    if (state.shotClock <= 0) {
      say('Shot clock! Stone forfeited.');
      state.stonesLeft[0] -= 1;
      state.turn = 1;
      if (state.stonesLeft[0] + state.stonesLeft[1] === 0) finishEnd(); else beginTurn();
    }
  }
  if (state.phase === 'aiThink' && now - state.phaseAt > 1150) aiDeliver();
  if (state.phase === 'endBreak' && now - state.phaseAt > 4200) { state.end += 1; startEnd(); }

  if (state.phase === 'sliding' && !state.frozen) {
    const playerStone = state.delivered && state.delivered.team === 0;
    state.sweeping = playerStone && (state.mouseDown || state.sweepKey);
    // The AI sweeps its own draws when they look light.
    if (!playerStone && state.delivered && state.aiShot && state.aiShot.kind === 'draw') {
      state.sweeping = speedOf(state.delivered) < 190 && state.delivered.x < SHEET.teeX - 120;
    }
    const events = stepStones(state.stones, dt, state.sweeping, state.delivered);
    for (const e of events) if (e.type === 'hit') stoneClick(e.strength);
    if (state.delivered && !state.delivered.gone && state.delivered.moving) {
      state.trail.push({ x: state.delivered.x, y: state.delivered.y });
      if (state.trail.length > 90) state.trail.shift();
    }
    setSlideSound(state.delivered ? speedOf(state.delivered) : 0, state.sweeping);
    if (!anyMoving(state.stones)) {
      setSlideSound(0, false);
      state.sweeping = false;
      finishDelivery();
    }
  }

  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}

// ---- posed scenes for the entry screenshots ----------------------------
function poseStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.angle = angle; s.touched = true;
  state.stones.push(s);
  return s;
}

function poseShotScene(kind) {
  state.modeIndex = 0; state.rivalIndex = 2;
  state.mode = modeByIndex(0); state.rival = rivalByIndex(2);
  state.endsTotal = 8; state.stonesPerEnd = 8;
  state.end = 5; state.hammer = 0; state.totals = [5, 4];
  state.endScores = [[2, 0], [0, 2], [1, 0], [2, 2]];
  state.stonesLeft = [2, 2];
  state.turn = 0;
  poseStone(1, SHEET.teeX + 8, SHEET.teeY - 14, 0.4);          // teal sitting shot
  poseStone(0, SHEET.teeX - 30, SHEET.teeY + 26, 1.1);         // crimson second
  poseStone(0, SHEET.teeX + 52, SHEET.teeY + 40, 2.0);
  poseStone(1, SHEET.teeX - 66, SHEET.teeY - 44, 0.9);
  poseStone(0, SHEET.teeX - 196, SHEET.teeY - 8, 0.2);         // guard
  poseStone(1, SHEET.teeX - 150, SHEET.teeY + 74, 1.7);
  poseStone(0, SHEET.teeX + 96, SHEET.teeY - 58, 2.6);
  poseStone(1, SHEET.teeX + 20, SHEET.teeY + 88, 0.1);
  state.counting = scoreEnd(state.stones).counting;

  if (kind === 'cover' || kind === 'sweep') {
    // A crimson draw sliding in with the brushes working and a polished
    // trail behind it — the whole game in one frame.
    const shot = poseStone(0, kind === 'cover' ? 688 : 806, SHEET.teeY + 58, 0.8);
    shot.vx = 168; shot.vy = -20; shot.spin = -1; shot.moving = true;
    state.delivered = shot;
    state.sweeping = true;
    state.stonesLeft = [1, 2];
    state.trail = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      state.trail.push({
        x: 392 + t * (shot.x - 392),
        y: SHEET.teeY + 104 - t * 46 + Math.sin(t * 5) * 4,
      });
    }
    setPhase('sliding');
    say('Sweep! Draw curling to the button — hammer end!');
    state.messageAt = performance.now();
  } else if (kind === 'aim') {
    state.aimAngle = -0.028; state.aimSpeed = 452; state.aimSpin = 1;
    updatePreview();
    setPhase('aim');
    say('Hit weight called — take out Ingrid’s shot stone!');
    state.messageAt = performance.now();
  } else if (kind === 'end') {
    state.endScores = [[2, 0], [0, 2], [1, 0], [2, 2], [2, 0]];
    state.totals = [7, 4];
    state.end = 5; state.hammer = 1;
    state.stonesLeft = [0, 0];
    setPhase('endBreak');
    say('YOU score 2 in end 5! Hammer to Ingrid 🔨');
    state.messageAt = performance.now();
  }
}

const shotKind = params.get('shot');
if (shotKind) { poseShotScene(shotKind); state.frozen = true; }
requestAnimationFrame(frame);
