// Sheet geometry and match shape for Button & Brush.
// The sheet is drawn left to right: hack on the left, house on the right.
export const VIEW = { w: 1280, h: 720 };
export const SHEET = {
  left: 70, right: 1210, top: 118, bottom: 648,
  hackX: 150, hogNearX: 330, hogFarX: 880,
  teeX: 1045, teeY: 383,
  houseR: [128, 92, 56, 20],          // 12ft, 8ft, 4ft, button
  stoneR: 15,
};
export const MATCH = { ends: 4, stonesPerEnd: 6 };
export const TEAMS = [
  { id: 0, name: 'YOU', label: 'Crimson', main: '#c62f3b', dark: '#7e1a24', light: '#f2a0a6' },
  { id: 1, name: 'AI', label: 'Teal', main: '#0e7c86', dark: '#074a50', light: '#8fd3d9' },
];
// Ice physics, in pixels and seconds. A draw-weight stone released near
// DRAW_SPEED should glide from the hack and settle around the tee.
export const ICE = {
  friction: 88,          // px/s^2 of plain ice drag (draw weight settles at the tee)
  sweptFriction: 66,     // drag while the brushes are working
  curl: 15.5,            // lateral px/s^2 at full spin, late in the slide
  sweptCurl: 7.0,        // sweeping straightens the line
  stopSpeed: 4,
  wallBounce: 0.42,
  stoneBounce: 0.94,
  minSpeed: 250,
  maxSpeed: 560,
  drawSpeed: 398,
};
export const COLORS = {
  ink: '#12242f', panel: 'rgba(10, 26, 38, 0.88)', panelLine: 'rgba(255,255,255,0.16)',
  iceA: '#eaf4f8', iceB: '#d7e9f1', line: '#3d6b82', hog: '#c62f3b',
  ringBlue: '#2b6cb0', ringRed: '#c62f3b', ringWhite: '#f7fbfd',
  gold: '#e8b33c', text: '#f4f9fb', muted: '#a9c4d2',
};
