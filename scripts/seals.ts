// Draws each kanji in outlets/web/src/seals.ts as an SVG mask, from Shippori Mincho B1 ExtraBold
// (OFL), so the page needs no CJK webfont; also the stamp they are cut from, the CSS that picks
// them, and the site's seal (the default preset, whole). Run `npm run seals` after editing the
// lists. The font is fetched to a temp dir and deleted.
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import opentype from 'opentype.js';
import { HAI, KOU, PRESETS, slugOf } from '../outlets/web/src/seals.ts';

const FONT_URL =
  'https://github.com/google/fonts/raw/main/ofl/shipporiminchob1/ShipporiMinchoB1-ExtraBold.ttf';
const OUT = 'outlets/web/src/seals';
/** A glyph's em box sits 57 in and 61 down in its half of the 1120 × 2080 stamp; its baseline is 880 into the em. */
const LEFT = 57;
const TOP = 61;
const BASELINE = 880;

const INK = `<filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7"/>
      <feDisplacementMap in="SourceGraphic" scale="18"/>
    </filter>`;
const STAMP = 'x="16" y="16" width="1088" height="2048" rx="60"';

const pathOf = (font: opentype.Font, ch: string) => {
  if (font.charToGlyph(ch).index === 0) throw new Error(`the font has no ${ch}`);
  return font.charToGlyph(ch).getPath(0, BASELINE, 1000).toPathData(0);
};

/** One kanji, filling half the stamp, for the page to layer. */
const glyphSvg = (font: opentype.Font, ch: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 1040">
  <!-- ${ch} from Shippori Mincho B1 ExtraBold, SIL Open Font License 1.1 -->
  <defs>
    ${INK}
  </defs>
  <path filter="url(#ink)" transform="translate(${LEFT} ${TOP})" d="${pathOf(font, ch)}"/>
</svg>
`;

const stampSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 2080">
  <defs>
    ${INK}
  </defs>
  <rect filter="url(#ink)" ${STAMP}/>
</svg>
`;

/** Both kanji cut from the stamp in one image, for the site, which wears a fixed seal. */
const wholeSvg = (font: opentype.Font, text: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 2080">
  <!-- ${text} from Shippori Mincho B1 ExtraBold, SIL Open Font License 1.1 -->
  <defs>
    ${INK}
    <mask id="cut">
      <rect width="1120" height="2080" fill="#fff"/>
      <g fill="#000">
${[...text].map((ch, i) => `        <path transform="translate(${LEFT} ${TOP + i * 963})" d="${pathOf(font, ch)}"/>`).join('\n')}
      </g>
    </mask>
  </defs>
  <g filter="url(#ink)">
    <rect ${STAMP} fill="#b0412e" mask="url(#cut)"/>
  </g>
</svg>
`;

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

  for (const f of await readdir(OUT)) if (f.endsWith('.svg')) await rm(join(OUT, f));
  await writeFile(`${OUT}/stamp.svg`, stampSvg);
  const css = ['/* Written by scripts/seals.ts; edit outlets/web/src/seals.ts instead. */'];
  const all = [...KOU.map((k) => ['kou', k.char]), ...HAI.map((h) => ['hai', h.char])];
  for (const [i, [slot, ch]] of all.entries()) {
    const slug = slugOf(ch);
    await writeFile(`${OUT}/${slug}.svg`, glyphSvg(font, ch));
    css.push(`.seal-${slot}-${slug} {\n  --seal-${slot}: url("./seals/${slug}.svg");\n}`);
    console.log(`${String(i + 1).padStart(2)}/${all.length}  ${ch}  ${slot}`);
  }
  await writeFile(`${OUT}/../seals.css`, `${css.join('\n\n')}\n`);
  const first = PRESETS[0];
  if (first) await writeFile('site/seal.svg', wholeSvg(font, first.kou + first.hai));
} finally {
  await rm(dir, { recursive: true, force: true });
}
