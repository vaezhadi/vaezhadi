/* ------------------------------------------------------------------
 *  build-assets.mjs — zero-dependency SVG generator for vahadi's
 *  profile cards (dark + light modes using tools/palette.json).
 *
 *  run:  node tools/build-assets.mjs
 *        node tools/build-assets.mjs --now 2026-12-29T15:27:00Z
 * ------------------------------------------------------------------ */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');
const LOGOS_DIR = join(ASSETS, 'logos');

const cfg = JSON.parse(readFileSync(join(ROOT, 'tools/profile.config.json'), 'utf8'));
const palette = JSON.parse(readFileSync(join(ROOT, 'tools/palette.json'), 'utf8'));

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Liberation Mono',monospace";

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const r2 = (n) => Math.round(n * 100) / 100;

const parseNowArg = () => {
  const idx = process.argv.indexOf('--now');
  if (idx !== -1 && process.argv[idx + 1]) {
    const d = new Date(process.argv[idx + 1]);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
};

/* ---- Tehran time + Jalali (Shamsi) calendar ---------------------- */
function getTehranClock(date, tz) {
  const timeParts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  const hour = Number(timeParts.hour) % 24;
  const minute = Number(timeParts.minute);
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');

  const jalaliParts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US-u-ca-persian', {
      timeZone: tz,
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );

  return {
    hour,
    minute,
    hourFloat: hour + minute / 60,
    timeText: `${hh}:${mm}`,
    jalaliText: `${jalaliParts.day} ${jalaliParts.month} ${jalaliParts.year}`,
  };
}

function getCurrentActivity(schedule, hourFloat) {
  for (const item of schedule) {
    for (const [start, end] of item.segments) {
      if (hourFloat >= start && hourFloat < end) return { ...item, activeStart: start, activeEnd: end };
    }
  }
  const fallback = schedule[0];
  return { ...fallback, activeStart: 0, activeEnd: 7 };
}

/* ---- Palette segment mapping ------------------------------------- */
const segColor = (id, theme) => {
  if (theme === 'dark') {
    return {
      sleep: '#1e2026',
      school: '#36322d',
      training: '#b45309',
      coding: '#f59e0b',
    }[id] || '#36322d';
  }
  return {
    sleep: '#e9e6e0',
    school: '#d5cdc1',
    training: '#d98a5b',
    coding: '#c2410c',
  }[id] || '#d5cdc1';
};

const segAccent = (id, p) => (id === 'coding' || id === 'training' ? p.accent : p.textMuted);

/* ---- Minimal crisp vector icons (24x24 viewBox) ------------------ */
function activityIcon(icon, color, x, y, size) {
  const scale = r2(size / 24);
  const paths = {
    coding: `
      <path d="M8.5 7.5 4 12l4.5 4.5M15.5 7.5 20 12l-4.5 4.5M13.6 5.8l-3.2 12.4" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    school: `
      <path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M6.5 11.8v4.3c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.3" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M21 9.5v5" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>`,
    training: `
      <path d="M7.4 3.5h9.2l3.9 3.9v9.2l-3.9 3.9H7.4l-3.9-3.9V7.4l3.9-3.9Z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M7.5 12h9M9 9.2v5.6M15 9.2v5.6M6.8 10.6v2.8M17.2 10.6v2.8" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>`,
    sleep: `
      <path d="M18.6 14.9A7.4 7.4 0 0 1 9.1 5.4a7.4 7.4 0 1 0 9.5 9.5Z" fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M15.2 4.8h3.3l-3.3 3.4h3.3" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  };
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${scale})">${paths[icon] || paths.coding}</g>`;
}

