// Ember Reach — the game state and the rules: thrust and drift, fuel, scanning,
// docking and harvesting, the solar cycle, and the win and lose conditions.
// Rendering never lives here; input only reads through `update`.

import {
  CYCLE_SECONDS, DOCK_RADIUS, DRAG, FUEL_MAX, SCAN_RADIUS, SHIP_RADIUS,
  SITES, THRUST, WORLD_H, WORLD_W,
} from './config.js';
import {
  playDenied, playDiscovery, playDock, playLose, playRefuel, playScan,
  playThrust, playWin,
} from './audio.js';

export function createWorld() {
  const lantern = SITES[0];
  return {
    screen: 'title', // title | playing | won | lost
    paused: false,
    timeLeft: CYCLE_SECONDS,
    elapsed: 0,
    fuel: FUEL_MAX,
    credits: 0,
    cargo: [],
    log: [],
    ship: { x: lantern.x + 90, y: lantern.y + 40, vx: 0, vy: 0, angle: -0.4 },
    camera: { x: 0, y: 340 },
    sites: SITES.map((s) => ({ ...s, scanned: false, surveyed: false })),
    autopilot: null, // site id the ship is steering itself toward, or null
    docking: null, // { siteId, progress } while a dock is channeling
    scanning: null, // { siteId, progress } while a scan pulse expands
    cometDrift: 0,
    thrustSoundAt: 0,
    result: null, // { rank, credits, surveyed, secondsLeft } once the survey ends
  };
}

export function surveyedCount(world) {
  return world.sites.filter((s) => s.surveyed && s.id !== 'lantern').length;
}

export function homeSite(world) {
  return world.sites[0];
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id) ?? null;
}

export function nearestSite(world, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.sites) {
    const d = Math.hypot(s.x - world.ship.x, s.y - world.ship.y) - s.r;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function addLog(world, text, kind = 'info') {
  world.log.unshift({ at: fmtClock(world.elapsed), text, kind });
  if (world.log.length > 7) world.log.length = 7;
}

export function startGame(world) {
  const fresh = createWorld();
  Object.assign(world, fresh);
  world.screen = 'playing';
  addLog(world, 'Kestrel away from Port Lantern. Seven sites on the chart.', 'info');
  addLog(world, 'Survey every site before the cycle ends — 06:00 on the clock.', 'info');
}

function endSurvey(world, won) {
  world.screen = won ? 'won' : 'lost';
  world.autopilot = null;
  world.docking = null;
  const surveyed = surveyedCount(world);
  if (won) {
    playWin();
    addLog(world, `SURVEY COMPLETE — ${surveyed}/7 sites, ${world.credits} credits banked.`, 'good');
  } else {
    playLose();
    addLog(world, `Cycle ended with ${surveyed}/7 sites surveyed. The Reach keeps its secrets.`, 'bad');
  }
  return surveyed;
}

export function scanSite(world) {
  if (world.screen !== 'playing' || world.paused) return;
  const site = nearestSite(world, SCAN_RADIUS);
  if (!site) {
    playDenied();
    addLog(world, 'Scan empty — no site in range. Fly closer.', 'bad');
    return;
  }
  playScan();
  world.scanning = { siteId: site.id, progress: 0 };
  if (site.scanned) {
    addLog(world, `${site.name} already charted: ${site.resource}, ${site.value} credits a hold.`, 'info');
    return;
  }
  site.scanned = true;
  playDiscovery();
  addLog(world, `Scanned ${site.name} — ${site.blurb}`, 'good');
  addLog(world, `  → ${site.resource} here, worth ${site.value} credits. Dock (E) to harvest.`, 'info');
}

export function tryDock(world) {
  if (world.screen !== 'playing' || world.paused) return;
  if (world.docking) return;
  const site = nearestSite(world, DOCK_RADIUS);
  if (!site) {
    playDenied();
    addLog(world, 'Nothing to dock with here — get closer to a site.', 'bad');
    return;
  }
  if (site.surveyed && site.id !== 'lantern') {
    playDenied();
    addLog(world, `${site.name} is already harvested — its hold is empty.`, 'bad');
    return;
  }
  world.docking = { siteId: site.id, progress: 0 };
  world.autopilot = null;
}

function finishDock(world, site) {
  world.docking = null;
  playDock();
  if (site.id === 'lantern') {
    world.fuel = FUEL_MAX;
    playRefuel();
    addLog(world, 'Docked at Port Lantern — tanks full, kettle on. Fuel 100.', 'good');
    return;
  }
  site.surveyed = true;
  world.credits += site.value;
  world.cargo.push(site.resource);
  world.fuel = Math.min(FUEL_MAX, world.fuel + 25);
  playDiscovery();
  addLog(world, `Harvested ${site.resource} at ${site.name} — +${site.value} credits.`, 'good');
  addLog(world, `  → ${site.survey}`, 'info');
  if (surveyedCount(world) >= 7) endSurvey(world, true);
}

function steerAutopilot(world, dt) {
  const target = siteById(world, world.autopilot);
  if (!target) {
    world.autopilot = null;
    return;
  }
  const dx = target.x - world.ship.x;
  const dy = target.y - world.ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < target.r + 46) {
    // Hold position: kill most of the arrival speed, or the drift carries the
    // Kestrel half a screen past the site it just flew to.
    world.ship.vx *= 0.25;
    world.ship.vy *= 0.25;
    world.autopilot = null;
    addLog(world, `Autopilot off — holding near ${target.name}. Scan (Space) or dock (E).`, 'info');
    return;
  }
  const ax = (dx / dist) * THRUST * 0.85;
  const ay = (dy / dist) * THRUST * 0.85;
  world.ship.vx += ax * dt;
  world.ship.vy += ay * dt;
  world.ship.angle = Math.atan2(dy, dx);
  world.fuel = Math.max(0, world.fuel - dt * 0.7);
}

