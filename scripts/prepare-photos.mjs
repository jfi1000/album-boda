/**
 * Prepara fotos y videos para el álbum:
 * Solo procesa los slug definidos en src/config.ts (site.albums).
 * 1) Copia cada original TAL CUAL a public/originales/<slug>/
 * 2) Genera copias de trabajo en src/assets/fotos/<slug>/
 *    - corrige orientación EXIF
 *    - solo reduce si el lado largo supera 4000 px (calidad ≥ 95, sin submuestreo de croma)
 *    - HEIC/HEIF → JPEG (Astro/navegador no sirven HEIC)
 *    - si no hace falta tocarlas, copia el archivo sin recodificar
 * 3) Copia videos a public/videos/<slug>/ (sin recodificar)
 * 4) Omite destinos que ya existen
 *
 * Uso: npm run prepare-photos
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import convert from 'heic-convert';
import { parseFile } from 'music-metadata';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SOURCE_ROOT = path.join(ROOT, 'fotos-originales');
const PUBLIC_ROOT = path.join(ROOT, 'public', 'originales');
const ASSETS_ROOT = path.join(ROOT, 'src', 'assets', 'fotos');
const VIDEOS_ROOT = path.join(ROOT, 'public', 'videos');

const MAX_LONG_SIDE = 4000;
const CONCURRENCY = 2;
const IMAGE_EXT = new Set([
	'.jpg',
	'.jpeg',
	'.png',
	'.webp',
	'.tif',
	'.tiff',
	'.heic',
	'.heif',
]);
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm']);
/** Live Photos del iPhone suelen durar ≤ ~3.5 s; solo copiamos clips más largos. */
const MIN_VIDEO_SECONDS = 3.5;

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

