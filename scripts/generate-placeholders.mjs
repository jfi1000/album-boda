/**
 * Genera fotos de ejemplo en fotos-originales/<slug>/ para ver el diseño.
 * Luego: npm run prepare-photos
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_ROOT = path.join(ROOT, 'fotos-originales');

/** Álbumes de ejemplo (alineados con src/config.ts) */
const albums = {
	oficial: [
		{ name: '01-entrada.jpg', w: 2400, h: 1600, c1: '#3d4f5f', c2: '#c4b7a6' },
		{ name: '02-votos.jpg', w: 1600, h: 2400, c1: '#2f3b45', c2: '#d9cfc3' },
		{ name: '03-anillos.jpg', w: 2200, h: 1800, c1: '#5a4e45', c2: '#e4ddd4' },
		{ name: '04-beso.jpg', w: 2400, h: 1500, c1: '#44525c', c2: '#b9a994' },
		{ name: '05-brindis.jpg', w: 2400, h: 1600, c1: '#4a3f4f', c2: '#d8c6b0' },
		{ name: '06-baile.jpg', w: 1800, h: 2400, c1: '#3a4550', c2: '#cfc0ae' },
		{ name: '07-familia.jpg', w: 2200, h: 1600, c1: '#46545c', c2: '#d6cdc2' },
		{ name: '08-detalle.jpg', w: 2000, h: 2000, c1: '#2c333a', c2: '#a89a88' },
	],
};

function escapeXml(text) {
	return String(text)
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}

function svgFor({ w, h, c1, c2, label }) {
	const safe = escapeXml(label);
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="${Math.round(w * 0.72)}" cy="${Math.round(h * 0.28)}" r="${Math.round(Math.min(w, h) * 0.18)}" fill="rgba(255,255,255,0.12)"/>
  <text x="50%" y="50%" text-anchor="middle" fill="rgba(255,255,255,0.88)" font-family="Georgia, serif" font-size="${Math.round(Math.min(w, h) * 0.055)}">${safe}</text>
</svg>`;
}

async function writeJpeg(dest, spec, label) {
	await fs.mkdir(path.dirname(dest), { recursive: true });
	const svg = svgFor({ ...spec, label });
	await sharp(Buffer.from(svg)).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toFile(dest);
}

async function main() {
	for (const [slug, photos] of Object.entries(albums)) {
		for (const photo of photos) {
			const dest = path.join(SOURCE_ROOT, slug, photo.name);
			await writeJpeg(dest, photo, `${slug} · ${photo.name.replace(/\.jpg$/i, '')}`);
			console.log('creado', path.relative(ROOT, dest));
		}
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