export function update(world, dt, input) {
  if (world.screen !== 'playing' || world.paused) return;
  dt = Math.min(dt, 0.05);

  world.elapsed += dt;
  world.timeLeft = Math.max(0, CYCLE_SECONDS - world.elapsed);
  if (world.timeLeft <= 0) {
    endSurvey(world, false);
    return;
  }

  // Comet Asha wanders the top of the chart on its one pass.
  const asha = siteById(world, 'asha');
  if (asha && !asha.surveyed) {
    world.cometDrift += dt;
    asha.x = 2100 - world.cometDrift * 14;
    asha.y = 180 + Math.sin(world.cometDrift * 0.5) * 60;
    if (asha.x < 150) asha.x = 150;
  }

  // Docking channels in place; thrusting cancels it.
  if (world.docking) {
    const site = siteById(world, world.docking.siteId);
    const t = input.thrust();
    if (t.x !== 0 || t.y !== 0) {
      world.docking = null;
      addLog(world, 'Docking cancelled — hands on the stick.', 'bad');
    } else {
      world.docking.progress += dt / 0.9;
      world.ship.vx *= 0.92;
      world.ship.vy *= 0.92;
      if (world.docking.progress >= 1) finishDock(world, site);
    }
  } else if (world.autopilot) {
    steerAutopilot(world, dt);
  } else {
    const t = input.thrust();
    if ((t.x !== 0 || t.y !== 0) && world.fuel > 0) {
      const len = Math.hypot(t.x, t.y) || 1;
      world.ship.vx += (t.x / len) * THRUST * dt;
      world.ship.vy += (t.y / len) * THRUST * dt;
      world.ship.angle = Math.atan2(t.y, t.x);
      world.fuel = Math.max(0, world.fuel - dt * 0.9);
      if (world.elapsed - world.thrustSoundAt > 0.14) {
        world.thrustSoundAt = world.elapsed;
        playThrust();
      }
    }
  }

  // Drift: velocity decays slowly, so the ship keeps gliding after thrust.
  const decay = Math.exp(-DRAG * dt);
  world.ship.vx *= decay;
  world.ship.vy *= decay;
  const speed = Math.hypot(world.ship.vx, world.ship.vy);
  if (speed > 420) {
    world.ship.vx = (world.ship.vx / speed) * 420;
    world.ship.vy = (world.ship.vy / speed) * 420;
  }
  world.ship.x += world.ship.vx * dt;
  world.ship.y += world.ship.vy * dt;
  world.ship.x = Math.max(SHIP_RADIUS, Math.min(WORLD_W - SHIP_RADIUS, world.ship.x));
  world.ship.y = Math.max(SHIP_RADIUS, Math.min(WORLD_H - SHIP_RADIUS, world.ship.y));
  if (world.ship.x <= SHIP_RADIUS || world.ship.x >= WORLD_W - SHIP_RADIUS) world.ship.vx *= -0.4;
  if (world.ship.y <= SHIP_RADIUS || world.ship.y >= WORLD_H - SHIP_RADIUS) world.ship.vy *= -0.4;

  if (world.scanning) {
    world.scanning.progress += dt / 0.7;
    if (world.scanning.progress >= 1) world.scanning = null;
  }

  // Camera follows the ship, clamped to the chart.
  const cam = world.camera;
  cam.x += ((world.ship.x - 640) - cam.x) * Math.min(1, dt * 4);
  cam.y += ((world.ship.y - 360) - cam.y) * Math.min(1, dt * 4);
  cam.x = Math.max(0, Math.min(WORLD_W - 1280, cam.x));
  cam.y = Math.max(0, Math.min(WORLD_H - 720, cam.y));

  // Out of fuel far from home is not a death sentence: the Kestrel drifts, and
  // the cycle clock is the real pressure.
  if (world.fuel <= 0 && !world.log[0]?.text.startsWith('Fuel dry')) {
    addLog(world, 'Fuel dry — drifting. Dock at a site to top up 25.', 'bad');
  }
}
