/**
 * Genera el hash PBKDF2 del PIN (mismo algoritmo que public/acceso.html)
 * y un fragmento de Nginx listo para pegar.
 *
 * Uso: node scripts/make-pin-hash.mjs 123456
 *
 * IMPORTANTE: PIN_SALT y PIN_ITERATIONS deben coincidir con acceso.html.
 */
import { webcrypto } from 'node:crypto';

/** Debe coincidir con public/acceso.html */
const PIN_SALT = 'album-boda-jf-paola-2021-acceso-v1';
const PIN_ITERATIONS = 100000;

const pin = process.argv[2];

if (!pin) {
	console.error('Uso: node scripts/make-pin-hash.mjs <PIN>');
	process.exit(1);
}

function toHex(buffer) {
	return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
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
	return toHex(bits);
}

const hash = await hashPin(pin);

console.log('Hash (cookie album):');
console.log(hash);
console.log('');
console.log('Fragmento Nginx (sustituye HASH_AQUI):');
console.log(`map $cookie_album $album_ok {
    "${hash}" 1;
    default 0;
}`);
console.log('');
console.log(`Salt: ${PIN_SALT}`);
console.log(`Iteraciones: ${PIN_ITERATIONS}`);
console.log('Nota: cambiar el hash invalida las cookies anteriores (habrá que volver a introducir el PIN).');
