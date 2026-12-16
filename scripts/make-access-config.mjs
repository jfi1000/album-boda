/**
 * Lee PINs desde access.local.json (gitignored), calcula hashes PBKDF2
 * (mismo algoritmo que public/acceso.html) y genera:
 *   - dist/.htaccess  (desde deploy/htaccess.template)
 *
 * Mecanismo principal: OpenLiteSpeed + .htaccess (CyberPanel).
 *
 * Uso: npm run make-access-config
 * También se ejecuta al final de `npm run build`.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

/** Debe coincidir con public/acceso.html */
const PIN_SALT = 'album-boda-jf-paola-2021-acceso-v1';
const PIN_ITERATIONS = 100000;
/** Mínimo práctico; .htaccess no limita intentos (preferible ≥ 8). */
const MIN_PIN_LENGTH = 4;

const MARKER_OWNER = 'HASH_DUENO_AQUI';
const MARKER_GUEST = 'HASH_INVITADO_AQUI';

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

async function readLocalPins() {
	const localPath = path.join(ROOT, 'access.local.json');
	try {
		const raw = await fs.readFile(localPath, 'utf8');
		return JSON.parse(raw);
	} catch {
		console.error(
			'Falta access.local.json. Copia access.local.example.json → access.local.json y pon los PINs reales.',
		);
		process.exit(1);
	}
}

function applyMarkers(template, ownerHash, guestHash) {
	if (!template.includes(MARKER_OWNER) || !template.includes(MARKER_GUEST)) {
		throw new Error('La plantilla no contiene HASH_DUENO_AQUI y/o HASH_INVITADO_AQUI');
	}
	return template.split(MARKER_OWNER).join(ownerHash).split(MARKER_GUEST).join(guestHash);
}

function assertPin(label, pin) {
	if (!pin) {
		console.error(`${label} vacío en access.local.json.`);
		process.exit(1);
	}
	if (pin.startsWith('CAMBIAR') || pin === 'TU_PIN') {
		console.error(`Reemplaza ${label} en access.local.json por un PIN real.`);
		process.exit(1);
	}
	if (pin.length < MIN_PIN_LENGTH) {
		console.error(
			`${label} tiene ${pin.length} caracteres; el mínimo es ${MIN_PIN_LENGTH}. ` +
				'OpenLiteSpeed/.htaccess no limita intentos: usa un PIN más largo.',
		);
		process.exit(1);
	}
}

async function main() {
	const cfg = await readLocalPins();
	const ownerPin = String(cfg.ownerPin ?? '').trim();
	const guestPin = String(cfg.guestPin ?? '').trim();

	assertPin('ownerPin', ownerPin);
	assertPin('guestPin', guestPin);

	const [ownerHash, guestHash] = await Promise.all([hashPin(ownerPin), hashPin(guestPin)]);

	const htaccessTpl = await fs.readFile(path.join(ROOT, 'deploy', 'htaccess.template'), 'utf8');
	const htaccess = applyMarkers(htaccessTpl, ownerHash, guestHash);

	const distDir = path.join(ROOT, 'dist');
	await fs.mkdir(distDir, { recursive: true });
	await fs.writeFile(path.join(distDir, '.htaccess'), htaccess, 'utf8');

	console.log('OK: dist/.htaccess (OpenLiteSpeed / CyberPanel)');
	console.log('(Los hashes no se imprimen; no van a Git.)');
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
