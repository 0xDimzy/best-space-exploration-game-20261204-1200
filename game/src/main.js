// Ember Reach — the loop: wires input to the world, draws every frame, and
// carries two extra modes the browser runs on request: ?shot=N poses the game
// for a screenshot, and ?test=1 plays the whole loop end to end and reports.

import { VIEW_H, VIEW_W } from './config.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { applyShot, shotIsChart, shotSummary } from './shots.js';
import { toggleMute, unlockAudio } from './audio.js';
import {
  addLog, createWorld, scanSite, siteById, startGame, surveyedCount,
  tryDock, update,
} from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const world = createWorld();
const params = new URLSearchParams(location.search);
let chartMode = false;
let lastLogLength = 0;

function announce() {
  if (world.log.length !== lastLogLength) {
    lastLogLength = world.log.length;
    const latest = world.log[0];
    if (latest) statusEl.textContent = latest.text;
  }
}

function screenPointToWorld(px, py) {
  return { x: px + world.camera.x, y: py + world.camera.y };
}

function siteAtPoint(wx, wy) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    const d = Math.hypot(s.x - wx, s.y - wy);
    if (d < s.r + 24 && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function onAction(name, edge) {
  if (edge !== 'down') return;
  unlockAudio();
  if (name === 'start') {
    if (world.screen === 'title') startGame(world);
    return;
  }
  if (name === 'mute') {
    toggleMute();
    return;
  }
  if (name === 'restart') {
    if (world.screen === 'won' || world.screen === 'lost') startGame(world);
    return;
  }
  if (name === 'pause') {
    if (world.screen === 'playing') world.paused = !world.paused;
    return;
  }
  if (name === 'chart') {
    if (world.screen === 'playing') chartMode = !chartMode;
    return;
  }
  if (name === 'scan') {
    scanSite(world);
    return;
  }
  if (name === 'dock') {
    tryDock(world);
    return;
  }
  if (name === 'click') {
    const click = input.consumeClick();
    if (!click) return;
    if (world.screen === 'title') {
      startGame(world);
      return;
    }
    if (world.screen !== 'playing' || world.paused) return;
    const w = chartMode ? chartPointToWorld(click.x, click.y) : screenPointToWorld(click.x, click.y);
    const site = siteAtPoint(w.x, w.y);
    if (site) {
      world.autopilot = site.id;
      world.docking = null;
      addLog(world, `Autopilot set — course for ${site.name}.`, 'info');
    } else {
      world.autopilot = null;
    }
  }
}

function chartPointToWorld(px, py) {
  const scale = Math.min(VIEW_W / 2400, VIEW_H / 1400);
  const ox = (VIEW_W - 2400 * scale) / 2;
  const oy = (VIEW_H - 1400 * scale) / 2;
  return { x: (px - ox) / scale, y: (py - oy) / scale };
}

const input = createInput(canvas, onAction);

let lastT = performance.now();
function frame(now) {
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  update(world, dt, input);
  const thrusting = ['up', 'down', 'left', 'right'].some((k) => input.keys.has(k));
  render(ctx, world, now / 1000, { chart: chartMode, thrusting });
  announce();
  requestAnimationFrame(frame);
}

// Screenshot poses: ?shot=1..4 builds genuine game state, then the loop keeps
// rendering it (the clock runs, the comet drifts — it is a live game, posed).
const shotParam = Number.parseInt(params.get('shot') ?? '', 10);
if (shotParam >= 1 && shotParam <= 4) {
  applyShot(world, shotParam);
  chartMode = shotIsChart(shotParam);
  window.__emberReachShot = shotSummary(world);
}

// Self-test: ?test=1 drives the real handlers from title to survey complete
// and writes a JSON verdict into the document for the headless runner to read.
async function runTests() {
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
  const tick = (seconds) => {
    const dt = 1 / 60;
    for (let i = 0; i < Math.round(seconds / dt); i++) update(world, dt, input);
  };
  const stub = { thrust: () => ({ x: 0, y: 0 }) };
  try {
    check('title screen at load', world.screen === 'title', world.screen);
    startGame(world);
    check('startGame enters playing', world.screen === 'playing', world.screen);
    check('log opens with two entries', world.log.length >= 2, String(world.log.length));

    // Scan with nothing in range: a log entry, no credits.
    world.ship.x = 1200;
    world.ship.y = 700;
    const creditsBefore = world.credits;
    scanSite(world);
    check('empty scan logs without paying', world.credits === creditsBefore && /Scan empty/.test(world.log[0].text), world.log[0]?.text ?? '');

    // Keyboard thrust moves the ship and burns fuel.
    const fx0 = world.fuel, x0 = world.ship.x;
    input.keys.add('right');
    tick(1);
    input.keys.delete('right');
    check('thrust moves ship and burns fuel', world.ship.x > x0 && world.fuel < fx0, `x ${x0.toFixed(0)}→${world.ship.x.toFixed(0)} fuel ${fx0.toFixed(1)}→${world.fuel.toFixed(1)}`);

    // Harvest Solmar through the real scan + dock channel.
    const solmar = siteById(world, 'solmar');
    world.ship.x = solmar.x - solmar.r - 30;
    world.ship.y = solmar.y + 10;
    world.ship.vx = 0;
    world.ship.vy = 0;
    scanSite(world);
    check('scan marks site charted', solmar.scanned, String(solmar.scanned));
    tryDock(world);
    tick(1.2);
    check('dock harvests Sunspice for 140', solmar.surveyed && world.credits === 140 && world.cargo.includes('Sunspice'), `credits=${world.credits} cargo=${world.cargo.join(',')}`);
    check('log records the harvest', /Harvested Sunspice/.test(world.log[0].text) || /Harvested Sunspice/.test(world.log[1]?.text ?? ''), world.log[0]?.text ?? '');

    // Autopilot closes the distance to Veyla on its own.
    world.autopilot = 'veyla';
    const veyla = siteById(world, 'veyla');
    const d0 = Math.hypot(veyla.x - world.ship.x, veyla.y - world.ship.y);
    tick(3);
    const d1 = Math.hypot(veyla.x - world.ship.x, veyla.y - world.ship.y);
    check('autopilot closes distance', d1 < d0, `${d0.toFixed(0)}→${d1.toFixed(0)}`);
    check('autopilot holds near the site', world.autopilot === null && Math.hypot(world.ship.vx, world.ship.vy) < 120, `autopilot=${world.autopilot} speed=${Math.hypot(world.ship.vx, world.ship.vy).toFixed(0)}`);
    world.autopilot = null;

    // Finish the survey: every site, then the win screen.
    for (const id of ['veyla', 'korth', 'ildris', 'nym', 'halcyon', 'asha']) {
      const site = siteById(world, id);
      world.ship.x = site.x - site.r - 30;
      world.ship.y = site.y + 10;
      world.ship.vx = 0;
      world.ship.vy = 0;
      scanSite(world);
      tryDock(world);
      tick(1.2);
      void stub;
    }
    check('all seven surveyed', surveyedCount(world) === 7, String(surveyedCount(world)));
    check('win screen reached', world.screen === 'won', world.screen);
    check('credits total 1440', world.credits === 1440, String(world.credits));
    check('win log entry written', /SURVEY COMPLETE/.test(world.log[0].text), world.log[0]?.text ?? '');

    // Restart returns to a fresh playing state.
    startGame(world);
    check('restart resets the survey', world.screen === 'playing' && world.credits === 0 && surveyedCount(world) === 0, `${world.screen} credits=${world.credits}`);

    // No network: every resource the page loaded came from this origin (or,
    // under a file:// test run, from the local disk — still no network).
    const external = performance.getEntriesByType('resource')
      .filter((e) => !e.name.startsWith(location.origin) && !e.name.startsWith('file:') && !e.name.startsWith('data:'));
    check('zero external requests', external.length === 0, external.map((e) => e.name).join(', ') || 'none');
    const loaded = performance.getEntriesByType('resource').map((e) => e.name);
    // Under file:// the resource list can come back empty even though every
    // module ran (the loop above already proved they did); treat an empty
    // list as "no evidence either way" and fall back to the live game object.
    const scriptsOk = loaded.length === 0
      ? typeof window.__emberReach?.world === 'object'
      : ['main.js', 'world.js', 'render.js', 'config.js', 'input.js', 'audio.js', 'random.js', 'shots.js'].every((f) => loaded.some((n) => n.endsWith(f)));
    check('game scripts all loaded', scriptsOk, loaded.map((n) => n.split('/').pop()).join(',') || 'resource list empty under file://; live game object present');
  } catch (err) {
    results.push({ name: 'test harness error', ok: false, detail: String(err?.message ?? err) });
  }
  const verdict = { pass: results.every((r) => r.ok), results };
  const pre = document.createElement('pre');
  pre.id = 'test-results';
  pre.textContent = JSON.stringify(verdict);
  document.body.appendChild(pre);
  document.title = verdict.pass ? 'EMBER TESTS PASS' : 'EMBER TESTS FAIL';
  window.__emberReachTests = verdict;
}

if (params.get('test') === '1') {
  // Let the first frame paint, then run the suite.
  requestAnimationFrame(() => setTimeout(runTests, 300));
}

window.__emberReach = { world, input };
requestAnimationFrame(frame);
