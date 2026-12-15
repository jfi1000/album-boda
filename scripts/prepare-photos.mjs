/**
 * Prepara fotos para el álbum:
 * Solo procesa los slug definidos en src/config.ts (site.albums).
 * 1) Copia cada original TAL CUAL a public/originales/<slug>/
 * 2) Genera copias de trabajo en src/assets/fotos/<slug>/
 *    - corrige orientación EXIF
 *    - solo reduce si el lado largo supera 4000 px (calidad ≥ 95, sin submuestreo de croma)
 *    - si no hace falta tocarlas, copia el archivo sin recodificar
 * 3) Omite destinos que ya existen
 *
 * Uso: npm run prepare-photos
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SOURCE_ROOT = path.join(ROOT, 'fotos-originales');
const PUBLIC_ROOT = path.join(ROOT, 'public', 'originales');
const ASSETS_ROOT = path.join(ROOT, 'src', 'assets', 'fotos');

const MAX_LONG_SIDE = 4000;
const CONCURRENCY = 2;
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff']);

async function exists(filePath) {
	try {
		await fs.access(filePath);
		return true;
	} catch {
		return false;
	}
}

async function ensureDir(dir) {
	await fs.mkdir(dir, { recursive: true });
}

/** Lee los slug de site.albums en src/config.ts (sin ejecutar TS). */
async function albumSlugsFromConfig() {
	const configPath = path.join(ROOT, 'src', 'config.ts');
	const text = await fs.readFile(configPath, 'utf8');
	const slugs = [...text.matchAll(/slug:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
	return [...new Set(slugs)];
}

async function listAlbumDirs() {
	if (!(await exists(SOURCE_ROOT))) {
		console.error(`No existe ${SOURCE_ROOT}. Crea carpetas por álbum (ej. oficial/).`);
		process.exit(1);
	}

	const configured = await albumSlugsFromConfig();
	if (configured.length === 0) {
		console.error('No se encontraron álbumes (slug) en src/config.ts');
		process.exit(1);
	}

	const present = [];
	for (const slug of configured) {
		if (await exists(path.join(SOURCE_ROOT, slug))) {
			present.push(slug);
		} else {
			console.warn(`Aviso: falta fotos-originales/${slug}/ (definido en config.ts)`);
		}
	}
	return present;
}

async function listImages(dir) {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	return entries
		.filter((e) => e.isFile() && IMAGE_EXT.has(path.extname(e.name).toLowerCase()))
		.map((e) => e.name)
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

async function mapPool(items, concurrency, fn) {
	let index = 0;
	const workers = Array.from({ length: Math.min(concurrency, Math.max(items.length, 1)) }, async () => {
		while (index < items.length) {
			const current = index++;
			await fn(items[current], current);
		}
	});
	await Promise.all(workers);
}

async function copyOriginal(src, dest) {
	if (await exists(dest)) {
		return 'skip';
	}
	await ensureDir(path.dirname(dest));
	await fs.copyFile(src, dest);
	return 'copy';
}

/**
 * Copia de trabajo para Astro: orientar EXIF y, si hace falta, reducir.
 * Sin re-encode si ya está bien orientada y ≤ 4000 px.
 */
async function prepareWorkCopy(src, dest) {
	if (await exists(dest)) {
		return 'skip';
	}
	await ensureDir(path.dirname(dest));

	const meta = await sharp(src, { failOn: 'none' }).metadata();
	const orientation = meta.orientation ?? 1;
	const needsOrient = orientation !== 1;
	const width = meta.width ?? 0;
	const height = meta.height ?? 0;
	const longSide = Math.max(width, height);
	const needsResize = longSide > MAX_LONG_SIDE;

	if (!needsOrient && !needsResize) {
		await fs.copyFile(src, dest);
		return 'copy';
	}

	let pipeline = sharp(src, { failOn: 'none' }).rotate(); // aplica EXIF y la elimina

	if (needsResize) {
		pipeline = pipeline.resize({
			width: MAX_LONG_SIDE,
			height: MAX_LONG_SIDE,
			fit: 'inside',
			withoutEnlargement: true,
		});
	}

	const ext = path.extname(src).toLowerCase();
	if (ext === '.png') {
		await pipeline.png({ compressionLevel: 6 }).toFile(dest);
	} else if (ext === '.webp') {
		await pipeline.webp({ quality: 95 }).toFile(dest);
	} else if (ext === '.tif' || ext === '.tiff') {
		// Astro/web: convertir TIFF grandes a JPEG de alta calidad
		const out = dest.replace(/\.tif{1,2}$/i, '.jpg');
		await pipeline.jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(out);
	} else {
		await pipeline.jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(dest);
	}

	return needsResize ? 'resize' : 'orient';
}

async function main() {
	const albums = await listAlbumDirs();
	if (albums.length === 0) {
		console.warn('No hay carpetas de álbum en fotos-originales/ para los slug de config.ts.');
		return;
	}

	console.log(`Álbumes: ${albums.join(', ')}`);
	console.log(`Concurrencia: ${CONCURRENCY}`);

	let stats = { originals: { copy: 0, skip: 0 }, work: { copy: 0, orient: 0, resize: 0, skip: 0 } };

	for (const album of albums) {
		const srcDir = path.join(SOURCE_ROOT, album);
		const images = await listImages(srcDir);
		console.log(`\n[${album}] ${images.length} archivo(s)`);

		await mapPool(images, CONCURRENCY, async (filename) => {
			const src = path.join(srcDir, filename);
			const publicDest = path.join(PUBLIC_ROOT, album, filename);
			const assetDest = path.join(ASSETS_ROOT, album, filename);

			const o = await copyOriginal(src, publicDest);
			stats.originals[o] += 1;

			const w = await prepareWorkCopy(src, assetDest);
			stats.work[w] += 1;

			const mark =
				o === 'skip' && w === 'skip' ? '·' : o === 'copy' || w === 'copy' || w === 'orient' || w === 'resize' ? '✓' : '?';
			console.log(`  ${mark} ${filename}  (original:${o}, trabajo:${w})`);
		});
	}

	console.log('\nResumen');
	console.log(
		`  Originales → public/originales: ${stats.originals.copy} copiados, ${stats.originals.skip} omitidos`,
	);
	console.log(
		`  Trabajo → src/assets/fotos: ${stats.work.copy} copiados, ${stats.work.orient} orientados, ${stats.work.resize} reducidos, ${stats.work.skip} omitidos`,
	);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
