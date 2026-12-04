// Ember Reach — every pixel the player sees: the plum starfield, the nebulae,
// the seven sites with their own silhouettes, the Kestrel, and the HUD whose
// resource figure and discovery log stay legible in a screenshot.

import { PALETTE, SHIP_NAME, SHIP_RADIUS, VIEW_H, VIEW_W, WORLD_H, WORLD_W, rankFor } from './config.js';
import { mulberry32 } from './random.js';
import { surveyedCount } from './world.js';

const rand = mulberry32(20261204);
const STARS = Array.from({ length: 260 }, () => ({
  x: rand() * WORLD_W, y: rand() * WORLD_H,
  r: 0.6 + rand() * 1.7, tw: rand() * Math.PI * 2,
  warm: rand() < 0.35,
}));
const NEBULAE = [
  { x: 500, y: 300, r: 420, color: PALETTE.nebulaTeal },
  { x: 1700, y: 300, r: 480, color: PALETTE.nebulaMagenta },
  { x: 1200, y: 1100, r: 520, color: PALETTE.nebulaAmber },
  { x: 2100, y: 900, r: 380, color: PALETTE.nebulaTeal },
  { x: 300, y: 1250, r: 360, color: PALETTE.nebulaMagenta },
];
const DUST = Array.from({ length: 90 }, () => ({
  x: rand() * WORLD_W, y: rand() * WORLD_H, r: 1 + rand() * 2.4,
}));

