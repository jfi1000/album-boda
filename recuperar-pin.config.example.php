<?php
/**
 * Copia este archivo a:
 *   /home/boda.xalapasoft.app/recuperar-pin.config.php
 * (fuera de public_html) y rellena smtp_pass.
 * NO lo subas a GitHub.
 */
return [
	'pin' => '0810',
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
