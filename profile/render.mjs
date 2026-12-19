import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const config = JSON.parse(await fs.readFile(path.join(__dirname, "config.json"), "utf8"));
const cardsDir = path.join(__dirname, "cards");
await fs.mkdir(cardsDir, { recursive: true });

// Load JetBrains Mono TTFs
const fontRegularBuf = await fs.readFile(path.join(__dirname, "fonts", "JetBrainsMono-Regular.ttf"));
const fontBoldBuf = await fs.readFile(path.join(__dirname, "fonts", "JetBrainsMono-Bold.ttf"));

// Load GitHub data if available, otherwise use sample data
let ghData = null;
let isSampleData = false;
try {
  ghData = JSON.parse(await fs.readFile(path.join(__dirname, "data", "github.json"), "utf8"));
} catch {
  isSampleData = true;
  ghData = buildSampleData();
}

function buildSampleData() {
  const weeks = [];
  const start = new Date("2025-12-21T00:00:00Z");
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start.getTime() + (w * 7 + d) * 86400000);
      const seed = (w * 31 + d * 17) % 13;
      const isStreak = w >= 36 && w <= 39;
      const level = isStreak ? (seed % 3) + 2 : seed < 4 ? 0 : (seed % 4) + 1;
      days.push({
        date: dt.toISOString().slice(0, 10),
        count: level === 0 ? 0 : level * 2,
        level
      });
    }
    weeks.push(days);
  }
  return {
    username: config.username,
    stats: { commits: 420, prs: 28, issues: 14, stars: 36, repos: 22 },
    calendar: { totalContributions: 512, weeks },
    languages: [
      { name: "JavaScript", color: "#F7DF1E", size: 42000 },
      { name: "Python", color: "#3776AB", size: 28000 },
      { name: "TypeScript", color: "#3178C6", size: 16000 },
      { name: "CSS", color: "#1572B6", size: 8000 },
      { name: "HTML", color: "#E34F26", size: 6000 }
    ]
  };
}

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function getIconSvgPath(slug) {
  const key = "si" + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (icon && icon.path) return icon.path;
  // Simple line-icon fallback (code brackets)
  return "M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z";
}

async function embedFontCss(charsUsed, needsBold = true) {
  const uniqueChars = [...new Set(charsUsed + "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:-_()[]/->@&")].join("");
  const subReg = await subsetFont(fontRegularBuf, uniqueChars, { targetFormat: "woff2" });
  let css = `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${subReg.toString("base64")}) format('woff2');}`;
  if (needsBold) {
    const subBold = await subsetFont(fontBoldBuf, uniqueChars, { targetFormat: "woff2" });
    css += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${subBold.toString("base64")}) format('woff2');}`;
  }
  return css;
}

function wrapSvg({ width, height, title, theme, fontCss, extraCss, body }) {
  const p = config.palette[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
<style>
${fontCss}
text{font-family:'JetBrains Mono',monospace;}
.sq-pop{animation:sqPop 12s ease-in-out infinite;animation-fill-mode:both;}
@keyframes sqPop{
  0%{opacity:0;transform:scale(0.35);}
  6%{opacity:1;transform:scale(1);}
  86%{opacity:1;transform:scale(1);}
  93%{opacity:0;transform:scale(0.35);}
  100%{opacity:0;transform:scale(0.35);}
}
@media (prefers-reduced-motion:reduce){
  *{animation:none !important;opacity:1 !important;transform:none !important;}
}
${extraCss || ""}
</style>
<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
${body}
</svg>
`;
}

