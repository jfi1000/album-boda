/**
 * Prepara fotos públicas para la pantalla de acceso.
 * Entrada:  fotos-acceso/  (elige 5–8 fotos)
 * Salida:   public/acceso/1.webp, 2.webp, … + lista.json
 *
 * - lado largo ≤ 1200 px
 * - WebP calidad 80
 * - sin metadatos EXIF
 *
 * Uso: npm run prepare-acceso
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'fotos-acceso');
const DEST = path.join(ROOT, 'public', 'acceso');
const MAX_LONG = 1200;
const QUALITY = 80;
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff']);

async function exists(p) {
	try {
		await fs.access(p);
		return true;
	} catch {
		return false;
	}
}

async function main() {
	if (!(await exists(SOURCE))) {
		console.error(`No existe ${SOURCE}. Crea la carpeta y pon 5–8 fotos.`);
		process.exit(1);
	}

	const entries = await fs.readdir(SOURCE, { withFileTypes: true });
	const files = entries
		.filter((e) => e.isFile() && IMAGE_EXT.has(path.extname(e.name).toLowerCase()))
		.map((e) => e.name)
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

	if (files.length === 0) {
		console.error('No hay imágenes en fotos-acceso/.');
		process.exit(1);
	}

	await fs.mkdir(DEST, { recursive: true });

	// Limpia WebP/lista anteriores para no mezclar selecciones viejas
	const prev = await fs.readdir(DEST);
	for (const name of prev) {
		if (name === 'lista.json' || /^\d+\.webp$/i.test(name)) {
			await fs.unlink(path.join(DEST, name));
		}
	}

	const lista = [];
	let i = 1;
	for (const file of files) {
		const src = path.join(SOURCE, file);
		const outName = `${i}.webp`;
		const out = path.join(DEST, outName);

		await sharp(src, { failOn: 'none' })
			.rotate() // aplica orientación EXIF
			.resize({
				width: MAX_LONG,
				height: MAX_LONG,
				fit: 'inside',
				withoutEnlargement: true,
			})
			.webp({ quality: QUALITY })
			.toFile(out); // sharp no escribe EXIF en WebP por defecto

		lista.push(outName);
		console.log(`✓ ${file} → acceso/${outName}`);
		i += 1;
	}

	await fs.writeFile(path.join(DEST, 'lista.json'), JSON.stringify(lista, null, 2) + '\n', 'utf8');
	console.log(`\nlista.json: ${lista.length} foto(s)`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
