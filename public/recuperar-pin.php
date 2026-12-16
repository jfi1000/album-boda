<?php
/**
 * Recuperación de PIN por correo (CyberPanel / PHP).
 * Público (sin cookie). Credenciales en recuperar-pin.config.php (fuera de Git).
 *
 * - La respuesta JSON nunca incluye el PIN ni hashes.
 * - Los destinatarios salen solo de allowed_emails del config del servidor.
 * - El cliente solo demuestra conocer un correo autorizado; el envío va a
 *   todos los correos de allowed_emails.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	http_response_code(405);
	echo json_encode(['ok' => false, 'error' => 'Método no permitido']);
	exit;
}

$config = null;
$configCandidates = [
	dirname(__DIR__, 2) . '/recuperar-pin.config.php',
	dirname(__DIR__) . '/recuperar-pin.config.php',
	__DIR__ . '/recuperar-pin.config.php',
];
foreach ($configCandidates as $path) {
	if (is_readable($path)) {
		$config = require $path;
		break;
	}
}

if (!is_array($config)) {
	http_response_code(503);
	echo json_encode(['ok' => false, 'error' => 'Servicio de correo no configurado']);
	exit;
}

$allowed = array_values(
	array_unique(
		array_map('strtolower', array_map('trim', $config['allowed_emails'] ?? [])),
	),
);
$pin = (string) ($config['pin'] ?? '');
$from = (string) ($config['from_email'] ?? '');
$fromName = (string) ($config['from_name'] ?? 'Álbum de bodas');
$cooldown = (int) ($config['cooldown_seconds'] ?? 600);

$raw = file_get_contents('php://input') ?: '';
$data = json_decode($raw, true);
if (!is_array($data)) {
	$data = $_POST;
}

// El cliente solo aporta una prueba de conocimiento (correo de dueño).
$proof = strtolower(trim((string) ($data['confirm'] ?? $data['email'] ?? '')));

if ($proof === '' || !in_array($proof, $allowed, true)) {
	http_response_code(400);
	echo json_encode(['ok' => false, 'error' => 'No se pudo completar la solicitud.']);
	exit;
}

if ($pin === '' || $from === '' || $allowed === []) {
	http_response_code(503);
	echo json_encode(['ok' => false, 'error' => 'Configuración incompleta']);
	exit;
}

$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rateFile = sys_get_temp_dir() . '/album-pin-recover-rate.json';
$now = time();
$rates = [];
if (is_readable($rateFile)) {
	$decoded = json_decode((string) file_get_contents($rateFile), true);
	if (is_array($decoded)) {
		$rates = $decoded;
	}
}

$ipKey = 'ip:' . hash('sha256', $ip);
$proofKey = 'mail:' . hash('sha256', $proof);
foreach ([$ipKey, $proofKey] as $key) {
	$last = (int) ($rates[$key] ?? 0);
	if ($last > 0 && ($now - $last) < $cooldown) {
		$mins = (int) ceil(($cooldown - ($now - $last)) / 60);
		http_response_code(429);
		echo json_encode(['ok' => false, 'error' => "Espera {$mins} min antes de solicitar otro envío."]);
		exit;
	}
}

$subject = 'PIN del álbum José Luis & Paola Suarez';
$body = "Hola,\n\nEl PIN de acceso al álbum (cuenta dueños) es el que tienes registrado.\n\n"
	. "PIN: {$pin}\n\n"
	. "Si no pediste este correo, puedes ignorarlo.\n";

try {
	// Destinatarios: únicamente la lista del servidor, no la elegida por el cliente.
	foreach ($allowed as $to) {
		sendPinMail($config, $to, $subject, $body, $from, $fromName);
	}
} catch (Throwable $e) {
	http_response_code(500);
	echo json_encode(['ok' => false, 'error' => 'No se pudo enviar. Inténtalo más tarde.']);
	exit;
}

$rates[$ipKey] = $now;
$rates[$proofKey] = $now;
foreach ($rates as $k => $ts) {
	if (($now - (int) $ts) > 86400) {
		unset($rates[$k]);
	}
}
@file_put_contents($rateFile, json_encode($rates), LOCK_EX);

echo json_encode(['ok' => true]);

function sendPinMail(array $config, string $to, string $subject, string $body, string $from, string $fromName): void
{
	$encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
	$headers = [
		'From: ' . sprintf('"%s" <%s>', addcslashes($fromName, '"'), $from),
		'Reply-To: ' . $from,
		'MIME-Version: 1.0',
		'Content-Type: text/plain; charset=UTF-8',
		'Content-Transfer-Encoding: 8bit',
		'X-Mailer: album-boda',
	];
	$ok = @mail($to, $encodedSubject, $body, implode("\r\n", $headers), '-f' . $from);
	if (!$ok) {
		throw new RuntimeException('mail failed');
	}
}