function stackIcon(icon, color, x, y, size) {
  const scale = r2(size / 24);
  const icons = {
    python: `<path d="M12 3.2c-2.5 0-4.2.9-4.2 3.2v1.9h4.4v.8H6.4C4.2 9.1 3 10.7 3 13c0 2.4 1.3 4 3.4 4h1.7v-2c0-1.9 1.6-3.4 3.5-3.4h4.4c1.4 0 2.5-1.1 2.5-2.5V6.4c0-2-1.9-3.2-4.5-3.2Zm-2 2.2a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7Z" fill="${color}"/><path d="M12 20.8c2.5 0 4.2-.9 4.2-3.2v-1.9h-4.4v-.8h5.8c2.2 0 3.4-1.6 3.4-3.9 0-2.4-1.3-4-3.4-4h-1.7v2c0 1.9-1.6 3.4-3.5 3.4H8c-1.4 0-2.5 1.1-2.5 2.5v2.7c0 2 1.9 3.2 4.5 3.2Zm2-2.2a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7Z" fill="${color}" opacity="0.75"/>`,
    javascript: `<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M10.5 10.2v5c0 1.3-.8 2-1.9 2-.8 0-1.4-.3-1.8-.9M17.2 11.4c-.3-.8-.9-1.2-1.9-1.2-1.1 0-1.8.6-1.8 1.4 0 .9.7 1.3 1.9 1.7 1.3.4 2.1.9 2.1 2.1 0 1.2-.9 2-2.4 2-1.2 0-2.1-.5-2.5-1.5" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>`,
    typescript: `<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M6.5 10.3h5.4M9.2 10.3V17M17.3 11.4c-.3-.8-.9-1.2-1.8-1.2-1 0-1.7.6-1.7 1.4 0 .9.6 1.2 1.8 1.6 1.2.4 2 .9 2 2 0 1.2-.9 1.9-2.2 1.9-1.1 0-2-.5-2.4-1.4" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>`,
    dart: `<path d="M6 6h9.5l5 5v7.5L15 19H7.5L3 14.5V9l3-3Z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 6l12.5 12.5M6 6l9 4 5.5 1" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`,
    flutter: `<path d="M14.2 3.2 4.8 12.6l2.9 2.9 12.3-12.3h-5.8ZM14.2 11.8 9.2 16.8l2.9 2.9 7.9-7.9h-5.8Z" fill="${color}" opacity="0.9"/><path d="m9.2 16.8 2.9-2.9 4.5 4.5-2.9 2.9-4.5-4.5Z" fill="${color}" opacity="0.55"/>`,
    nextjs: `<circle cx="12" cy="12" r="9" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M9 16V8l7.5 10M15.2 8v5.5" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    gemini: `<path d="M12 2.8c.9 4.8 4.4 8.3 9.2 9.2-4.8.9-8.3 4.4-9.2 9.2-.9-4.8-4.4-8.3-9.2-9.2 4.8-.9 8.3-4.4 9.2-9.2Z" fill="${color}"/>`,
    agent: `<circle cx="12" cy="5.5" r="2.2" fill="none" stroke="${color}" stroke-width="1.8"/><circle cx="6" cy="17.5" r="2.2" fill="none" stroke="${color}" stroke-width="1.8"/><circle cx="18" cy="17.5" r="2.2" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M11 7.4 7.2 15.5M13 7.4l3.8 8.1M8.2 17.5h7.6" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>`,
    llm: `<rect x="5.5" y="5.5" width="13" height="13" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M9 9.5h6M9 12.5h6M9 15.5h3.5M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>`,
    mongodb: `<path d="M12 2.8c2.8 3.6 4.8 6.8 4.8 10.1 0 3.4-2 6-4.8 7.5-2.8-1.5-4.8-4.1-4.8-7.5 0-3.3 2-6.5 4.8-10.1Z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6.8v14.5" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`,
    postgresql: `<ellipse cx="12" cy="6.5" rx="7" ry="3" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M5 6.5v11c0 1.7 3.1 3 7 3s7-1.3 7-3v-11M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" fill="none" stroke="${color}" stroke-width="1.8"/>`,
    gcp: `<path d="M7.4 17.5h9.5a4 4 0 0 0 .8-7.9A5.4 5.4 0 0 0 7.2 8.4a3.8 3.8 0 0 0 .2 9.1Z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`,
    netlify: `<path d="M12 3.2 20.8 12 12 20.8 3.2 12 12 3.2Z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 12h9M12 7.5v9" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>`,
  };
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${scale})">${icons[icon] || icons.llm}</g>`;
}

/* ---- Embedded logo loader from assets/logos/ --------------------- */
const LOGO_EXTS = [
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
];

function loadLogoDataUri(key) {
  for (const [ext, mime] of LOGO_EXTS) {
    const full = join(LOGOS_DIR, `${key}${ext}`);
    if (existsSync(full)) {
      const data = readFileSync(full).toString('base64');
      return `data:${mime};base64,${data}`;
    }
  }
  return null;
}