async function listByExt(dir, exts) {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	return entries
		.filter((e) => e.isFile() && exts.has(path.extname(e.name).toLowerCase()))
		.map((e) => e.name)
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

async function listImages(dir) {
	return listByExt(dir, IMAGE_EXT);
}

async function listVideos(dir) {
	return listByExt(dir, VIDEO_EXT);
}

async function videoDurationSeconds(filePath) {
	const meta = await parseFile(filePath, { duration: true });
	return meta.format.duration ?? 0;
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

function workDestFor(src, dest) {
	const ext = path.extname(src).toLowerCase();
	if (ext === '.tif' || ext === '.tiff') return dest.replace(/\.tif{1,2}$/i, '.jpg');
	if (ext === '.heic' || ext === '.heif') return dest.replace(/\.hei[cf]$/i, '.jpg');
	return dest;
}

function isJpegBuffer(buf) {
	return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isHeicContainer(buf) {
	// ....ftyp....
	return buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp';
}

async function heicToJpegBuffer(src) {
	const inputBuffer = await fs.readFile(src);
	// Algunos archivos llegan con extensión .HEIC pero son JPEG
	if (isJpegBuffer(inputBuffer)) {
		return inputBuffer;
	}
	if (!isHeicContainer(inputBuffer)) {
		throw new Error('input buffer is not a HEIC image');
	}
	const outputBuffer = await convert({
		buffer: inputBuffer,
		format: 'JPEG',
		quality: 0.95,
	});
	return Buffer.from(outputBuffer);
}

/**
 * Copia de trabajo para Astro: orientar EXIF y, si hace falta, reducir.
 * Sin re-encode si ya está bien orientada y ≤ 4000 px (excepto HEIC/TIFF).
 */
async function prepareWorkCopy(src, dest) {
	const outDest = workDestFor(src, dest);
	if (await exists(outDest)) {
		return 'skip';
	}
	await ensureDir(path.dirname(outDest));

	const ext = path.extname(src).toLowerCase();
	const isHeic = ext === '.heic' || ext === '.heif';

	let input = src;
	if (isHeic) {
		input = await heicToJpegBuffer(src);
	}

	const meta = await sharp(input, { failOn: 'none' }).metadata();
	const orientation = meta.orientation ?? 1;
	const needsOrient = orientation !== 1;
	const width = meta.width ?? 0;
	const height = meta.height ?? 0;
	const longSide = Math.max(width, height);
	const needsResize = longSide > MAX_LONG_SIDE;

	if (!isHeic && ext !== '.tif' && ext !== '.tiff' && !needsOrient && !needsResize) {
		await fs.copyFile(src, outDest);
		return 'copy';
	}

	let pipeline = sharp(input, { failOn: 'none' }).rotate();

	if (needsResize) {
		pipeline = pipeline.resize({
			width: MAX_LONG_SIDE,
			height: MAX_LONG_SIDE,
			fit: 'inside',
			withoutEnlargement: true,
		});
	}

	if (ext === '.png' && !isHeic) {
		await pipeline.png({ compressionLevel: 6 }).toFile(outDest);
	} else if (ext === '.webp' && !isHeic) {
		await pipeline.webp({ quality: 95 }).toFile(outDest);
	} else {
		await pipeline.jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(outDest);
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

	let stats = {
		originals: { copy: 0, skip: 0 },
		work: { copy: 0, orient: 0, resize: 0, skip: 0, error: 0 },
		videos: { copy: 0, skip: 0, short: 0, error: 0 },
	};

	for (const album of albums) {
		const srcDir = path.join(SOURCE_ROOT, album);
		const images = await listImages(srcDir);
		const videos = await listVideos(srcDir);
		console.log(`\n[${album}] ${images.length} imagen(es), ${videos.length} video(s)`);

		await mapPool(images, CONCURRENCY, async (filename) => {
			const src = path.join(srcDir, filename);
			const publicDest = path.join(PUBLIC_ROOT, album, filename);
			const assetDest = path.join(ASSETS_ROOT, album, filename);

			try {
				const o = await copyOriginal(src, publicDest);
				stats.originals[o] += 1;

				const w = await prepareWorkCopy(src, assetDest);
				stats.work[w] += 1;

				const mark =
					o === 'skip' && w === 'skip'
						? '·'
						: o === 'copy' || w === 'copy' || w === 'orient' || w === 'resize'
							? '✓'
							: '?';
				console.log(`  ${mark} ${filename}  (original:${o}, trabajo:${w})`);
			} catch (err) {
				stats.work.error += 1;
				const msg = err instanceof Error ? err.message : String(err);
				console.error(`  ✗ ${filename}  (${msg.split('\n')[0]})`);
			}
		});

		await mapPool(videos, CONCURRENCY, async (filename) => {
			const src = path.join(srcDir, filename);
			const videoDest = path.join(VIDEOS_ROOT, album, filename);
			try {
				const seconds = await videoDurationSeconds(src);
				if (seconds <= MIN_VIDEO_SECONDS) {
					stats.videos.short += 1;
					// Quitar copia previa si era un Live Photo / clip corto
					if (await exists(videoDest)) {
						await fs.unlink(videoDest);
					}
					console.log(`  · ${filename}  (video:short ${seconds.toFixed(1)}s)`);
					return;
				}
				const v = await copyOriginal(src, videoDest);
				stats.videos[v] += 1;
				console.log(
					`  ${v === 'skip' ? '·' : '✓'} ${filename}  (video:${v} ${seconds.toFixed(1)}s)`,
				);
			} catch (err) {
				stats.videos.error += 1;
				const msg = err instanceof Error ? err.message : String(err);
				console.error(`  ✗ ${filename}  (${msg.split('\n')[0]})`);
			}
		});
	}

	console.log('\nResumen');
	console.log(
		`  Originales → public/originales: ${stats.originals.copy} copiados, ${stats.originals.skip} omitidos`,
	);
	console.log(
		`  Trabajo → src/assets/fotos: ${stats.work.copy} copiados, ${stats.work.orient} orientados, ${stats.work.resize} reducidos, ${stats.work.skip} omitidos, ${stats.work.error} errores`,
	);
	console.log(
		`  Videos → public/videos: ${stats.videos.copy} copiados, ${stats.videos.skip} omitidos, ${stats.videos.short} cortos/Live Photo omitidos, ${stats.videos.error} errores`,
	);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