// 5x7 Pixel Font for Header Name
const FONT_5X7 = {
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01110","10001","10000","10000","10000","10001","01110"],
  D: ["11110","10001","10001","10001","10001","10001","11110"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01110","10001","10000","10111","10001","10001","01110"],
  H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["01110","00100","00100","00100","00100","00100","01110"],
  J: ["00111","00010","00010","00010","10010","10010","01100"],
  K: ["10001","10010","10100","11000","10100","10010","10001"],
  L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  Q: ["01110","10001","10001","10001","10101","10010","01101"],
  R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"],
  V: ["10001","10001","10001","10001","10001","01010","00100"],
  W: ["10001","10001","10001","10101","10101","11011","10001"],
  X: ["10001","10001","01010","00100","01010","10001","10001"],
  Y: ["10001","10001","01010","00100","00100","00100","00100"],
  Z: ["11111","00001","00010","00100","01000","10000","11111"],
  " ": ["00000","00000","00000","00000","00000","00000","00000"]
};

// Build 7 shades from theme squares + intermediate blends
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lerpHex(a, b, t) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}
function getSevenShades(p) {
  const s = p.squares;
  return [
    s[0],
    lerpHex(s[0], s[1], 0.5),
    s[1],
    s[2],
    s[3],
    lerpHex(s[3], s[4], 0.5),
    s[4]
  ];
}

// 1. HEADER CARD (1280x420)
async function renderHeader(theme) {
  const p = config.palette[theme];
  const shades = getSevenShades(p);
  const avatarPath = path.join(__dirname, "avatar.jpg");
  let pixels = new Uint8Array(40 * 40).fill(128);
  try {
    const { data } = await sharp(avatarPath)
      .resize(40, 40, { fit: "cover", position: "attention" })
      .greyscale()
      .normalize()
      .raw()
      .toBuffer({ resolveWithObject: true });
    pixels = data;
  } catch {
    // Fallback gradient if avatar missing
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const dist = Math.hypot(x - 20, y - 18);
        pixels[y * 40 + x] = dist < 12 ? 70 : 230;
      }
    }
  }

  // Estimate background luminance from corners
  const cornerAvg = (pixels[0] + pixels[39] + pixels[39 * 40] + pixels[39 * 40 + 39]) / 4;
  const bgIsLight = cornerAvg > 160;

  let avatarRects = "";
  const ax0 = 46;
  const ay0 = 42;
  const cell = 8.4;
  const gap = 1.4;
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const lum = pixels[y * 40 + x];
      const isBg = bgIsLight ? lum > 225 : lum < 25;
      let shadeIdx = 0;
      if (!isBg) {
        // Flip shades between light and dark mode so face features always read clearly
        const norm = lum / 255;
        const level = theme === "light" ? 1 - norm : norm;
        shadeIdx = Math.max(1, Math.min(6, Math.round(level * 5) + 1));
      }
      const delay = ((x + y) * 0.018).toFixed(2);
      const rx = (ax0 + x * cell).toFixed(1);
      const ry = (ay0 + y * cell).toFixed(1);
      avatarRects += `<rect class="sq-pop" style="animation-delay:${delay}s;transform-origin:${Number(rx) + 3.5}px ${Number(ry) + 3.5}px" x="${rx}" y="${ry}" width="${(cell - gap).toFixed(1)}" height="${(cell - gap).toFixed(1)}" rx="1.6" fill="${shades[shadeIdx]}"/>`;
    }
  }

  // Pixel-font name on right
  const name = (config.headerName || "NIKHLESH").toUpperCase().slice(0, 8);
  const cols = name.length * 6 - 1; // e.g. 8*6-1 = 47
  const rows = 9; // 1 top pad + 7 glyph + 1 bottom pad
  const nx0 = 430;
  const ny0 = 72;
  const nCell = 16.5;
  const nGap = 3.2;

  let nameGrid = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const charIdx = Math.floor(c / 6);
      const charCol = c % 6;
      let isLit = false;
      if (r >= 1 && r <= 7 && charCol < 5 && charIdx < name.length) {
        const glyph = FONT_5X7[name[charIdx]] || FONT_5X7[" "];
        isLit = glyph[r - 1][charCol] === "1";
      }
      const rx = (nx0 + c * nCell).toFixed(1);
      const ry = (ny0 + r * nCell).toFixed(1);
      const randLevel = ((r * 13 + c * 7) % 3);
      const baseFill = p.squares[randLevel === 0 ? 0 : 1];
      const litFill = theme === "dark" ? p.squares[4] : p.squares[3];
      const delay = (0.3 + c * 0.032).toFixed(2);
      if (isLit) {
        nameGrid += `<rect x="${rx}" y="${ry}" width="${nCell - nGap}" height="${nCell - nGap}" rx="3" fill="${baseFill}"/>`;
        nameGrid += `<rect class="name-sq" style="animation-delay:${delay}s" x="${rx}" y="${ry}" width="${nCell - nGap}" height="${nCell - nGap}" rx="3" fill="${litFill}"/>`;
      } else {
        nameGrid += `<rect x="${rx}" y="${ry}" width="${nCell - nGap}" height="${nCell - nGap}" rx="3" fill="${p.squares[0]}"/>`;
      }
    }
  }

  const fontCss = await embedFontCss(config.role + config.location + config.fullName);
  const extraCss = `
  .name-sq{animation:nameLit 12s ease-in-out infinite;animation-fill-mode:both;}
  @keyframes nameLit{
    0%,4%{opacity:0.15;filter:brightness(1);}
    12%{opacity:1;filter:brightness(1.35);}
    22%{opacity:1;filter:brightness(1);}
    86%{opacity:1;filter:brightness(1);}
    93%,100%{opacity:0.15;filter:brightness(1);}
  }
  .sweep{animation:sweepMove 12s ease-in-out infinite;}
  @keyframes sweepMove{
    0%,14%{transform:translateX(0px);opacity:0;}
    20%{opacity:0.35;}
    30%{transform:translateX(820px);opacity:0;}
    100%{transform:translateX(820px);opacity:0;}
  }`;

  const body = `
  <g>${avatarRects}</g>
  <g>${nameGrid}</g>
  <rect class="sweep" x="420" y="68" width="60" height="160" fill="${p.text}" opacity="0" rx="12"/>
  <text x="430" y="272" font-size="22" font-weight="700" fill="${p.text}">${esc(config.role)}</text>
  <text x="430" y="310" font-size="16" fill="${p.secondary}">${esc(config.location)} · @${esc(config.username)}</text>
  <rect x="430" y="340" width="775" height="2" fill="${p.border}"/>
  <text x="430" y="370" font-size="13" fill="${p.secondary}">Building products, AI systems &amp; open-source tools — every square tells a story.</text>
  `;
  return wrapSvg({ width: 1280, height: 420, title: `${config.fullName} header`, theme, fontCss, extraCss, body });
}

