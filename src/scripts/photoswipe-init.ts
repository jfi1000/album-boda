import PhotoSwipeLightbox from 'photoswipe/lightbox';

let lightbox: PhotoSwipeLightbox | null = null;

export function initAlbumLightbox(gallerySelector = '#album-gallery') {
	const gallery = document.querySelector(gallerySelector);
	if (!gallery) return;

	if (lightbox) {
		lightbox.destroy();
		lightbox = null;
	}

	lightbox = new PhotoSwipeLightbox({
		gallery: gallerySelector,
		children: 'a',
		// Import dinámico del núcleo (recomendado en PhotoSwipe v5)
		pswpModule: () => import('photoswipe'),
		showHideAnimationType: 'zoom',
		spacing: 0.08,
		paddingFn: (viewportSize) => {
			const isMobile = viewportSize.x < 720;
			return {
				top: isMobile ? 48 : 64,
				bottom: isMobile ? 48 : 64,
				left: 0,
				right: 0,
			};
		},
	});

	lightbox.on('uiRegister', () => {
		lightbox?.pswp?.ui.registerElement({
			name: 'download-original',
			className: 'pswp__button--download-original',
			order: 8,
			isButton: true,
			tagName: 'a',
			title: 'Descargar original',
			ariaLabel: 'Descargar original',
			html: 'Descargar original',
			onInit: (el, pswp) => {
				el.setAttribute('download', '');
				el.setAttribute('target', '_blank');
				el.setAttribute('rel', 'noopener');

				const sync = () => {
					const slideEl = pswp.currSlide?.data?.element as HTMLElement | undefined;
					const src = slideEl?.getAttribute('data-download-src');
					const name = slideEl?.getAttribute('data-download-name') || '';
					if (src) {
						el.setAttribute('href', src);
						el.setAttribute('download', name);
						el.style.display = '';
					} else {
						el.removeAttribute('href');
						el.style.display = 'none';
					}
				};

				pswp.on('change', sync);
				sync();
			},
		});
	});

	lightbox.init();
}