/* ---- Word wrapper for clean multi-line SVG copy ------------------ */
function wrapText(text, maxChars, maxLines = 4) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = next;
    }
  }
  const usedCount = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const rest = words.slice(usedCount).join(' ');
  if (rest) lines.push(rest);
  if (lines.length > maxLines) lines.length = maxLines;
  const last = lines[lines.length - 1];
  if (last && last.length > maxChars + 2) {
    lines[lines.length - 1] = `${last.slice(0, maxChars - 1).trimEnd()}…`;
  }
  return lines;
}

/* ---- Polar arc math (0deg = top / 00:00 Tehran) ------------------ */
const polar = (cx, cy, r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [r2(cx + r * Math.cos(rad)), r2(cy + r * Math.sin(rad))];
};

function arcPath(cx, cy, r, startDeg, endDeg) {
  const sweep = endDeg - startDeg;
  const largeArc = sweep > 180 ? 1 : 0;
  const [x1, y1] = polar(cx, cy, r, startDeg);
  const [x2, y2] = polar(cx, cy, r, endDeg);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

/* ---- 1) HERO BANNER (920 x 264) ---------------------------------- */
function buildHero(theme, clock, current) {
  const p = palette[theme];
  const cx = 758;
  const cy = 118;
  const radius = 66;
  const nowDeg = (clock.hourFloat / 24) * 360;
  const [dotX, dotY] = polar(cx, cy, radius, nowDeg);
  const cursorX = 40 + Math.round(cfg.identity.prompt.length * 7.8 + 6);

  const ringBlocks = [
    { id: 'sleep', start: 347.5, end: 462.5 },
    { id: 'school', start: 107.5, end: 237.5 },
    { id: 'coding', start: 242.5, end: 267.5 },
    { id: 'training', start: 272.5, end: 327.5 },
    { id: 'coding', start: 332.5, end: 342.5 },
  ];

  const arcsSvg = ringBlocks
    .map((b) => {
      const isNow = b.id === current.id;
      const d = arcPath(cx, cy, radius, b.start, b.end);
      return `<path d="${d}" fill="none" stroke="${segColor(b.id, theme)}" stroke-width="${isNow ? 9 : 7}" stroke-linecap="butt" opacity="${isNow ? 1 : theme === 'dark' ? 0.85 : 0.9}"/>`;
    })
    .join('\n    ');

  let px = 40;
  const pillsSvg = cfg.identity.statuses
    .map((label) => {
      const pillW = Math.round(label.length * 6.8 + 34);
      const x = px;
      px += pillW + 10;
      return `<g>
      <rect x="${x}" y="196" width="${pillW}" height="28" rx="14" fill="${p.surfaceElevated}" stroke="${p.border}"/>
      <circle cx="${x + 15}" cy="210" r="3.5" fill="${p.accent}"/>
      <text x="${x + 26}" y="214" font-family="${MONO}" font-size="11" fill="${p.textMuted}">${esc(label)}</text>
    </g>`;
    })
    .join('\n    ');

  const [t0x, t0y] = polar(cx, cy, radius + 16, 0);
  const [t6x, t6y] = polar(cx, cy, radius + 18, 90);
  const [t12x, t12y] = polar(cx, cy, radius + 16, 180);
  const [t18x, t18y] = polar(cx, cy, radius + 19, 270);

  const glowOpacity = theme === 'dark' ? 0.16 : 0.1;
  const iconColor = current.id === 'sleep' ? p.textMuted : p.accent;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="920" height="264" viewBox="0 0 920 264" role="img" aria-label="${esc(cfg.identity.name)} — ${esc(cfg.identity.role)}. Right now: ${esc(current.label)}">
  <defs>
    <linearGradient id="hero-grad-${theme}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${p.accent}"/>
      <stop offset="100%" stop-color="${p.accentSecondary}"/>
    </linearGradient>
    <radialGradient id="hero-glow-${theme}" cx="82%" cy="46%" r="38%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="${glowOpacity}"/>
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0"/>
    </radialGradient>
    <style>
      .blink { animation: vh-blink 1.2s steps(2, start) infinite; }
      @keyframes vh-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.18; } }
      @media (prefers-reduced-motion: reduce) { .blink { animation: none; } }
    </style>
  </defs>

  <rect x="0.5" y="0.5" width="919" height="263" rx="16" fill="${p.surface}" stroke="${p.border}"/>
  <rect x="0.5" y="0.5" width="919" height="263" rx="16" fill="url(#hero-glow-${theme})"/>

  <!-- left: identity -->
  <text x="40" y="58" font-family="${MONO}" font-size="13" fill="${p.textSubtle}">${esc(cfg.identity.prompt)}</text>
  <rect class="blink" x="${cursorX}" y="46" width="8" height="14" rx="1.5" fill="${p.accent}"/>

  <text x="40" y="122" font-family="${SANS}" font-size="54" font-weight="800" letter-spacing="-1.5" fill="${p.text}">${esc(cfg.identity.name)}</text>
  <text x="40" y="168" font-family="${SANS}" font-size="30" font-weight="700" letter-spacing="-0.6" fill="url(#hero-grad-${theme})">${esc(cfg.identity.role)}</text>

  ${pillsSvg}

  <!-- right: live Tehran 24h ring -->
  <g>
    <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${p.borderSubtle}" stroke-width="7"/>
    ${arcsSvg}
    <circle cx="${cx}" cy="${cy}" r="45" fill="${p.bg}" stroke="${p.border}"/>
    ${activityIcon(current.icon, iconColor, cx - 22, cy - 22, 44)}

    <text x="${t0x}" y="${t0y + 3}" text-anchor="middle" font-family="${MONO}" font-size="9.5" fill="${p.textSubtle}">00</text>
    <text x="${t6x}" y="${t6y + 3}" text-anchor="middle" font-family="${MONO}" font-size="9.5" fill="${p.textSubtle}">06</text>
    <text x="${t12x}" y="${t12y + 4}" text-anchor="middle" font-family="${MONO}" font-size="9.5" fill="${p.textSubtle}">12</text>
    <text x="${t18x}" y="${t18y + 3}" text-anchor="middle" font-family="${MONO}" font-size="9.5" fill="${p.textSubtle}">18</text>

    <circle cx="${dotX}" cy="${dotY}" r="9" fill="${p.accent}" fill-opacity="0.28"/>
    <circle cx="${dotX}" cy="${dotY}" r="4.5" fill="${p.accent}" stroke="${p.surface}" stroke-width="1.8"/>

    <text x="${cx}" y="224" text-anchor="middle" font-family="${SANS}" font-size="13" font-weight="600" fill="${p.text}">Right now &#xB7; ${esc(current.label)}</text>
    <text x="${cx}" y="242" text-anchor="middle" font-family="${MONO}" font-size="10.5" fill="${p.textMuted}">${esc(cfg.timezoneLabel)} ${esc(clock.timeText)} &#xB7; ${esc(clock.jalaliText)}</text>
  </g>
