# Álbum de bodas (Astro + PhotoSwipe)

Sitio **100 % estático**: se compila en tu PC y el VPS (CyberPanel + **OpenLiteSpeed**) solo sirve `dist/`. Sin Node en producción.

- Novios, fecha y álbumes: `src/config.ts`
- Acceso por **PIN** + cookie `album` comprobada en **`.htaccess`** (LiteSpeed entiende reglas tipo Apache)
- PIN **dueños** (sitio completo) y PIN **invitado** (solo `guestAlbumSlug`, p. ej. `oficial`)
- SSL: lo gestiona **cPanel / AutoSSL**
- Visor: PhotoSwipe v5; videos largos en pestaña aparte cuando existan

## Requisitos

- Node.js **≥ 22.23.4**
- npm
- `access.local.json` (no va a Git) con los PINs

## Configurar PINs

Los hashes **no** van en el repo ni en el JavaScript del navegador. El cliente calcula el hash de lo escrito, guarda la cookie y pregunta al servidor (`/acceso-ok`, `/acceso-rol`). El **rol** lo decide LiteSpeed según la cookie.

En `.htaccess` no hay límite de intentos: conviene un PIN largo; el mínimo técnico es 4 caracteres.

1. Copia el ejemplo y pon PINs reales:

   ```bash
   cp access.local.example.json access.local.json
   ```

2. Genera `dist/.htaccess` desde la plantilla versionada `deploy/htaccess.template`:

   ```bash
   npm run make-access-config
   ```

3. Compila (al final del build se regenera el `.htaccess`):

   ```bash
   npm run build
   ```

4. Sube `dist/` al `public_html` del sitio.

### Cambiar un PIN

1. Edita `access.local.json`.
2. `npm run build`
3. Sube `dist/` (como mínimo el `.htaccess` nuevo).
4. Si usas recuperación por correo, actualiza `pin` en `recuperar-pin.config.php` del VPS (solo el PIN de **dueños**).

Cambiar el hash **invalida** las cookies anteriores.

Salt e iteraciones: mismos en `public/acceso.html` y `scripts/make-access-config.mjs`.

## Cómo funciona el acceso en el VPS

- Plantilla: `deploy/htaccess.template` → generado: `dist/.htaccess`
- Cookie `album` = hash PBKDF2 del PIN
- Protegido (exige cookie): HTML de álbumes, `/_astro/`, `/originales/`, `/videos/`, etc.
- Público: `/acceso.html`, `/acceso/` (fondos del login), `/robots.txt`, favicons, `recuperar-pin.php`
- `/acceso-ok` **no es un archivo**: el `.htaccess` responde 200 solo con cookie válida y 401 en cualquier otro caso
- LiteSpeed Cache: el `.htaccess` marca el álbum con `Cache-Control: no-cache` / `private, no-store` para no guardar páginas protegidas

## Cómo agregar fotos

1. Originales en `fotos-originales/<slug>/`
2. `npm run prepare-photos` (videos **largos** → `public/videos/`; omite Live Photos cortos)
3. `npm run build`

### Otro álbum

1. `fotos-originales/<slug>/`
2. Entrada en `site.albums` (`src/config.ts`)
3. `prepare-photos` + `build`

## Recuperar PIN (dueños)

1. Copia `recuperar-pin.config.example.php` → `/home/boda.xalapasoft.app/recuperar-pin.config.php` (fuera de `public_html`).
2. Pon el PIN de dueños y SMTP. **No** pongas el PIN invitado.
3. La API no devuelve el PIN en JSON. El cliente demuestra conocer un correo de `allowed_emails`; el servidor envía a **esa lista** del config.
4. Límite de frecuencia por IP/correo en el PHP (~10 min).

## Fotos de la pantalla de acceso

Públicas a propósito (fondo del login).

```bash
npm run prepare-acceso
npm run build
```

## Desarrollo local

```bash
npm run dev
```

En localhost no se exige PIN. Formulario: `/acceso.html?pin=1` (sin LiteSpeed, `/acceso-ok` fallará).

## Compilación y despliegue

```bash
npm run build
```

```bash
# Si falta RAM (PowerShell)
$env:NODE_OPTIONS="--max-old-space-size=4096"
npm run build
```

Subida típica:

```bash
rsync -avz --delete -e "ssh -p 22022" dist/ root@108.174.153.45:/home/boda.xalapasoft.app/public_html/
```

Flujo al cambiar PIN o código: editar `access.local.json` → `npm run build` → subir `dist/` → (opcional) actualizar `recuperar-pin.config.php`.

## Privacidad

- `noindex` / `robots.txt`
- Cookie PIN; hashes solo en `dist/.htaccess` generado en tu PC
- Repo sin `access.local.json`, sin `.htaccess` real, sin hashes