// 2. ABOUT CARD (1280x250)
async function renderAbout(theme) {
  const p = config.palette[theme];
  const commits = config.about;
  let rows = "";
  let allText = "$ git log --graph --oneline ";
  commits.forEach((c, idx) => {
    const y = 92 + idx * 38;
    const hash = shortHash(c.message);
    const headTag = idx === 0 ? " (HEAD -> main)" : "";
    allText += `${hash} ${c.message} ${c.date} ${headTag} `;
    const delay = (0.15 + idx * 0.25).toFixed(2);
    rows += `
    <g class="commit-row" style="animation-delay:${delay}s">
      <circle cx="58" cy="${y - 5}" r="5.5" fill="${idx === 0 ? p.squares[4] : p.squares[3]}"/>
      <text x="82" y="${y}" font-size="15" font-weight="700" fill="${p.squares[3]}">${hash}</text>
      <text x="160" y="${y}" font-size="15" fill="${p.text}">${esc(c.message)}</text>
      ${idx === 0 ? `<text x="160" y="${y}" dx="${c.message.length * 9.1 + 12}" font-size="14" font-weight="700" fill="${p.squares[4]}">(HEAD -&gt; main)</text>` : ""}
      <text x="1236" y="${y}" text-anchor="end" font-size="13" fill="${p.secondary}">${esc(c.date)}</text>
    </g>`;
  });

  const fontCss = await embedFontCss(allText);
  const extraCss = `
  .branch-line{stroke-dasharray:140;stroke-dashoffset:140;animation:drawLine 12s ease-out infinite;}
  @keyframes drawLine{0%{stroke-dashoffset:140;}16%,86%{stroke-dashoffset:0;}93%,100%{stroke-dashoffset:140;}}
  .commit-row{animation:fadeRow 12s ease-out infinite;animation-fill-mode:both;}
  @keyframes fadeRow{0%{opacity:0;transform:translateX(-8px);}8%,86%{opacity:1;transform:translateX(0);}93%,100%{opacity:0;transform:translateX(-8px);}}`;

  const body = `
  <text x="44" y="46" font-size="14" font-weight="700" fill="${p.secondary}">$ git log --graph --oneline</text>
  <line class="branch-line" x1="58" y1="87" x2="58" y2="${92 + (commits.length - 1) * 38 - 5}" stroke="${p.squares[2]}" stroke-width="2.5"/>
  ${rows}
  `;
  return wrapSvg({ width: 1280, height: 245, title: "About git log", theme, fontCss, extraCss, body });
}