</svg>
`;
}

/* ---- 2) LIVE DAILY RHYTHM CARD (920 x 170) ----------------------- */
function buildNowCard(theme, clock, current) {
  const p = palette[theme];
  const barX = 32;
  const barW = 856;
  const barY = 114;
  const barH = 14;
  const markerX = r2(barX + (clock.hourFloat / 24) * barW);

  const flatSegs = [];
  for (const item of cfg.schedule) {
    for (const [start, end] of item.segments) {
      flatSegs.push({ id: item.id, start, end });
    }
  }
  flatSegs.sort((a, b) => a.start - b.start);

  const segsSvg = flatSegs
    .map((s) => {
      const x = r2(barX + (s.start / 24) * barW + 1);
      const w = r2(((s.end - s.start) / 24) * barW - 2);
      const isNow = s.id === current.id;
      return `<rect x="${x}" y="${barY}" width="${w}" height="${barH}" rx="4" fill="${segColor(s.id, theme)}" opacity="${isNow ? 1 : theme === 'dark' ? 0.78 : 0.85}"/>`;
    })
    .join('\n    ');

  const tickHours = [0, 7, 12, 16, 18, 22, 24];
  const ticksSvg = tickHours
    .map((h) => {
      const x = r2(barX + (h / 24) * barW);
      const anchor = h === 0 ? 'start' : h === 24 ? 'end' : 'middle';
      return `<text x="${x}" y="106" text-anchor="${anchor}" font-family="${MONO}" font-size="10" fill="${p.textSubtle}">${String(h).padStart(2, '0')}</text>`;
    })
    .join('\n    ');

  let lx = barX;
  const legendSvg = cfg.schedule
    .map((item) => {
      const txt = `${item.shortLabel} ${item.hoursText}`;
      const itemW = Math.round(txt.length * 6.4 + 34);
      const x = lx;
      lx += itemW + 14;
      return `<g>
      <rect x="${x}" y="141" width="10" height="10" rx="3" fill="${segColor(item.id, theme)}"/>
      <text x="${x + 16}" y="150" font-family="${MONO}" font-size="10.5" fill="${item.id === current.id ? p.text : p.textMuted}">${esc(txt)}</text>
    </g>`;
    })
    .join('\n    ');

  const iconBg = current.id === 'sleep' ? p.surfaceElevated : p.accent;
  const iconBgOp = current.id === 'sleep' ? 1 : theme === 'dark' ? 0.14 : 0.1;
  const iconStroke = current.id === 'sleep' ? p.border : p.accent;
  const iconStrokeOp = current.id === 'sleep' ? 1 : 0.34;
  const iconColor = current.id === 'sleep' ? p.textMuted : p.accent;
  const timeBadgeText = `${cfg.timezoneLabel} ${clock.timeText} · ${clock.jalaliText}`;
  const timeBadgeW = Math.round(timeBadgeText.length * 6.7 + 28);
  const timeBadgeX = 888 - timeBadgeW;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="920" height="170" viewBox="0 0 920 170" role="img" aria-label="Daily schedule right now: ${esc(current.label)} (${esc(timeBadgeText)})">
  <rect x="0.5" y="0.5" width="919" height="169" rx="16" fill="${p.surface}" stroke="${p.border}"/>

  <rect x="32" y="22" width="62" height="62" rx="14" fill="${iconBg}" fill-opacity="${iconBgOp}" stroke="${iconStroke}" stroke-opacity="${iconStrokeOp}"/>
  ${activityIcon(current.icon, iconColor, 46, 36, 34)}

  <text x="112" y="40" font-family="${MONO}" font-size="10.5" font-weight="700" letter-spacing="1.1" fill="${segAccent(current.id, p)}">RIGHT NOW &#xB7; ${esc(cfg.timezoneLabel.toUpperCase())} (UTC+3:30)</text>
  <text x="112" y="68" font-family="${SANS}" font-size="24" font-weight="700" fill="${p.text}">${esc(current.label)}</text>
  <text x="112" y="85" font-family="${SANS}" font-size="12.5" fill="${p.textMuted}">${esc(current.sub)}</text>

  <rect x="${timeBadgeX}" y="26" width="${timeBadgeW}" height="28" rx="14" fill="${p.surfaceElevated}" stroke="${p.border}"/>
  <circle cx="${timeBadgeX + 14}" cy="40" r="3.2" fill="${p.accent}"/>
  <text x="${timeBadgeX + 24}" y="44" font-family="${MONO}" font-size="10.5" fill="${p.textMuted}">${esc(timeBadgeText)}</text>

  ${ticksSvg}
  ${segsSvg}

  <line x1="${markerX}" y1="109" x2="${markerX}" y2="133" stroke="${p.text}" stroke-width="2" stroke-linecap="round"/>
  <circle cx="${markerX}" cy="121" r="6.5" fill="${p.accent}" stroke="${p.surface}" stroke-width="2"/>

  ${legendSvg}
</svg>
`;
}

