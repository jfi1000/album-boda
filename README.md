# Álbum de bodas (Astro + PhotoSwipe)

Sitio **100 % estático**: se compila en tu PC y el VPS solo sirve la carpeta `dist/` con Nginx (sin Node en producción).

- Novios, fecha y álbumes: `src/config.ts`
- Primera versión: un solo álbum (`oficial`) en la home (encabezado + cuadrícula)
- Visor: PhotoSwipe v5 (swipe, zoom, teclado, contador, descarga del original)
- Imágenes: dos variantes WebP (miniatura ~800 px / visor ≤ 3200 px); originales intactos en `/originales/`

## Requisitos

- Node.js **≥ 22.23.4** (recomendado: LTS actual)
- npm

## Cómo agregar fotos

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

Fotos de ejemplo (diseño / `npm run dev`):

```bash
npm run placeholders
npm run prepare-photos
```

## Desarrollo local

```bash
npm run dev
```

Abre [http://localhost:4321/](http://localhost:4321/) (puerto por defecto de Astro).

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

Sube `dist/` a `/var/www/album/` (ajusta usuario y host):

```bash
rsync -avz --delete dist/ usuario@tu-vps:/var/www/album/
```

Configuración Nginx de ejemplo: `deploy/nginx-album.conf` (HTTPS con Certbot, `auth_basic`, gzip de HTML/CSS/JS, caché immutable de `/_astro/`, `access_log` desactivado en estáticos).

Crear contraseña:

```bash
sudo apt install apache2-utils
sudo htpasswd -c /etc/nginx/.htpasswd-album invitados
```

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
- En Nginx: autenticación básica (`auth_basic`)