// 3. STACK CARD (1280x270)
async function renderStack(theme) {
  const p = config.palette[theme];
  const items = config.stack.slice(0, 16);
  let tiles = "";
  let allText = "TECH STACK ";
  const tileW = 136;
  const tileH = 82;
  const gapX = 14;
  const gapY = 14;
  const startX = 46;
  const startY = 66;

  items.forEach((item, i) => {
    allText += item.name + " ";
    const col = i % 8;
    const row = Math.floor(i / 8);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (i * 0.09).toFixed(2);
    const dPath = getIconSvgPath(item.slug);
    tiles += `
    <g class="tile-flip" style="animation-delay:${delay}s;transform-origin:${x + tileW / 2}px ${y + tileH / 2}px">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1.5"/>
      <g transform="translate(${x + tileW / 2 - 14}, ${y + 14}) scale(1.16)">
        <path d="${dPath}" fill="${p.squares[3]}"/>
      </g>
      <text x="${x + tileW / 2}" y="${y + 66}" text-anchor="middle" font-size="13" font-weight="700" fill="${p.text}">${esc(item.name)}</text>
    </g>`;
  });

  const fontCss = await embedFontCss(allText);
  const extraCss = `
  .tile-flip{animation:tileIn 12s ease-in-out infinite;animation-fill-mode:both;}
  @keyframes tileIn{0%{opacity:0;transform:scaleY(0.1);}8%,86%{opacity:1;transform:scaleY(1);}93%,100%{opacity:0;transform:scaleY(0.1);}}`;

  const body = `
  <text x="46" y="42" font-size="14" font-weight="700" fill="${p.secondary}">TECH STACK · ${items.length} TOOLS</text>
  ${tiles}
  `;
  return wrapSvg({ width: 1280, height: 266, title: "Tech Stack", theme, fontCss, extraCss, body });
}

// 4. STATS CARD (630x320)
async function renderStats(theme) {
  const p = config.palette[theme];
  const s = ghData.stats;
  const metrics = [
    { label: "Commits", val: s.commits },
    { label: "PRs", val: s.prs },
    { label: "Issues", val: s.issues },
    { label: "Stars", val: s.stars },
    { label: "Repos", val: s.repos }
  ];
  let allText = "STATS Sample data ";
  metrics.forEach((m) => { allText += `${m.label} ${m.val} `; });

  const maxBlocks = 8;
  let towers = "";
  const colW = 104;
  const startX = 56;
  const baseY = 258;
  const blockH = 18;
  const blockGap = 4;

  metrics.forEach((m, idx) => {
    const x = startX + idx * colW;
    // Log scale so small numbers still show nicely
    const blocks = m.val <= 0 ? 1 : Math.min(maxBlocks, Math.max(2, Math.round((Math.log10(m.val + 1) / 3) * maxBlocks)));
    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      const delay = (idx * 0.14 + b * 0.08).toFixed(2);
      towers += `<rect class="drop-blk" style="animation-delay:${delay}s" x="${x}" y="${by}" width="64" height="${blockH}" rx="4" fill="${p.squares[shadeIdx]}"/>`;
    }
    const topY = baseY - blocks * (blockH + blockGap) - 10;
    const numDelay = (idx * 0.14 + blocks * 0.08 + 0.1).toFixed(2);
    towers += `<text class="sq-pop" style="animation-delay:${numDelay}s" x="${x + 32}" y="${topY}" text-anchor="middle" font-size="15" font-weight="700" fill="${p.text}">${m.val}</text>`;
    towers += `<text x="${x + 32}" y="286" text-anchor="middle" font-size="13" fill="${p.secondary}">${m.label}</text>`;
  });

  const fontCss = await embedFontCss(allText);
  const extraCss = `
  .drop-blk{animation:dropIn 12s ease-out infinite;animation-fill-mode:both;}
  @keyframes dropIn{0%{opacity:0;transform:translateY(-24px);}7%,86%{opacity:1;transform:translateY(0);}93%,100%{opacity:0;transform:translateY(-24px);}}`;

  const body = `
  <text x="40" y="42" font-size="14" font-weight="700" fill="${p.secondary}">GITHUB STATS</text>
  ${isSampleData ? `<text x="590" y="42" text-anchor="end" font-size="11" fill="${p.secondary}">Sample data</text>` : ""}
  ${towers}
  `;
  return wrapSvg({ width: 630, height: 320, title: "GitHub Stats", theme, fontCss, extraCss, body });
}

