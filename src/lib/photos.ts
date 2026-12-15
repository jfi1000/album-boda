import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { site } from '../config';

export type GalleryPhoto = {
	id: string;
	filename: string;
	album: string;
	thumb: {
		src: string;
		width: number;
		height: number;
	};
	viewer: {
		src: string;
		width: number;
		height: number;
	};
	/** Ruta pública al original intacto (para descarga) */
	downloadHref: string;
	alt: string;
};

const allFotos = import.meta.glob<{ default: ImageMetadata }>(
	'/src/assets/fotos/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
	{ eager: true },
);

function sortByFilename(
	entries: [string, { default: ImageMetadata }][],
): [string, { default: ImageMetadata }][] {
	return entries.sort(([a], [b]) => {
		const fa = a.split('/').pop() ?? a;
		const fb = b.split('/').pop() ?? b;
		return fa.localeCompare(fb, undefined, { numeric: true, sensitivity: 'base' });
	});
}

function filenameFromPath(modulePath: string): string {
	return modulePath.split('/').pop() ?? modulePath;
}

function albumFromPath(modulePath: string): string | null {
	const marker = '/src/assets/fotos/';
	const idx = modulePath.indexOf(marker);
	if (idx === -1) return null;
	const rest = modulePath.slice(idx + marker.length);
	const album = rest.split('/')[0];
	return album || null;
}

/** Dimensiones del visor: lado largo ≤ 3200 px, sin ampliar. */
function viewerSize(meta: ImageMetadata): { width: number; height: number } {
	const longSide = Math.max(meta.width, meta.height);
	const scale = longSide > 3200 ? 3200 / longSide : 1;
	return {
		width: Math.max(1, Math.round(meta.width * scale)),
		height: Math.max(1, Math.round(meta.height * scale)),
	};
}

async function toGalleryPhoto(
	modulePath: string,
	meta: ImageMetadata,
	album: string,
): Promise<GalleryPhoto> {
	const filename = filenameFromPath(modulePath);
	const thumbWidth = Math.min(800, meta.width);
	const view = viewerSize(meta);

	// Solo `width` (sin height) para conservar proporción y evitar crop tipo cover.
	const [thumb, viewer] = await Promise.all([
		getImage({
			src: meta,
			width: thumbWidth,
			format: 'webp',
			quality: 80,
		}),
		getImage({
			src: meta,
			width: view.width,
			format: 'webp',
			quality: 92,
		}),
	]);

	return {
		id: `${album}/${filename}`,
		filename,
		album,
		thumb: {
			src: thumb.src,
			width: thumb.attributes.width as number,
			height: thumb.attributes.height as number,
		},
		viewer: {
			src: viewer.src,
			width: viewer.attributes.width as number,
			height: viewer.attributes.height as number,
		},
		downloadHref: `/originales/${album}/${filename}`,
		alt: `${album} — ${filename}`,
	};
}

function entriesForAlbum(albumSlug: string): [string, { default: ImageMetadata }][] {
	return sortByFilename(
		Object.entries(allFotos).filter(([path]) => albumFromPath(path) === albumSlug),
	);
}

/** Fotos de un álbum (carpeta), ordenadas por nombre de archivo. */
export async function getPhotosForAlbum(albumSlug: string): Promise<GalleryPhoto[]> {
	const entries = entriesForAlbum(albumSlug);
	const photos: GalleryPhoto[] = [];
	for (const [path, mod] of entries) {
		photos.push(await toGalleryPhoto(path, mod.default, albumSlug));
	}
	return photos;
}

/** Conteo sin generar variantes (barato para la portada). */
export function countPhotosForAlbum(albumSlug: string): number {
	return entriesForAlbum(albumSlug).length;
}

/** Imagen de portada: solo la primera foto del primer álbum (una variante). */
export async function getCoverImage(): Promise<{
	src: string;
	width: number;
	height: number;
} | null> {
	for (const album of site.albums) {
		const entries = entriesForAlbum(album.slug);
		const first = entries[0];
		if (!first) continue;
		const photo = await toGalleryPhoto(first[0], first[1].default, album.slug);
		return {
			src: photo.viewer.src,
			width: photo.viewer.width,
			height: photo.viewer.height,
		};
	}
	return null;
}

