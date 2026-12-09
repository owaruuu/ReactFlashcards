// Generates the PWA icons from the pengi telescope SVG (src/svg/).
// Run once after changing the logo: `node scripts/generate-pwa-icons.mjs`
//
// Every icon is the penguin centered on the app blue (the $background-blue
// from src/Styles/_Theme.scss). The maskable variant keeps the art a bit
// smaller than the regular icons because Android crops maskable icons into
// a circle — but 0.66 (the classic safe-zone recommendation) made the
// generated splash icon look tiny on the phone, so it sits at 0.75: bigger
// on the splash screen, with the round mask only grazing the art's edges.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "public", "icons");

const SOURCE = join(ROOT, "src", "svg", "pengi transparente for export.svg");
const VIEW_W = 1852;
const VIEW_H = 1409;

// $background-blue (#1f9ae1) from src/Styles/_Theme.scss
const BACKGROUND = { r: 31, g: 154, b: 225, alpha: 1 };

const VARIANTS = [
    { file: "icon-192.png", size: 192, artRatio: 0.78 },
    { file: "icon-512.png", size: 512, artRatio: 0.78 },
    { file: "icon-maskable-512.png", size: 512, artRatio: 0.75 },
    { file: "apple-touch-icon.png", size: 180, artRatio: 0.8 },
];

const source = readFileSync(SOURCE, "utf8");
// The source uses width="100%" height="100%", so it has no pixel size to
// rasterize at. Rebuild the open tag with explicit dimensions, keeping the
// original attributes (they declare the serif:/xlink: namespaces the inner
// paths use) and only swap the body for the sized variant.
const svgStart = source.indexOf("<svg");
const svgOpenEnd = source.indexOf(">", svgStart);
const openTag = source.slice(svgStart, svgOpenEnd + 1);
const inner = source.slice(svgOpenEnd + 1, source.lastIndexOf("</svg>"));

mkdirSync(OUT, { recursive: true });

for (const { file, size, artRatio } of VARIANTS) {
    // The viewBox is landscape, so the width is the limiting side inside
    // the square icon; the height keeps the aspect ratio.
    const artW = Math.round(size * artRatio);
    const artH = Math.round((artW * VIEW_H) / VIEW_W);

    const sizedOpenTag = openTag
        .replace(/width="[^"]*"/, `width="${artW}"`)
        .replace(/height="[^"]*"/, `height="${artH}"`);
    const wrapped = `${sizedOpenTag}${inner}</svg>`;
    const art = await sharp(Buffer.from(wrapped)).png().toBuffer();

    await sharp({
        create: {
            width: size,
            height: size,
            channels: 4,
            background: BACKGROUND,
        },
    })
        .composite([{ input: art, gravity: "centre" }])
        .png()
        .toFile(join(OUT, file));

    console.log(`generated public/icons/${file} (${size}x${size})`);
}
