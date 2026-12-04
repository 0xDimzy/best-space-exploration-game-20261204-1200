// Ember Reach — screenshot states. Each state is built by playing the real
// game: startGame, scanSite and tryDock are the same functions a player drives,
// stepped forward with the real update loop. Nothing here draws a fake frame;
// a screenshot is a render of genuine game state at a chosen moment.

import { scanSite, siteById, startGame, surveyedCount, tryDock, update } from './world.js';

const STUB_INPUT = { thrust: () => ({ x: 0, y: 0 }) };

function step(world, seconds) {
  const dt = 1 / 60;
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) update(world, dt, STUB_INPUT);
}

// Centre the camera on the ship (plus an offset), so the posed frame puts the
// Kestrel where the eye lands instead of wherever the camera lag left it.
function snapCamera(world, dx = 0, dy = 0) {
  world.camera.x = Math.max(0, Math.min(2400 - 1280, world.ship.x - 640 + dx));
  world.camera.y = Math.max(0, Math.min(1400 - 720, world.ship.y - 360 + dy));
}

// Fly the Kestrel to a site and harvest it through the real dock channel.
function harvestAt(world, siteId) {
  const site = siteById(world, siteId);
  if (!site || site.surveyed) return false;
  world.ship.x = site.x - site.r - 30;
  world.ship.y = site.y + 10;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.autopilot = null;
  scanSite(world);
  tryDock(world);
  step(world, 1.2);
  return site.surveyed;
}

function placeShip(world, x, y, vx, vy, angle) {
  world.ship.x = x;
  world.ship.y = y;
  world.ship.vx = vx;
  world.ship.vy = vy;
  world.ship.angle = angle;
  world.autopilot = null;
}

// 1 — cover: mid-flight toward Veyla, two sites already surveyed, the log
// full and the credits figure up. The frame holds Solmar (left) and Veyla
// (right) with the Kestrel between them — no planet touching the top edge.
function shotCover(world) {
  startGame(world);
  harvestAt(world, 'solmar');
  harvestAt(world, 'veyla');
  placeShip(world, 1000, 300, 140, 30, 0.3);
  world.autopilot = 'veyla';
  step(world, 0.9);
  snapCamera(world);
}

// 2 — title: the title screen over the whole chart — every site labelled,
// the Kestrel at Port Lantern, the mission in one line.
function shotTitle(world) {
  // A fresh world already sits on the title screen; nothing to play.
}

// 3 — discovery: the dock at Korth has just landed, Ember Ore in the hold.
// The camera drops a little so Veyla stays out of the top edge.
function shotDiscovery(world) {
  startGame(world);
  harvestAt(world, 'solmar');
  harvestAt(world, 'veyla');
  harvestAt(world, 'korth');
  const korth = siteById(world, 'korth');
  placeShip(world, korth.x - korth.r - 30, korth.y + 10, 0, 0, 0);
  step(world, 0.5);
  snapCamera(world, 0, 90);
}

// 4 — survey complete: all seven sites, the win screen and the rank.
function shotSurvey(world) {
  startGame(world);
  for (const id of ['solmar', 'veyla', 'korth', 'ildris', 'nym', 'halcyon', 'asha']) {
    harvestAt(world, id);
  }
  step(world, 0.5);
}

const SHOTS = { 1: shotCover, 2: shotTitle, 3: shotDiscovery, 4: shotSurvey };

export function applyShot(world, n) {
  const fn = SHOTS[n];
  if (!fn) return false;
  fn(world);
  return true;
}

export function shotIsChart(n) {
  return false;
}

export function shotSummary(world) {
  return {
    screen: world.screen,
    credits: world.credits,
    surveyed: surveyedCount(world),
    fuel: Math.round(world.fuel),
    timeLeft: Math.round(world.timeLeft),
    log: world.log.length,
  };
}