/* ---- 3) PROJECT CARD (452 x 232) --------------------------------- */
function buildProjectCard(project, theme) {
  const p = palette[theme];
  const dataUri = loadLogoDataUri(project.logo);
  const logoSvg = dataUri
    ? `<clipPath id="clip-${project.id}-${theme}"><rect x="28" y="28" width="48" height="48" rx="11"/></clipPath>
  <rect x="24" y="24" width="56" height="56" rx="14" fill="${p.surfaceElevated}" stroke="${p.border}"/>
  <image href="${dataUri}" x="28" y="28" width="48" height="48" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-${project.id}-${theme})"/>`
    : `<rect x="24" y="24" width="56" height="56" rx="14" fill="${p.accent}" fill-opacity="${theme === 'dark' ? 0.12 : 0.08}" stroke="${p.accent}" stroke-opacity="0.30"/>
  <text x="52" y="60" text-anchor="middle" font-family="${SANS}" font-size="24" font-weight="800" fill="${p.accent}">${esc(project.fallbackLetter)}</text>`;

  const badgeW = Math.round(project.badge.length * 6.8 + 20);
  const descLines = wrapText(project.description, 54, 4);
  const descSvg = descLines
    .map(
      (line, i) =>
        `<text x="24" y="${110 + i * 19}" font-family="${SANS}" font-size="12.5" fill="${p.textMuted}">${esc(line)}</text>`
    )
    .join('\n  ');

  let tx = 24;
  const tagsSvg = project.tags
    .map((tag) => {
      const w = Math.round(tag.length * 6.5 + 20);
      const x = tx;
      tx += w + 8;
      return `<rect x="${x}" y="190" width="${w}" height="24" rx="6" fill="${p.surfaceElevated}" stroke="${p.border}"/>
  <text x="${x + 10}" y="206" font-family="${MONO}" font-size="10.5" fill="${p.textSubtle}">${esc(tag)}</text>`;
    })
    .join('\n  ');

  const linkCue = project.url
    ? `<text x="428" y="206" text-anchor="end" font-family="${MONO}" font-size="11" fill="${p.accent}">open &#x2197;</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="452" height="232" viewBox="0 0 452 232" role="img" aria-label="${esc(project.name)} — ${esc(project.badge)}">
  <rect x="0.5" y="0.5" width="451" height="231" rx="16" fill="${p.surface}" stroke="${p.border}"/>
  ${logoSvg}

  <text x="96" y="50" font-family="${SANS}" font-size="21" font-weight="800" letter-spacing="-0.3" fill="${p.text}">${esc(project.name)}</text>
  <rect x="96" y="59" width="${badgeW}" height="20" rx="10" fill="${p.accent}" fill-opacity="${theme === 'dark' ? 0.12 : 0.08}" stroke="${p.accent}" stroke-opacity="0.28"/>
  <text x="${96 + badgeW / 2}" y="72.5" text-anchor="middle" font-family="${MONO}" font-size="10" fill="${p.accent}">${esc(project.badge)}</text>

  ${descSvg}
  <line x1="24" y1="178" x2="428" y2="178" stroke="${p.borderSubtle}" stroke-width="1"/>
  ${tagsSvg}
  ${linkCue}
</svg>
`;
}