// 5. LANGUAGES CARD (630x320)
async function renderLanguages(theme) {
  const p = config.palette[theme];
  const langs = (ghData.languages || []).slice(0, 5);
  const totalSize = langs.reduce((a, b) => a + b.size, 0) || 1;
  const counts = langs.map((l) => Math.max(1, Math.round((l.size / totalSize) * 100)));
  // Normalize to exactly 100
  let sum = counts.reduce((a, b) => a + b, 0);
  if (counts.length > 0) counts[0] += 100 - sum;

  const langColors = [p.squares[4], p.squares[3], p.squares[2], p.squares[1], p.secondary];
  const cells = [];
  langs.forEach((l, li) => {
    for (let k = 0; k < counts[li]; k++) cells.push(langColors[li]);
  });

  let grid = "";
  const gx0 = 42;
  const gy0 = 72;
  const cell = 21;
  const gap = 3.5;
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = (gx0 + c * cell).toFixed(1);
    const y = (gy0 + r * cell).toFixed(1);
    const delay = (i * 0.022).toFixed(2);
    grid += `<rect class="sq-pop" style="animation-delay:${delay}s;transform-origin:${Number(x) + 9}px ${Number(y) + 9}px" x="${x}" y="${y}" width="${cell - gap}" height="${cell - gap}" rx="3.5" fill="${cells[i] || p.squares[0]}"/>`;
  }

  let legend = "";
  let allText = "LANGUAGES Sample data ";
  langs.forEach((l, idx) => {
    const ly = 94 + idx * 40;
    const pct = counts[idx];
    allText += `${l.name} ${pct}% `;
    legend += `
    <rect x="288" y="${ly - 13}" width="14" height="14" rx="3" fill="${langColors[idx]}"/>
    <text x="312" y="${ly}" font-size="14" font-weight="700" fill="${p.text}">${esc(l.name)}</text>
    <text x="588" y="${ly}" text-anchor="end" font-size="14" fill="${p.secondary}">${pct}%</text>`;
  });

  const fontCss = await embedFontCss(allText);
  const body = `
  <text x="42" y="42" font-size="14" font-weight="700" fill="${p.secondary}">LANGUAGES · 10x10 GRID</text>
  ${isSampleData ? `<text x="588" y="42" text-anchor="end" font-size="11" fill="${p.secondary}">Sample data</text>` : ""}
  ${grid}
  ${legend}
  `;
  return wrapSvg({ width: 630, height: 320, title: "Languages", theme, fontCss, body });
}

// Compute streak metrics from calendar weeks
function computeStreaks(weeks) {
  const flat = weeks.flat();
  let longest = 0, longestStart = "", longestEnd = "";
  let cur = 0, curStart = "";
  let bestIndices = new Set();
  let tmpIndices = [];

  flat.forEach((d, idx) => {
    if (d.count > 0) {
      if (cur === 0) curStart = d.date;
      cur++;
      tmpIndices.push(idx);
      if (cur > longest) {
        longest = cur;
        longestStart = curStart;
        longestEnd = d.date;
        bestIndices = new Set(tmpIndices);
      }
    } else {
      cur = 0;
      tmpIndices = [];
    }
  });

  // Current streak from end
  let activeStreak = 0;
  for (let i = flat.length - 1; i >= 0; i--) {
    if (flat[i].count > 0) activeStreak++;
    else if (i < flat.length - 1) break;
  }

  return { longest, longestStart, longestEnd, activeStreak, bestIndices };
}

