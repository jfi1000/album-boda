# Álbum de bodas (Astro + PhotoSwipe)

Sitio **100 % estático**: se compila en tu PC y el VPS solo sirve la carpeta `dist/` con Nginx (sin Node en producción).

- Novios, fecha y álbumes: `src/config.ts`
- Primera versión: un solo álbum (`oficial`) en la home (encabezado + cuadrícula)
- Acceso por **PIN** (`public/acceso.html` + cookie verificada en Nginx). Sin `auth_basic`.
- Visor: PhotoSwipe v5 (swipe, zoom, teclado, contador, descarga del original)
- Imágenes: dos variantes WebP (miniatura ~800 px / visor ≤ 3200 px); originales intactos en `/originales/`

## Requisitos

- Node.js **≥ 22.23.4** (recomendado: LTS actual)
- npm

## Cómo agregar fotos del álbum

1. Coloca los archivos originales en:

   ```text
   fotos-originales/<slug>/
   ```

   Álbum inicial: `oficial` → `fotos-originales/oficial/`.

2. Prepara copias (concurrencia limitada, omite lo que ya exista):

   ```bash
   npm run prepare-photos
   ```

   El script:

   - copia cada original **tal cual** a `public/originales/<slug>/` (descarga desde el visor);
   - genera copias de trabajo en `src/assets/fotos/<slug>/` (corrige EXIF; solo reduce si el lado largo supera 4000 px, calidad ≥ 95).

3. Compila:

   ```bash
   npm run build
   ```

### Añadir otro álbum más adelante

1. Crea `fotos-originales/<nuevo-slug>/` con las fotos.
2. Añade un elemento en `site.albums` dentro de `src/config.ts` (`slug`, `title`, `credit`).
3. `npm run prepare-photos` y `npm run build`.

Con más de un álbum, la home pasa a ser un índice y cada álbum vive en `/<slug>/`.

## Acceso con PIN (producción)

El VPS **no** usa `auth_basic`. La puerta de entrada es `/acceso.html`:

1. El visitante introduce el PIN.
2. El navegador calcula un hash (PBKDF2-SHA256, 100 000 iteraciones, salt fijo) y guarda la cookie `album`.
3. Nginx solo deja pasar el resto del sitio si la cookie coincide con el hash configurado.

### Generar el hash / cambiar el PIN

En tu PC:

```bash
node scripts/make-pin-hash.mjs TU_PIN
# o: npm run make-pin-hash -- TU_PIN
```

El script imprime el hash. Actualiza:

- `public/.htaccess` (CyberPanel / OpenLiteSpeed), y/o
- `deploy/nginx-album.conf` si usas Nginx,

luego redespliega. **Cambiar el hash invalida las cookies anteriores**.

El **salt** y las **iteraciones** de `public/acceso.html` deben ser **idénticos** a los de `scripts/make-pin-hash.mjs`.

### Recuperar PIN por correo (CyberPanel / PHP)

No hace falta EmailJS ni Node. Un PHP pequeño (`public/recuperar-pin.php`) envía el correo con la cuenta **pin@boda.xalapasoft.app** de CyberPanel.

1. Copia `recuperar-pin.config.example.php` a  
   `/home/boda.xalapasoft.app/recuperar-pin.config.php` (fuera de `public_html`).
2. Pon ahí el PIN, el SMTP y la contraseña del buzón (ese archivo **no** va a GitHub).
3. Sube `recuperar-pin.php` y `.htaccess` con el resto de `dist/`.

En la pantalla de acceso: **No recuerdo el PIN** → eliges Paola o JF → escribes ese correo → envío (límite ~10 min por IP/correo en el servidor).

### Fotos de la pantalla de acceso

Son públicas a propósito (fondo del login). El resto del álbum sigue protegido por la cookie.

1. Elige 5–8 fotos y ponlas en `fotos-acceso/`.
2. Genera las versiones para la web:

   ```bash
   npm run prepare-acceso
   ```

   Eso crea `public/acceso/1.webp`, `2.webp`, … y `public/acceso/lista.json` (WebP ~1200 px, calidad 80, sin EXIF).

3. Compila / sube `dist/` (incluye `acceso.html` y `acceso/`).

Para cambiar la selección: sustituye las fotos en `fotos-acceso/`, vuelve a correr `npm run prepare-acceso` y redespliega.

`fotos-acceso/` y `public/acceso/` están en `.gitignore` (no van a GitHub).

## Desarrollo local

```bash
npm run dev
```

Abre [http://localhost:4321/](http://localhost:4321/). **No hay Nginx**, así que no se exige PIN: `acceso.html` redirige a `/` en localhost (`SKIP_PIN_ON_LOCALHOST`).

- Para ver el formulario del PIN en local: [http://localhost:4321/acceso.html?pin=1](http://localhost:4321/acceso.html?pin=1)  
  (el `fetch` a `/acceso-ok` fallará sin Nginx; eso es esperado).

## Compilación

```bash
npm run build
```

Salida: `dist/`.

Si la compilación se queda sin memoria (muchas fotos):

```bash
# PowerShell
$env:NODE_OPTIONS="--max-old-space-size=4096"
npm run build
```

```bash
# bash
NODE_OPTIONS=--max-old-space-size=4096 npm run build
```

### Caché de imágenes entre compilaciones

Astro guarda las variantes procesadas en `.astro-cache/` (configurado en `astro.config.mjs`). **No borres esa carpeta** al agregar fotos nuevas: solo se generan las imágenes nuevas o cambiadas.

Está en `.gitignore`; en tu PC debe persistir entre builds.

## Despliegue al VPS (solo estáticos)

Producción actual: **CyberPanel + OpenLiteSpeed** en `boda.xalapasoft.app`  
(Document root: `/home/boda.xalapasoft.app/public_html`). El PIN se aplica con `public/.htaccess` (no hace falta Nginx en este servidor).

1. Genera el hash del PIN y actualiza **tanto** `public/.htaccess` como (si usas Nginx en otro hosting) `deploy/nginx-album.conf`.
2. `npm run build` (incluye `acceso.html`, `acceso/`, `.htaccess`, `acceso-ok`).
3. Sube `dist/` al `public_html` del sitio (ejemplo con SSH):

```bash
# Windows (tar + scp) o desde Git Bash / WSL con rsync:
rsync -avz --delete -e "ssh -p 22022" dist/ root@108.174.153.45:/home/boda.xalapasoft.app/public_html/
```

`deploy/nginx-album.conf` queda como referencia si en el futuro sirves el álbum con Nginx puro.

## Espacio en disco

Aproximación: **tamaño de los originales + 20–30 %** (miniaturas + versiones del visor en WebP). Los originales se sirven desde `public/originales` y se copian a `dist/originales`.

Comprobar espacio libre en el VPS:

```bash
df -h /var/www
du -sh /var/www/album
```

En tu PC, antes de subir:

```bash
# PowerShell
Get-ChildItem -Recurse dist | Measure-Object -Property Length -Sum
```

## Privacidad

- `<meta name="robots" content="noindex, nofollow">` en todas las páginas
- `public/robots.txt` bloquea todo
- En Nginx: acceso por cookie PIN (no `auth_basic`); cabecera `X-Robots-Tag: noindex, nofollow`
