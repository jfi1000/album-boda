export type Album = {
	/** Carpeta: fotos-originales/<slug>/, src/assets/fotos/<slug>/, public/originales/<slug>/ */
	slug: string;
	/** Título visible del álbum */
	title: string;
	/** Texto corto en la tarjeta de la portada */
	description: string;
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
	 * Álbum al que entra el PIN invitado (2408). El resto queda bloqueado en .htaccess.
	 */
	guestAlbumSlug: 'oficial',
	/**
	 * Álbumes. Añadir uno nuevo = nuevo elemento aquí + carpeta con el mismo slug.
	 * La portada muestra una tarjeta por cada álbum.
	 */
	albums: [
		{
			slug: 'oficial',
			title: 'Fotografías Wedding Photographer',
			description: 'Selección oficial del fotógrafo de la boda.',
			credit: 'Fotografía por Ulises Arriaga',
		},
		{
			slug: 'amigos',
			title: 'Fotos by amigos',
			description: 'Los momentos que capturaron quienes nos acompañaron.',
			credit: 'Fotos de amigos y familia',
		},
		{
			slug: 'pedida',
			title: 'La pedida',
			description: 'El día de la pedida de mano.',
			credit: '',
		},
		{
			slug: 'lavidaenrosa',
			title: 'Lavidaenrosa ❤️',
			description: 'Fotos de novios antes de la boda.',
			credit: 'Lavidaenrosa',
		},
	] satisfies Album[],
};

export function getAlbum(slug: string): Album | undefined {
	return site.albums.find((a) => a.slug === slug);
}