// 6. STREAK CARD (1280x270)
async function renderStreak(theme) {
  const p = config.palette[theme];
  const weeks = ghData.calendar.weeks.slice(-52);
  const { longest, longestStart, longestEnd, activeStreak, bestIndices } = computeStreaks(weeks);

  let squares = "";
  const gx0 = 46;
  const gy0 = 70;
  const cell = 15.2;
  const gap = 2.8;
  let flatIdx = 0;
  let streakStep = 0;

  weeks.forEach((week, w) => {
    week.forEach((day, d) => {
      const x = (gx0 + w * cell).toFixed(1);
      const y = (gy0 + d * cell).toFixed(1);
      const fill = p.squares[Math.max(0, Math.min(4, day.level))];
      const isLongest = bestIndices.has(flatIdx);
      if (isLongest) {
        const delay = (0.4 + streakStep * 0.05).toFixed(2);
        streakStep++;
        squares += `<rect x="${x}" y="${y}" width="${cell - gap}" height="${cell - gap}" rx="2.5" fill="${p.squares[1]}"/>`;
        squares += `<rect class="sq-pop" style="animation-delay:${delay}s;transform-origin:${Number(x) + 6}px ${Number(y) + 6}px" x="${x}" y="${y}" width="${cell - gap}" height="${cell - gap}" rx="2.5" fill="${p.squares[4]}"/>`;
      } else {
        squares += `<rect x="${x}" y="${y}" width="${cell - gap}" height="${cell - gap}" rx="2.5" fill="${fill}"/>`;
      }
      flatIdx++;
    });
  });

  const statsX = 875;
  const totalStr = String(ghData.calendar.totalContributions);
  const curStr = `${activeStreak} days`;
  const longStr = `${longest} days`;
  const rangeStr = longestStart ? `${longestStart} -> ${longestEnd}` : "N/A";
  const allText = `CONTRIBUTIONS & STREAK Total Current Longest ${totalStr} ${curStr} ${longStr} ${rangeStr} Sample data`;
  const fontCss = await embedFontCss(allText);

  const body = `
  <text x="46" y="42" font-size="14" font-weight="700" fill="${p.secondary}">CONTRIBUTION CALENDAR &amp; LONGEST STREAK</text>
  ${isSampleData ? `<text x="1234" y="42" text-anchor="end" font-size="11" fill="${p.secondary}">Sample data</text>` : ""}
  ${squares}
  <line x1="852" y1="68" x2="852" y2="215" stroke="${p.border}" stroke-width="1.5"/>
  <text x="${statsX}" y="92" font-size="12" fill="${p.secondary}">TOTAL CONTRIBUTIONS</text>
  <text x="${statsX}" y="116" font-size="22" font-weight="700" fill="${p.text}">${totalStr}</text>
  <text x="${statsX}" y="148" font-size="12" fill="${p.secondary}">CURRENT STREAK</text>
  <text x="${statsX}" y="172" font-size="20" font-weight="700" fill="${p.squares[3]}">${curStr}</text>
  <text x="${statsX}" y="204" font-size="12" fill="${p.secondary}">LONGEST STREAK</text>
  <text x="${statsX}" y="228" font-size="20" font-weight="700" fill="${p.squares[4]}">${longStr}</text>
  <text x="${statsX}" y="248" font-size="11" fill="${p.secondary}">${esc(rangeStr)}</text>
  `;
  return wrapSvg({ width: 1280, height: 266, title: "Contribution Streak", theme, fontCss, body });
}

