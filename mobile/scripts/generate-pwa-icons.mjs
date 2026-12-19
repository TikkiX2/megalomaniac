import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const publicDir = path.resolve(root, '..', 'public');

const source = readFileSync(path.join(root, 'assets/logo.svg'), 'utf8');

function variant(viewBox) {
    return source.replace('viewBox="-10 -10 120 120"', `viewBox="${viewBox}"`);
}

const standard = variant('-10 -10 120 120');
const maskable = variant('-20 -20 140 140');

async function render(svg, size, target) {
    await sharp(Buffer.from(svg))
        .resize(size, size)
        .flatten({ background: '#F2E4C8' })
        .png()
        .toFile(path.join(publicDir, target));
    console.log(`${target} (${size}x${size})`);
}

await render(standard, 192, 'icons/icon-192.png');
await render(standard, 512, 'icons/icon-512.png');
await render(maskable, 512, 'icons/maskable-512.png');
await render(standard, 180, 'apple-touch-icon.png');
