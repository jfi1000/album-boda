<?php
/**
 * Copia este archivo a:
 *   /home/boda.xalapasoft.app/recuperar-pin.config.php
 * (fuera de public_html) y rellena pin + smtp_pass.
 * NO lo subas a GitHub.
 *
 * `pin` = PIN de dueños (el que se envía por correo).
 * El PIN invitado NO va aquí.
 */
return [
	'pin' => 'CAMBIAR_PIN_DUENO',
	'from_email' => 'pin@boda.xalapasoft.app',
	'from_name' => 'Álbum José Luis & Paola',
	'allowed_emails' => [
		'suarezbn.paola@gmail.com',
		'jf.izaguirre@gmail.com',
	],
	'smtp_host' => 'localhost',
	'smtp_port' => 587,
	'smtp_secure' => 'tls', // tls | ssl | none
	'smtp_user' => 'pin@boda.xalapasoft.app',
	'smtp_pass' => 'TU_PASSWORD_AQUI',
	'cooldown_seconds' => 600,
];