// 7A. PROJECTS HEADING (1280x72)
async function renderProjectsHeader(theme) {
  const p = config.palette[theme];
  const text = "FEATURED PROJECTS · BUILT WITH SQUARES & CODE";
  const fontCss = await embedFontCss(text);
  let dots = "";
  for (let i = 0; i < 6; i++) {
    dots += `<rect class="sq-pop" style="animation-delay:${(i * 0.1).toFixed(2)}s" x="${1120 + i * 18}" y="29" width="12" height="12" rx="2.5" fill="${p.squares[i % 4 + 1]}"/>`;
  }
  const body = `
  <text x="46" y="42" font-size="15" font-weight="700" fill="${p.text}">${esc(text)}</text>
  ${dots}
  `;
  return wrapSvg({ width: 1280, height: 70, title: "Featured Projects", theme, fontCss, body });
}

// 7B. PROJECT CARD (630x220)
async function renderProjectCard(proj, idx, theme) {
  const p = config.palette[theme];
  // Wrap description to 2 lines cleanly
  const words = proj.description.split(" ");
  let line1 = "", line2 = "";
  for (const w of words) {
    if ((line1 + " " + w).trim().length <= 48) line1 = (line1 + " " + w).trim();
    else line2 = (line2 + " " + w).trim();
  }
  const allText = `${proj.name} ${proj.description} ${proj.language} ${proj.tags.join(" ")} ->`;
  const fontCss = await embedFontCss(allText);

  let tagsSvg = "";
  let tx = 36;
  proj.tags.slice(0, 3).forEach((tag, ti) => {
    const w = tag.length * 8.4 + 22;
    tagsSvg += `
    <rect class="sq-pop" style="animation-delay:${(idx * 0.12 + ti * 0.08).toFixed(2)}s" x="${tx}" y="156" width="${w}" height="28" rx="6" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
    <text x="${tx + w / 2}" y="174" text-anchor="middle" font-size="12" fill="${p.text}">${esc(tag)}</text>`;
    tx += w + 10;
  });

  const body = `
  <rect class="sq-pop" style="animation-delay:${(idx * 0.1).toFixed(2)}s" x="36" y="34" width="14" height="14" rx="3" fill="${p.squares[4]}"/>
  <text x="62" y="47" font-size="20" font-weight="700" fill="${p.text}">${esc(proj.name)}</text>
  <text x="594" y="47" text-anchor="end" font-size="15" font-weight="700" fill="${p.squares[3]}">-&gt;</text>
  <text x="36" y="88" font-size="14" fill="${p.secondary}">${esc(line1)}</text>
  <text x="36" y="112" font-size="14" fill="${p.secondary}">${esc(line2)}</text>
  ${tagsSvg}
  <circle cx="514" cy="170" r="6" fill="${proj.languageColor || p.squares[3]}"/>
  <text x="528" y="175" font-size="13" font-weight="700" fill="${p.secondary}">${esc(proj.language)}</text>
  `;
  return wrapSvg({ width: 630, height: 215, title: `${proj.name} project`, theme, fontCss, body });
}

// 8. LINK BUTTON (300x88)
async function renderLinkCard(link, idx, theme) {
  const p = config.palette[theme];
  const dPath = getIconSvgPath(link.slug);
  const allText = `${link.label} ${link.handle}`;
  const fontCss = await embedFontCss(allText);
  const delay = (idx * 0.12).toFixed(2);
  const body = `
  <rect class="sq-pop" style="animation-delay:${delay}s" x="20" y="20" width="48" height="48" rx="10" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1.2"/>
  <g transform="translate(32, 32) scale(1)">
    <path d="${dPath}" fill="${p.squares[4]}"/>
  </g>
  <text x="84" y="40" font-size="16" font-weight="700" fill="${p.text}">${esc(link.label)}</text>
  <text x="84" y="61" font-size="12" fill="${p.secondary}">${esc(link.handle)}</text>
  `;
  return wrapSvg({ width: 300, height: 88, title: link.label, theme, fontCss, body });
}

