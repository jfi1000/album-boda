/**
 * Genera el hash PBKDF2 del PIN (mismo algoritmo que public/acceso.html)
 * y fragmentos listos para .htaccess / Nginx.
 *
 * Uso:
 *   node scripts/make-pin-hash.mjs 0810
 *   node scripts/make-pin-hash.mjs 2408 --role=guest
 *
 * IMPORTANTE: PIN_SALT y PIN_ITERATIONS deben coincidir con acceso.html.
 */
import { webcrypto } from 'node:crypto';

/** Debe coincidir con public/acceso.html */
const PIN_SALT = 'album-boda-jf-paola-2021-acceso-v1';
const PIN_ITERATIONS = 100000;

const pin = process.argv[2];
const roleArg = process.argv.find((a) => a.startsWith('--role='));
const role = roleArg ? roleArg.split('=')[1] : 'owner';

if (!pin) {
	console.error('Uso: node scripts/make-pin-hash.mjs <PIN> [--role=owner|guest]');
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

console.log(`Rol: ${role}`);
console.log('Hash (cookie album):');
console.log(hash);
console.log('');
console.log('Actualiza public/acceso.html (OWNER_HASH o GUEST_HASH) y public/.htaccess.');
console.log('');
console.log(`Salt: ${PIN_SALT}`);
console.log(`Iteraciones: ${PIN_ITERATIONS}`);
if (role === 'guest') {
	console.log('Invitado: solo /oficial/ (ver reglas en .htaccess). No va en recuperar-pin.config.php.');
}
console.log('Nota: cambiar el hash invalida las cookies anteriores (habrá que volver a introducir el PIN).');
