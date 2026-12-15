import fs from 'node:fs';
import path from 'node:path';

export type GalleryVideo = {
	id: string;
	filename: string;
	album: string;
	/** Ruta pública al archivo de video */
	href: string;
	alt: string;
};

const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm']);

function videosDir(albumSlug: string): string {
	return path.join(process.cwd(), 'public', 'videos', albumSlug);
}

function listVideoFilenames(albumSlug: string): string[] {
	const dir = videosDir(albumSlug);
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir, { withFileTypes: true })
		.filter((e) => e.isFile() && VIDEO_EXT.has(path.extname(e.name).toLowerCase()))
		.map((e) => e.name)
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

/** Videos de un álbum (copiados a public/videos/<slug>/). */
export function getVideosForAlbum(albumSlug: string): GalleryVideo[] {
	return listVideoFilenames(albumSlug).map((filename) => ({
		id: `${albumSlug}/${filename}`,
		filename,
		album: albumSlug,
		href: `/videos/${albumSlug}/${encodeURIComponent(filename)}`,
		alt: `${albumSlug} — ${filename}`,
	}));
}

export function countVideosForAlbum(albumSlug: string): number {
	return listVideoFilenames(albumSlug).length;
}