// 9. FOOTER CARD (1280x110)
async function renderFooter(theme) {
  const p = config.palette[theme];
  const text = "$ git push origin main Everything up-to-date";
  const fontCss = await embedFontCss(text);
  const totalSquares = 28;
  let bar = "";
  for (let i = 0; i < totalSquares; i++) {
    const x = 350 + i * 22;
    const delay = (0.2 + i * 0.06).toFixed(2);
    const shade = p.squares[Math.min(4, Math.floor(i / 7) + 1)];
    bar += `<rect x="${x}" y="47" width="16" height="16" rx="3" fill="${p.squares[0]}"/>`;
    bar += `<rect class="sq-pop" style="animation-delay:${delay}s;transform-origin:${x + 8}px 55px" x="${x}" y="47" width="16" height="16" rx="3" fill="${shade}"/>`;
  }
  const extraCss = `
  .done-txt{animation:doneFade 12s ease-in-out infinite;animation-fill-mode:both;}
  @keyframes doneFade{0%,16%{opacity:0;}24%,86%{opacity:1;}93%,100%{opacity:0;}}`;
  const body = `
  <text x="46" y="61" font-size="15" font-weight="700" fill="${p.text}">$ git push origin main</text>
  ${bar}
  <text class="done-txt" x="1234" y="61" text-anchor="end" font-size="15" font-weight="700" fill="${p.squares[4]}">Everything up-to-date</text>
  `;
  return wrapSvg({ width: 1280, height: 110, title: "Footer git push", theme, fontCss, extraCss, body });
}

// Render all cards in both light & dark
const themes = ["light", "dark"];
for (const theme of themes) {
  await fs.writeFile(path.join(cardsDir, `header-${theme}.svg`), await renderHeader(theme));
  await fs.writeFile(path.join(cardsDir, `about-${theme}.svg`), await renderAbout(theme));
  await fs.writeFile(path.join(cardsDir, `stack-${theme}.svg`), await renderStack(theme));
  await fs.writeFile(path.join(cardsDir, `stats-${theme}.svg`), await renderStats(theme));
  await fs.writeFile(path.join(cardsDir, `languages-${theme}.svg`), await renderLanguages(theme));
  await fs.writeFile(path.join(cardsDir, `streak-${theme}.svg`), await renderStreak(theme));
  await fs.writeFile(path.join(cardsDir, `projects-header-${theme}.svg`), await renderProjectsHeader(theme));
  for (let i = 0; i < config.projects.length; i++) {
    await fs.writeFile(path.join(cardsDir, `project-${i + 1}-${theme}.svg`), await renderProjectCard(config.projects[i], i, theme));
  }
  for (let i = 0; i < config.links.length; i++) {
    await fs.writeFile(path.join(cardsDir, `link-${i + 1}-${theme}.svg`), await renderLinkCard(config.links[i], i, theme));
  }
  await fs.writeFile(path.join(cardsDir, `footer-${theme}.svg`), await renderFooter(theme));
}

function pic(name, alt, width = "100%") {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg" /><img src="./profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}" /></picture>`;
}

const readme = `<p align="center">
  ${pic("header", `${config.fullName} — ${config.role}`, "100%")}
</p>

<p align="center">
  ${pic("about", "About me git log", "100%")}
</p>

<p align="center">
  ${pic("stack", "Tech stack", "100%")}
</p>

<p align="center">
  ${pic("stats", "GitHub stats", "49%")}
  ${pic("languages", "Top languages", "49%")}
</p>

<p align="center">
  ${pic("streak", "Contribution calendar and longest streak", "100%")}
</p>

<p align="center">
  ${pic("projects-header", "Featured projects", "100%")}
</p>

<p align="center">
  <a href="${config.projects[0].url}">${pic("project-1", config.projects[0].name, "49%")}</a>
  <a href="${config.projects[1].url}">${pic("project-2", config.projects[1].name, "49%")}</a>
</p>

<p align="center">
  <a href="${config.projects[2].url}">${pic("project-3", config.projects[2].name, "49%")}</a>
  <a href="${config.projects[3].url}">${pic("project-4", config.projects[3].name, "49%")}</a>
</p>

<p align="center">
  ${config.links.map((l, i) => `<a href="${l.url}">${pic(`link-${i + 1}`, l.label, "23%")}</a>`).join("\n  ")}
</p>

<p align="center">
  ${pic("footer", "git push origin main — Everything up-to-date", "100%")}
</p>
`;

await fs.writeFile(path.join(rootDir, "README.md"), readme);
console.log("Rendered all SVG cards (light & dark) and updated README.md");