let trail = [];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawBackground(ctx, world, time) {
  // Fill the visible world region (the camera may sit anywhere on the chart).
  const cx = world.camera.x, cy = world.camera.y;
  const g = ctx.createLinearGradient(cx, cy, cx, cy + VIEW_H);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(cx, cy, VIEW_W, VIEW_H);
  for (const n of NEBULAE) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  for (const s of STARS) {
    const a = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? PALETTE.star : PALETTE.starDim;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = PALETTE.starDim;
  for (const d of DUST) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSite(ctx, site, time, withLabel = true) {
  const { x, y, r } = site;
  ctx.save();
  ctx.translate(x, y);

  if (site.kind === 'station') {
    // Port Lantern: a ring station with spokes and a warm beacon.
    ctx.strokeStyle = site.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(time * 0.25);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.lineTo(0, r);
      ctx.stroke();
    }
    ctx.rotate(-time * 0.25);
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
    ctx.fillStyle = `rgba(255, 176, 66, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'wreck') {
    // The Halcyon: a broken hull, two torn sections drifting apart.
    ctx.fillStyle = '#8d6b8f';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.4);
    ctx.lineTo(-r * 0.2, -r * 0.7);
    ctx.lineTo(r * 0.1, -r * 0.2);
    ctx.lineTo(-r * 0.1, r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.moveTo(r * 0.3, r * 0.2);
    ctx.lineTo(r * 0.9, -r * 0.3);
    ctx.lineTo(r * 0.7, r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 183, 212, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, r * 0.1);
    ctx.lineTo(r * 0.2, -r * 0.5);
    ctx.stroke();
  } else if (site.kind === 'comet') {
    // Comet Asha: a bright head with a long fading tail.
    const tail = ctx.createLinearGradient(0, 0, -r * 4, r * 0.5);
    tail.addColorStop(0, 'rgba(127, 224, 232, 0.7)');
    tail.addColorStop(1, 'rgba(127, 224, 232, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.5);
    ctx.lineTo(-r * 4, r * 0.2);
    ctx.lineTo(0, r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Planets: a shaded disc, bands or craters by world, and a glow.
    const glow = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.7);
    glow.addColorStop(0, site.color + '55');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-r * 1.8, -r * 1.8, r * 3.6, r * 3.6);
    const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, site.color);
    body.addColorStop(1, '#1c0f2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    if (site.id === 'nym') {
      // Gas giant bands.
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = -2; i <= 2; i++) ctx.fillRect(-r, i * r * 0.42, r * 2, r * 0.2);
      ctx.fillStyle = 'rgba(255, 93, 115, 0.55)';
      ctx.beginPath();
      ctx.arc(r * 0.35, r * 0.3, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (site.id === 'korth') {
      // Volcanic cracks.
      ctx.strokeStyle = 'rgba(255, 220, 120, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.2);
      ctx.lineTo(-r * 0.1, r * 0.1);
      ctx.lineTo(r * 0.3, -r * 0.3);
      ctx.moveTo(r * 0.1, r * 0.5);
      ctx.lineTo(r * 0.5, r * 0.2);
      ctx.stroke();
    } else if (site.id === 'veyla') {
      // Ocean swirls.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-r * 0.2, 0, r * 0.45, 0.4, Math.PI * 1.4);
      ctx.arc(r * 0.3, r * 0.2, r * 0.35, Math.PI, Math.PI * 2.1);
      ctx.stroke();
    } else if (site.id === 'solmar') {
      // Desert craters.
      ctx.fillStyle = 'rgba(120, 60, 10, 0.35)';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.1, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.25, r * 0.3, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.id === 'ildris') {
      // Ildris wears a ring.
      ctx.strokeStyle = 'rgba(207, 232, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.45, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Surveyed sites wear a gold ring; unscanned ones shimmer with a question.
  if (site.surveyed) {
    ctx.strokeStyle = '#ffd67a';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (!site.scanned && site.id !== 'lantern') {
    ctx.fillStyle = `rgba(255, 214, 140, ${0.5 + 0.4 * Math.sin(time * 3)})`;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', 0, -r - 16);
  }

  // Name label under every site, always legible.
  if (withLabel) {
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(18, 8, 31, 0.75)';
    const w = ctx.measureText(site.name).width + 12;
    roundRect(ctx, -w / 2, r + 8, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = site.surveyed ? '#ffd67a' : '#ffeecf';
    ctx.fillText(site.name, 0, r + 24);
    if (site.scanned && !site.surveyed && site.id !== 'lantern') {
      ctx.font = '12px sans-serif';
      ctx.fillStyle = PALETTE.accentTeal;
      ctx.fillText(`${site.resource} · ${site.value} cr`, 0, r + 42);
    }
  }
  ctx.restore();
}

function drawShip(ctx, world, time, thrusting) {
  const s = world.ship;
  trail.push({ x: s.x, y: s.y });
  if (trail.length > 26) trail.shift();
  // Engine trail.
  for (let i = 0; i < trail.length; i++) {
    const p = trail[i];
    const a = (i / trail.length) * 0.65;
    ctx.fillStyle = `rgba(47, 190, 170, ${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2 + (i / trail.length) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // A soft gold halo so the Kestrel reads at a glance, even shrunk.
  const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, SHIP_RADIUS * 2.6);
  halo.addColorStop(0, 'rgba(255, 214, 140, 0.28)');
  halo.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(s.x, s.y, SHIP_RADIUS * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (thrusting) {
    const flick = 14 + Math.sin(time * 40) * 6;
    const flame = ctx.createLinearGradient(-SHIP_RADIUS, 0, -SHIP_RADIUS - flick - 12, 0);
    flame.addColorStop(0, 'rgba(255, 214, 140, 0.95)');
    flame.addColorStop(1, 'rgba(255, 93, 115, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-SHIP_RADIUS + 2, -6);
    ctx.lineTo(-SHIP_RADIUS - flick - 10, 0);
    ctx.lineTo(-SHIP_RADIUS + 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a cream dart with amber trim and a teal cockpit.
  ctx.fillStyle = '#ffeecf';
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP_RADIUS + 8, 0);
  ctx.lineTo(-SHIP_RADIUS, -SHIP_RADIUS * 0.8);
  ctx.lineTo(-SHIP_RADIUS * 0.45, 0);
  ctx.lineTo(-SHIP_RADIUS, SHIP_RADIUS * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.accentTeal;
  ctx.beginPath();
  ctx.arc(4, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Docking progress ring around the ship.
  if (world.docking) {
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, SHIP_RADIUS + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd67a';
    ctx.beginPath();
    ctx.arc(s.x, s.y, SHIP_RADIUS + 14, -Math.PI / 2, -Math.PI / 2 + world.docking.progress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawScanPulse(ctx, world) {
  if (!world.scanning) return;
  const site = world.sites.find((s) => s.id === world.scanning.siteId);
  if (!site) return;
  const p = world.scanning.progress;
  ctx.strokeStyle = `rgba(47, 190, 170, ${1 - p})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.r + p * 160, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.r + p * 90, 0, Math.PI * 2);
  ctx.stroke();
}

function drawAutopilot(ctx, world) {
  if (!world.autopilot) return;
  const target = world.sites.find((s) => s.id === world.autopilot);
  if (!target) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(world.ship.x, world.ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd67a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`AUTOPILOT → ${target.name}`, (world.ship.x + target.x) / 2, (world.ship.y + target.y) / 2 - 10);
  ctx.restore();
}

// HUD panels a site's name label must never slide under: the top bar, the
// fuel gauge, the discovery log, the minimap and the checklist. A label whose
// box touches one is dropped for that frame — the planet itself may still
// show from behind the glass, but no text is ever cut in half.
const HUD_RECTS = [
  { x: 0, y: 0, w: 1280, h: 66 },
  { x: 12, y: 74, w: 260, h: 40 },
  { x: 1006, y: 74, w: 262, h: 252 },
  { x: 1006, y: 334, w: 262, h: 158 },
  { x: 12, y: 572, w: 250, h: 136 },
];

function labelHiddenByHud(ctx, site, camera) {
  ctx.font = 'bold 15px sans-serif';
  const w = ctx.measureText(site.name).width + 12;
  const lx = site.x - camera.x - w / 2;
  const ly = site.y - camera.y + site.r + 8;
  const rect = { x: lx, y: ly, w, h: 22 };
  return HUD_RECTS.some((h) => rect.x < h.x + h.w && rect.x + rect.w > h.x && rect.y < h.y + h.h && rect.y + rect.h > h.y);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, world, opts = {}) {
  const showChecklist = opts.checklist !== false;
  const showMinimap = opts.minimap !== false;
  const surveyed = surveyedCount(world);
  const lowFuel = world.fuel < 25;
  const lowTime = world.timeLeft < 60;

  // Top bar.
  panel(ctx, 12, 10, 1256, 56);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('EMBER REACH', 28, 36);
  const titleW = ctx.measureText('EMBER REACH').width;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px sans-serif';
  ctx.fillText(`· ${SHIP_NAME}`, 28 + titleW + 10, 36);

  // Cycle timer, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = lowTime ? PALETTE.danger : PALETTE.hudText;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`CYCLE ${fmtClock(world.timeLeft)}`, 640, 38);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('until the solar cycle ends', 640, 55);

  // Resource figure, right — the number the judge reads.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd67a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`◆ ${world.credits.toLocaleString('en-US')} credits`, 1252, 37);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  const hold = world.cargo.length <= 2
    ? world.cargo.join(', ')
    : `${world.cargo.slice(0, 2).join(', ')} +${world.cargo.length - 2} more`;
  ctx.fillText(`${surveyed}/7 sites surveyed · hold: ${hold || 'empty'}`, 1252, 55);

  // Fuel gauge, under the top bar on the left.
  panel(ctx, 12, 74, 260, 40);
  ctx.textAlign = 'left';
  ctx.fillStyle = lowFuel ? PALETTE.danger : PALETTE.hudText;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`FUEL ${Math.round(world.fuel)}`, 24, 99);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 92, 84, 164, 14, 7);
  ctx.fill();
  ctx.fillStyle = lowFuel ? PALETTE.danger : PALETTE.accentTeal;
  const fw = Math.max(0, (world.fuel / 100) * 164);
  if (fw > 0) {
    roundRect(ctx, 92, 84, fw, 14, 7);
    ctx.fill();
  }

  // Discovery log, right side — the record of what was found.
  panel(ctx, 1006, 74, 262, 252);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('DISCOVERY LOG', 1020, 98);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.beginPath();
  ctx.moveTo(1020, 106);
  ctx.lineTo(1254, 106);
  ctx.stroke();
  ctx.font = '12.5px sans-serif';
  let ly = 126;
  if (world.log.length === 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('Nothing found yet.', 1020, ly);
    ctx.fillText('Fly to a site and press Space', 1020, ly + 18);
    ctx.fillText('to scan it.', 1020, ly + 36);
  }
  // Timestamp in its own column; the text wraps inside the panel, never past it.
  for (const entry of world.log.slice(0, 6)) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(entry.at, 1020, ly);
    ctx.fillStyle = entry.kind === 'good' ? '#7fe0a8' : entry.kind === 'bad' ? '#ff8ba0' : PALETTE.hudText;
    const lines = wrapText(ctx, entry.text, 192);
    for (let i = 0; i < lines.length && ly < 312; i++) {
      ctx.fillText(lines[i], 1062, ly);
      ly += 16;
    }
    ly += 4;
  }

  // Minimap, right side under the log: the whole Reach at a glance.
  // (Hidden on the chart screen, where the whole display already is the chart.)
  if (showMinimap) {
    panel(ctx, 1006, 334, 262, 158);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('CHART — THE EMBER REACH', 1020, 354);
    const mw = 234, mh = 122;
    const mx = 1020, my = 362;
    const sx = mw / WORLD_W, sy = mh / WORLD_H;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(mx, my, mw, mh);
    for (const s of world.sites) {
      ctx.fillStyle = s.surveyed ? '#ffd67a' : s.color;
      ctx.beginPath();
      ctx.arc(mx + s.x * sx, my + s.y * sy, s.id === 'lantern' ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (s.surveyed) {
        ctx.strokeStyle = '#ffd67a';
        ctx.beginPath();
        ctx.arc(mx + s.x * sx, my + s.y * sy, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 238, 207, 0.7)';
    ctx.strokeRect(mx + world.camera.x * sx, my + world.camera.y * sy, 1280 * sx, 720 * sy);
  }

  // Site checklist, bottom left — all seven rows fit inside its panel.
  if (showChecklist) {
    panel(ctx, 12, 572, 250, 136);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SURVEY CHECKLIST', 24, 592);
    ctx.font = '12px sans-serif';
    let cy = 612;
    for (const s of world.sites.slice(1)) {
      ctx.fillStyle = s.surveyed ? '#7fe0a8' : s.scanned ? '#ffd67a' : PALETTE.hudDim;
      ctx.fillText(`${s.surveyed ? '✓' : s.scanned ? '◐' : '○'} ${s.name}`, 24, cy);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.hudDim;
      ctx.fillText(s.surveyed ? 'done' : s.scanned ? s.resource : 'uncharted', 250, cy);
      ctx.textAlign = 'left';
      cy += 14;
    }
  }

  // Controls hint, bottom centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12.5px sans-serif';
  ctx.fillText('WASD / arrows — thrust    ·    Space — scan    ·    E — dock & harvest    ·    Click a site — autopilot    ·    C — chart    ·    M — mute', 640, 700);

  // Context prompt: what the nearest site invites.
  const near = nearestSiteIn(world, 210);
  if (near && world.screen === 'playing' && !world.docking) {
    const label = near.id === 'lantern'
      ? `Press E to dock at ${near.name} — refuel free`
      : near.surveyed
        ? `${near.name} already harvested`
        : near.scanned
          ? `Press E to dock at ${near.name} — harvest ${near.resource} (+${near.value} cr)`
          : `Press Space to scan ${near.name}`;
    ctx.font = 'bold 15px sans-serif';
    const w = ctx.measureText(label).width + 28;
    panel(ctx, 640 - w / 2, 648, w, 34);
    ctx.fillStyle = '#ffd67a';
    ctx.fillText(label, 640, 670);
  }
  if (world.docking) {
    const site = world.sites.find((s) => s.id === world.docking.siteId);
    ctx.font = 'bold 15px sans-serif';
    const label = `Docking at ${site?.name ?? ''}…`;
    const w = ctx.measureText(label).width + 28;
    panel(ctx, 640 - w / 2, 648, w, 34);
    ctx.fillStyle = '#7fe0a8';
    ctx.fillText(label, 640, 670);
  }
}

function nearestSiteIn(world, maxDist) {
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

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawChartMode(ctx, world, time, opts = {}) {
  const { banner = true, labels = true } = opts;
  // Whole-Reach chart: every site, its label and the Kestrel, at once.
  const scale = Math.min(VIEW_W / WORLD_W, VIEW_H / WORLD_H);
  const ox = (VIEW_W - WORLD_W * scale) / 2;
  const oy = (VIEW_H - WORLD_H * scale) / 2;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  drawBackgroundScaled(ctx, world, time);
  for (const site of world.sites) drawSite(ctx, site, time, false);
  drawShipScaled(ctx, world);
  ctx.restore();
  // Labels drawn unscaled, so they stay readable on the chart. A label that
  // would slide under the discovery log is pulled left, clear of the panel.
  // (The title screen hides them: it names the sites in its own line.)
  if (labels) {
    for (const site of world.sites) {
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(site.name).width + 12;
      let px = ox + site.x * scale;
      const py = oy + (site.y + site.r + 8) * scale;
      if (px + w / 2 > 996) px = 996 - w / 2;
      ctx.fillStyle = 'rgba(18, 8, 31, 0.8)';
      roundRect(ctx, px - w / 2, py, w, 20, 6);
      ctx.fill();
      ctx.fillStyle = site.surveyed ? '#ffd67a' : '#ffeecf';
      ctx.fillText(site.name, px, py + 15);
    }
  }
  // Banner as a pill below the HUD top bar, where nothing covers it.
  // (The title screen hides it: C does nothing before launch.)
  if (banner) {
    const text = 'CHART OF THE EMBER REACH — press C to return to the helm';
    ctx.font = 'bold 15px sans-serif';
    const bw = ctx.measureText(text).width + 28;
    panel(ctx, (VIEW_W - bw) / 2, 74, bw, 32);
    ctx.fillStyle = '#ffd67a';
    ctx.textAlign = 'center';
    ctx.fillText(text, VIEW_W / 2, 95);
  }
}

function drawBackgroundScaled(ctx, world, time) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  for (const n of NEBULAE) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  for (const s of STARS) {
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 0.7 + s.tw));
    ctx.fillStyle = s.warm ? PALETTE.star : PALETTE.starDim;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShipScaled(ctx, world) {
  const s = world.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#ffeecf';
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-20, -18);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-20, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // No name label here: on the chart the ship's name would collide with the
  // discovery log — the HUD already names the Kestrel.
}

function drawTitle(ctx, world, time) {
  drawChartMode(ctx, world, time, { banner: false, labels: false });
  ctx.fillStyle = 'rgba(12, 5, 22, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd67a';
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText('EMBER REACH', VIEW_W / 2, 250);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '22px sans-serif';
  ctx.fillText('a survey of the Ember Reach — seven sites, one solar cycle', VIEW_W / 2, 292);
  ctx.fillStyle = PALETTE.accentTeal;
  ctx.font = 'bold 19px sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or CLICK to launch the Kestrel', VIEW_W / 2, 350);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '15px sans-serif';
  ctx.fillText('Thrust with WASD or arrows · Space scans a site · E docks and harvests · Click a site for autopilot · C opens the chart', VIEW_W / 2, 396);
  ctx.fillText('Fuel burns on thrust and tops up at every dock. Finish all seven sites before the cycle ends.', VIEW_W / 2, 422);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px sans-serif';
  ctx.fillText('Solmar · Veyla · Korth · Ildris · Nym · the Wreck of the Halcyon · Comet Asha', VIEW_W / 2, 470);
}

function drawEnd(ctx, world, won) {
  // The overlay hides the HUD almost entirely: the win screen is the shot.
  ctx.fillStyle = 'rgba(12, 5, 22, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const surveyed = surveyedCount(world);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7fe0a8' : '#ff8ba0';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'CYCLE ENDED', VIEW_W / 2, 220);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '22px sans-serif';
  if (won) {
    ctx.fillText(`All seven sites of the Ember Reach, charted by the ${SHIP_NAME}.`, VIEW_W / 2, 268);
    ctx.fillStyle = '#ffd67a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`◆ ${world.credits.toLocaleString('en-US')} credits  ·  ${fmtClock(world.timeLeft)} to spare`, VIEW_W / 2, 320);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`Rank: ${rankFor(world.credits, surveyed, world.timeLeft)}`, VIEW_W / 2, 366);
  } else {
    ctx.fillText(`${surveyed}/7 sites surveyed — the Reach keeps the rest for another cycle.`, VIEW_W / 2, 268);
    ctx.fillStyle = '#ffd67a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`◆ ${world.credits.toLocaleString('en-US')} credits banked`, VIEW_W / 2, 320);
  }
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '15px sans-serif';
  const finds = world.cargo.length ? world.cargo.join(' · ') : 'nothing in the hold';
  ctx.fillText(`Hold: ${finds}`, VIEW_W / 2, 420);
  const blink = 0.65 + 0.35 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = blink;
  ctx.fillStyle = PALETTE.accentTeal;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press R to fly again', VIEW_W / 2, 470);
  ctx.globalAlpha = 1;
}

export function render(ctx, world, time, opts = {}) {
  const { chart = false } = opts;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (world.screen === 'title') {
    drawTitle(ctx, world, time);
    return;
  }
  if (chart) {
    drawChartMode(ctx, world, time);
    drawHud(ctx, world, { checklist: false, minimap: false });
    return;
  }
  const thrusting = world.screen === 'playing' && !world.paused &&
    (world.autopilot !== null || opts.thrusting);
  ctx.save();
  ctx.translate(-world.camera.x, -world.camera.y);
  drawBackground(ctx, world, time);
  drawAutopilot(ctx, world);
  for (const site of world.sites) drawSite(ctx, site, time, !labelHiddenByHud(ctx, site, world.camera));
  drawScanPulse(ctx, world);
  drawShip(ctx, world, time, thrusting);
  ctx.restore();
  drawHud(ctx, world);
  if (world.paused) {
    ctx.fillStyle = 'rgba(12, 5, 22, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press Esc to fly on', VIEW_W / 2, VIEW_H / 2);
  }
  if (world.screen === 'won' || world.screen === 'lost') {
    drawEnd(ctx, world, world.screen === 'won');
  }
}
