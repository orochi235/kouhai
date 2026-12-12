// Draws every seal in outlets/web/src/seals.ts as an SVG mask, from Shippori Mincho B1 ExtraBold
// (OFL), so the page needs no CJK webfont; also writes the CSS that picks one, and the site's seal.
// Run with `npm run seals` after editing the list. The font is fetched to a temp dir and deleted.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import opentype from 'opentype.js';
import { SEALS } from '../outlets/web/src/seals.ts';

const FONT_URL =
  'https://github.com/google/fonts/raw/main/ofl/shipporiminchob1/ShipporiMinchoB1-ExtraBold.ttf';
const OUT = 'outlets/web/src/seals';
/** Where each glyph's em box sits in the 1120 × 2080 stamp, and its baseline within the em. */
const SLOTS = [61, 1024];
const BASELINE = 880;

function svgFor(text: string, font: opentype.Font): string {
  const glyphs = [...text].map((ch, i) => {
    const d = font.charToGlyph(ch).getPath(0, BASELINE, 1000).toPathData(0);
    return `        <path transform="translate(57 ${SLOTS[i]})" d="${d}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 2080">
  <!-- ${text} from Shippori Mincho B1 ExtraBold, SIL Open Font License 1.1 -->
  <defs>
    <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7"/>
      <feDisplacementMap in="SourceGraphic" scale="18"/>
    </filter>
    <mask id="cut">
      <rect width="1120" height="2080" fill="#fff"/>
      <g fill="#000">
${glyphs.join('\n')}
      </g>
    </mask>
  </defs>
  <g filter="url(#ink)">
    <rect x="16" y="16" width="1088" height="2048" rx="60" fill="#b0412e" mask="url(#cut)"/>
  </g>
</svg>
`;
}

const dir = await mkdtemp(join(tmpdir(), 'kouhai-seals-'));
try {
  const fontPath = process.env.SEAL_FONT ?? join(dir, 'font.ttf');
  if (!process.env.SEAL_FONT) {
    console.log('fetching Shippori Mincho B1 ExtraBold');
    const r = await fetch(FONT_URL);
    if (!r.ok) throw new Error(`font fetch: ${r.status}`);
    await writeFile(fontPath, Buffer.from(await r.arrayBuffer()));
  }
  const buf = await readFile(fontPath);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const css = ['/* Written by scripts/seals.ts; edit outlets/web/src/seals.ts instead. */'];
  for (const [i, s] of SEALS.entries()) {
    for (const ch of s.text)
      if (font.charToGlyph(ch).index === 0) throw new Error(`the font has no ${ch} (${s.id})`);
    const svg = svgFor(s.text, font);
    await writeFile(`${OUT}/${s.id}.svg`, svg);
    if (i === 0) await writeFile('site/seal.svg', svg);
    css.push(`.seal-${s.id} {\n  mask-image: url("./seals/${s.id}.svg"), var(--seal-fade);\n}`);
    console.log(`${String(i + 1).padStart(2)}/${SEALS.length}  ${s.text}  ${s.id}`);
  }
  await writeFile(`${OUT}/../seals.css`, `${css.join('\n\n')}\n`);
} finally {
  await rm(dir, { recursive: true, force: true });
}
