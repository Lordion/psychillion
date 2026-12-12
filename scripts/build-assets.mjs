import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const BUBBLE_GRADIENT = `
  <radialGradient id="bubble" cx="34%" cy="27%" r="80%">
    <stop offset="0" stop-color="#e8fdff"/>
    <stop offset="32%" stop-color="#7dd3fc"/>
    <stop offset="68%" stop-color="#22d3ee"/>
    <stop offset="100%" stop-color="#0e7490"/>
  </radialGradient>`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>${BUBBLE_GRADIENT}</defs>
  <circle cx="32" cy="33" r="26" fill="url(#bubble)"/>
  <circle cx="32" cy="33" r="25" fill="none" stroke="#f0fdff" stroke-opacity="0.55" stroke-width="1.4"/>
  <ellipse cx="23" cy="22" rx="8" ry="4.6" fill="#ffffff" fill-opacity="0.85" transform="rotate(-28 23 22)"/>
  <circle cx="42" cy="44" r="2.6" fill="#ffffff" fill-opacity="0.4"/>
</svg>`;

function appIcon(size, bubbleRatio) {
  const c = size / 2;
  const r = size * bubbleRatio;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <radialGradient id="bg" cx="50%" cy="-10%" r="95%">
        <stop offset="0" stop-color="#0b3a55"/>
        <stop offset="55%" stop-color="#051a2c"/>
        <stop offset="100%" stop-color="#020812"/>
      </radialGradient>
      ${BUBBLE_GRADIENT}
      <radialGradient id="halo" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#22d3ee" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#bg)"/>
    <circle cx="${c}" cy="${c}" r="${r * 1.55}" fill="url(#halo)"/>
    <circle cx="${c}" cy="${c + r * 0.04}" r="${r}" fill="url(#bubble)"/>
    <circle cx="${c}" cy="${c + r * 0.04}" r="${r * 0.97}" fill="none" stroke="#f0fdff" stroke-opacity="0.55" stroke-width="${Math.max(2, size * 0.006)}"/>
    <ellipse cx="${c - r * 0.34}" cy="${c - r * 0.36}" rx="${r * 0.32}" ry="${r * 0.18}" fill="#ffffff" fill-opacity="0.85" transform="rotate(-28 ${c - r * 0.34} ${c - r * 0.36})"/>
    <circle cx="${c + r * 0.38}" cy="${c + r * 0.4}" r="${r * 0.1}" fill="#ffffff" fill-opacity="0.4"/>
  </svg>`;
}

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0b4a6b"/>
      <stop offset="42%" stop-color="#062a44"/>
      <stop offset="100%" stop-color="#020812"/>
    </linearGradient>
    ${BUBBLE_GRADIENT}
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#22d3ee" stop-opacity="0.4"/>
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#bae6fd" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#bae6fd" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#sea)"/>

  <g transform="rotate(12 320 0)"><rect x="250" y="-120" width="110" height="620" fill="url(#ray)"/></g>
  <g transform="rotate(8 520 0)"><rect x="470" y="-80" width="70" height="560" fill="url(#ray)"/></g>
  <g transform="rotate(-10 820 0)"><rect x="790" y="-100" width="90" height="600" fill="url(#ray)"/></g>

  <circle cx="120" cy="540" r="6" fill="#67e8f9" fill-opacity="0.25"/>
  <circle cx="240" cy="480" r="4" fill="#67e8f9" fill-opacity="0.2"/>
  <circle cx="330" cy="575" r="8" fill="#67e8f9" fill-opacity="0.18"/>
  <circle cx="560" cy="520" r="5" fill="#67e8f9" fill-opacity="0.22"/>
  <circle cx="640" cy="590" r="3" fill="#67e8f9" fill-opacity="0.25"/>

  <circle cx="980" cy="300" r="300" fill="url(#halo)"/>
  <circle cx="980" cy="305" r="158" fill="url(#bubble)"/>
  <circle cx="980" cy="305" r="153" fill="none" stroke="#f0fdff" stroke-opacity="0.5" stroke-width="3"/>
  <ellipse cx="925" cy="247" rx="53" ry="29" fill="#ffffff" fill-opacity="0.8" transform="rotate(-28 925 247)"/>
  <circle cx="1040" cy="378" r="15" fill="#ffffff" fill-opacity="0.35"/>
  <circle cx="1110" cy="150" r="22" fill="url(#bubble)" fill-opacity="0.55"/>
  <circle cx="1132" cy="108" r="10" fill="url(#bubble)" fill-opacity="0.4"/>

  <text x="80" y="250" font-family="Fira Sans Compressed" font-weight="800" font-size="116" fill="#f8fafc">Psychillion</text>
  <text x="84" y="322" font-family="DejaVu Sans" font-size="31" fill="#a5f3fc">Seven prompts. Twenty-five seconds.</text>
  <text x="84" y="366" font-family="DejaVu Sans" font-size="31" fill="#a5f3fc">The rarer the psychologist,</text>
  <text x="84" y="410" font-family="DejaVu Sans" font-size="31" fill="#a5f3fc">the deeper you dive.</text>
  <text x="84" y="512" font-family="DejaVu Sans" font-size="21" letter-spacing="4" fill="#7dd3fc">DAILY DIVE  ·  ENDLESS DIVE</text>
  <text x="84" y="552" font-family="DejaVu Sans" font-size="19" letter-spacing="2" fill="#475569">0M TO 7,000M</text>
</svg>`;

await mkdir("public/icons", { recursive: true });
await mkdir("src/app", { recursive: true });

await writeFile("src/app/icon.svg", icon);

await sharp(Buffer.from(appIcon(180, 0.3))).png().toFile("src/app/apple-icon.png");
await sharp(Buffer.from(appIcon(192, 0.3))).png().toFile("public/icons/icon-192.png");
await sharp(Buffer.from(appIcon(512, 0.3))).png().toFile("public/icons/icon-512.png");
await sharp(Buffer.from(appIcon(512, 0.235))).png().toFile("public/icons/maskable-512.png");
await sharp(Buffer.from(og)).png().toFile("public/og.png");

console.log("assets written");
