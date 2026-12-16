/**
 * @deprecated Usa `npm run make-access-config` con access.local.json.
 * Este script solo calcula un hash en memoria para depuración local;
 * no escribe archivos y no imprime el hash completo a propósito.
 *
 * Uso: node scripts/make-pin-hash.mjs <PIN>
 */
import { webcrypto } from 'node:crypto';

const PIN_SALT = 'album-boda-jf-paola-2021-acceso-v1';
const PIN_ITERATIONS = 100000;

const pin = process.argv[2];
if (!pin) {
	console.error('Uso: node scripts/make-pin-hash.mjs <PIN>');
	console.error('Preferible: access.local.json (PINs ≥ 8 caracteres) + npm run make-access-config');
	process.exit(1);
}

if (pin.length < 4) {
	console.error('El PIN debe tener al menos 4 caracteres.');
	process.exit(1);
}

async function hashPin(value) {
	const enc = new TextEncoder();
	const keyMaterial = await webcrypto.subtle.importKey('raw', enc.encode(value), 'PBKDF2', false, [
		'deriveBits',
	]);
	const bits = await webcrypto.subtle.deriveBits(
		{
			name: 'PBKDF2',
			salt: enc.encode(PIN_SALT),
			iterations: PIN_ITERATIONS,
			hash: 'SHA-256',
		},
		keyMaterial,
		256,
	);
	return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const hash = await hashPin(pin);
console.log(`OK (${hash.length} hex chars). No se muestra el valor.`);
console.log('Para generar dist/.htaccess: npm run make-access-config');
