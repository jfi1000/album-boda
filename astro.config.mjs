// @ts-check
import { defineConfig } from 'astro/config';

// Compilación 100 % estática en local. El VPS solo sirve dist/ con Nginx.
export default defineConfig({
	output: 'static',
	trailingSlash: 'always',
	cacheDir: './.astro-cache',
	build: {
		// Menos páginas en paralelo = menor pico de RAM al compilar.
		concurrency: 1,
	},
	image: {
		service: {
			entrypoint: 'astro/assets/services/sharp',
			config: {
				limitInputPixels: false,
			},
		},
	},
});
