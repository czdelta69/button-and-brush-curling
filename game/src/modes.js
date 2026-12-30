// Match modes and the rival-skip ladder for Button & Brush II.
// Championship is the full sport: 8 ends, 16 stones an end, hammer play.
// Quick Match keeps the same ice in 4 ends. Last-Stone Drills drop you
// into late-end problems where one delivery decides the score.
export const MODES = [
  { id: 'championship', name: 'CHAMPIONSHIP', ends: 8, stonesPerEnd: 8,
    blurb: '8 ends · 16 stones an end · hammer decides' },
  { id: 'quick', name: 'QUICK MATCH', ends: 4, stonesPerEnd: 6,
    blurb: '4 ends · same ice, shorter night' },
  { id: 'drills', name: 'LAST-STONE DRILLS', ends: 6, stonesPerEnd: 4,
    blurb: '6 problems · one stone to steal or save' },
];

// Three rival skips, weakest first. noise scales their execution error;
// callStyle biases the shots they prefer, so each rink feels different.
export const RIVALS = [
  { name: 'MARA VOSS', title: 'Rookie Skip', noise: 1.7, callStyle: 'draw',
    motto: 'Draws first, asks later.' },
  { name: 'JONAH REYES', title: 'Club Champion', noise: 1.0, callStyle: 'balanced',
    motto: 'Guards the house like a ledger.' },
  { name: 'INGRID SOLBERG', title: 'Lantern Rink Legend', noise: 0.55, callStyle: 'takeout',
    motto: 'Peels your best stone, then smiles.' },
];

export function modeByIndex(i) {
  return MODES[Math.max(0, Math.min(MODES.length - 1, i))];
}

export function rivalByIndex(i) {
  return RIVALS[Math.max(0, Math.min(RIVALS.length - 1, i))];
}

// Drill setups: stones already in play when a drill end begins.
// team 0 = crimson (you), 1 = teal (rival); offsets from the tee.
export const DRILL_SETUPS = [
  [{ team: 1, dx: 6, dy: -10 }, { team: 0, dx: -34, dy: 30 }, { team: 1, dx: -190, dy: -6 }],
  [{ team: 1, dx: -18, dy: 16 }, { team: 1, dx: 44, dy: -38 }, { team: 0, dx: -170, dy: 60 }],
  [{ team: 0, dx: 10, dy: 8 }, { team: 1, dx: -52, dy: -30 }, { team: 1, dx: -150, dy: 44 }],
  [{ team: 1, dx: 0, dy: 0 }, { team: 0, dx: -70, dy: -52 }, { team: 1, dx: 88, dy: 40 }],
  [{ team: 1, dx: -26, dy: -22 }, { team: 0, dx: 38, dy: 34 }, { team: 1, dx: -205, dy: 12 }],
  [{ team: 1, dx: 14, dy: 20 }, { team: 1, dx: -40, dy: 48 }, { team: 0, dx: -120, dy: -66 }],
];
