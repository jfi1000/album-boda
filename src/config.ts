export type Album = {
	/** Carpeta: fotos-originales/<slug>/, src/assets/fotos/<slug>/, public/originales/<slug>/ */
	slug: string;
	/** Título visible del álbum */
	title: string;
	/** Crédito del fotógrafo (texto completo) */
	credit: string;
};

/** Datos fáciles de cambiar del sitio */
export const site = {
	groom: 'José Luis',
	bride: 'Paola Suarez',
	/** Texto visible en portada y títulos */
	date: '30 oct 2021',
	/** Para <time datetime> */
	dateISO: '2021-10-30',
	title: 'José Luis & Paola Suarez',
	description: 'Álbum de bodas — privado',
	/**
	 * Álbumes. Añadir uno nuevo = nuevo elemento aquí + carpeta con el mismo slug.
	 * No hace falta tocar páginas ni el loader de fotos.
	 */
	albums: [
		{
			slug: 'oficial',
			title: 'Fotografías Wedding Photographer',
			credit: 'Fotografía por Ulises Arriaga',
		},
	] satisfies Album[],
};

export function getAlbum(slug: string): Album | undefined {
	return site.albums.find((a) => a.slug === slug);
}
