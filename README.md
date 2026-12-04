# Tu App

App de escritorio de comunicación: salas con chat, notas de voz, llamadas de voz y video, perfiles y publicaciones.

## Estado

- Etapa 0 (base del proyecto): lista.
- Etapa 1 (cuentas, salas y chat en tiempo real): lista.
- Etapa 2 (perfiles y publicaciones): lista.
- Pulido de la etapa 1 y 2 (pantalla de inicio, barra única, validaciones): listo.
- Etapa 4 (fotos de perfil y portada, notas de voz): lista.
- Etapa 3 (llamadas de voz y video): lista. Necesita una cuenta gratuita de LiveKit Cloud.

## Qué instalar (Windows)

1. **Git** y **Visual Studio Code** (con las extensiones recomendadas del proyecto).
2. **Node.js LTS** (22 o superior en LTS; evita las versiones "Current", pueden fallar con Electron).
3. **pnpm**: `npm install -g pnpm`
4. **PostgreSQL 16 o superior**. Anota la contraseña del usuario `postgres`.

Las fotos y notas de voz se guardan en la carpeta `apps/server/uploads` (no se sube a Git; cambia el lugar con `UPLOAD_DIR` en `.env`). No hace falta instalar nada más.

Docker es opcional: `infra/docker-compose.yml` levanta PostgreSQL, Redis, MinIO y LiveKit, pero por ahora solo hace falta PostgreSQL.

## Primera vez

1. Crear la base de datos. En una terminal (ajusta la ruta a tu versión de PostgreSQL):
   ```
   "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres
   CREATE USER tuapp WITH PASSWORD 'tuapp' CREATEDB;
   CREATE DATABASE tuapp OWNER tuapp;
   \q
   ```
2. En la carpeta del proyecto:
   ```
   pnpm install
   pnpm approve-builds
   copy .env.example .env
   pnpm --filter server db:migrate
   ```
   `pnpm approve-builds`: marca todos los paquetes de la lista (Electron, Prisma, esbuild).

## Llamadas (LiveKit Cloud)

1. Crea una cuenta gratuita en https://cloud.livekit.io y un proyecto.
2. En el proyecto: **Settings → Keys** (crea una clave si no hay). Copia la URL (`wss://...livekit.cloud`), la API Key y el API Secret.
3. Pégalos en tu archivo `.env` (no en `.env.example`) en `LIVEKIT_URL`, `LIVEKIT_API_KEY` y `LIVEKIT_API_SECRET`. Nunca subas esas claves a Git.
4. Reinicia `pnpm dev`. En una sala, pulsa **Llamar**; los demás miembros conectados reciben un aviso para unirse.

## Arrancar

```
pnpm dev
```

Se abre la ventana de la app y `http://localhost:3000/health` responde `ok`.
Prueba rápida del servidor (con `pnpm dev` corriendo): `pnpm --filter server smoke`.
Comprobar tipos: `pnpm typecheck`. Dar formato al código: `pnpm format`.

## Servidor publicado (gratis)

El servidor corre en Render (plan gratuito) y la base de datos en Neon (plan gratuito). Las fotos y notas de voz se guardan en esa misma base. Limitaciones del plan gratuito:

- Render duerme el servidor tras 15 minutos sin uso; la primera petición después tarda cerca de un minuto en despertarlo.
- Neon apaga la base tras 5 minutos sin uso y la despierta sola.

### Usar el servidor publicado

En `apps/desktop` crea un archivo `.env.local` con una sola línea (sin comillas, con la URL que te dé Render):

```
VITE_API_URL=https://tuapp-server.onrender.com
```

Luego, para abrir solo la app (sin servidor local): `pnpm --filter desktop dev`.
Para volver al servidor de tu PC, borra ese archivo y usa `pnpm dev`.

## Instalar la app (Windows)

Descarga el último `Tu-App-Setup-….exe` desde la sección **Releases** del repositorio (a la derecha en la página principal de GitHub) y ábrelo. No necesitas instalar nada más: el instalador trae todo y se conecta al servidor publicado.

- La primera vez, Windows puede mostrar "Windows protegió su PC" porque la app no está firmada. Pulsa **Más información → Ejecutar de todas formas**.
- La app se actualiza sola: al abrirla busca versiones nuevas, las baja en segundo plano y te pregunta si quieres reiniciar para instalarlas.

## Publicar una versión nueva (para quien programa)

Cada `git push` a `main` que cambie `apps/desktop`, `packages/shared` o `pnpm-lock.yaml` activa la acción **Publicar app** (`.github/workflows/release.yml`), que construye el instalador y lo publica como Release con versión `0.1.<número de ejecución>`. Unos minutos después, las apps instaladas se actualizan solas. Los cambios del servidor (`apps/server`) se despliegan aparte en Render, también al hacer push.

## Problemas conocidos

- **"Electron failed to install correctly"**: la descarga de Electron quedó incompleta. Borra `node_modules\.pnpm\electron@*\node_modules\electron\dist`, descomprime a mano el zip que está en `%LOCALAPPDATA%\electron\Cache` dentro de `dist`, y crea `path.txt` con el texto `electron.exe`.
- **`prisma migrate dev` dice "permission denied to create database"**: al usuario `tuapp` le falta `CREATEDB` (`ALTER USER tuapp CREATEDB;`).

## Estructura

- `apps/desktop`: cliente (Electron + React + Tailwind)
- `apps/server`: API y tiempo real (Fastify + Prisma)
- `packages/shared`: tipos y validaciones compartidas
- `infra`: Docker Compose (opcional)
- `docs`: contrato de API y decisiones

Reglas de trabajo en equipo: ver `CONTRIBUTING.md`.