/* ---- 4) STACK BENTO CARD (452 x 154) ----------------------------- */
function buildStackCard(group, theme) {
  const p = palette[theme];
  const maxRowRight = 428;
  let x = 24;
  let y = 70;
  const chipH = 30;
  const gapX = 8;
  const gapY = 9;

  const chipsSvg = group.items
    .map((item) => {
      const w = Math.round(item.name.length * 7.2 + 40);
      if (x + w > maxRowRight && x > 24) {
        x = 24;
        y += chipH + gapY;
      }
      const cx = x;
      const cy = y;
      x += w + gapX;
      return `<g>
    <rect x="${cx}" y="${cy}" width="${w}" height="${chipH}" rx="8" fill="${p.surfaceElevated}" stroke="${p.border}"/>
    ${stackIcon(item.icon, p.accent, cx + 10, cy + 7.5, 15)}
    <text x="${cx + 31}" y="${cy + 19.5}" font-family="${SANS}" font-size="12" font-weight="600" fill="${p.text}">${esc(item.name)}</text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="452" height="154" viewBox="0 0 452 154" role="img" aria-label="${esc(group.title)} stack">
  <rect x="0.5" y="0.5" width="451" height="153" rx="16" fill="${p.surface}" stroke="${p.border}"/>
  <text x="24" y="38" font-family="${SANS}" font-size="16" font-weight="700" fill="${p.text}">${esc(group.title)}</text>
  <text x="428" y="38" text-anchor="end" font-family="${MONO}" font-size="10.5" letter-spacing="0.6" fill="${p.textSubtle}">${esc(group.subtitle.toUpperCase())}</text>
  <line x1="24" y1="52" x2="428" y2="52" stroke="${p.borderSubtle}" stroke-width="1"/>
  ${chipsSvg}
</svg>
`;
}

/* ---- Emit all cards ---------------------------------------------- */
mkdirSync(ASSETS, { recursive: true });
const now = parseNowArg();
const clock = getTehranClock(now, cfg.timezone);
const current = getCurrentActivity(cfg.schedule, clock.hourFloat);

let count = 0;
const emit = (filename, content) => {
  writeFileSync(join(ASSETS, filename), content, 'utf8');
  count += 1;
};

for (const theme of ['dark', 'light']) {
  emit(`hero-${theme}.svg`, buildHero(theme, clock, current));
  emit(`now-${theme}.svg`, buildNowCard(theme, clock, current));
  for (const project of cfg.projects) {
    emit(`project-${project.id}-${theme}.svg`, buildProjectCard(project, theme));
  }
  for (const group of cfg.stack) {
    emit(`stack-${group.id}-${theme}.svg`, buildStackCard(group, theme));
  }
}

console.log(`▸ Built ${count} SVGs | Tehran ${clock.timeText} (${clock.jalaliText}) | Right now: ${current.label}`);
