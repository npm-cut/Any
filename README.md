# Tu App

App de escritorio de comunicación: salas con chat, notas de voz, llamadas de voz y video, perfiles y publicaciones.

## Requisitos
Git, Node.js (LTS), pnpm (`npm install -g pnpm`), Docker Desktop y Visual Studio Code.

## Arrancar
```bash
pnpm install
cp .env.example .env        # en PowerShell: copy .env.example .env
docker compose -f infra/docker-compose.yml up -d
pnpm --filter server db:migrate
pnpm dev
```
Se abre la ventana de la app y `http://localhost:3000/health` responde `ok`.

## Estructura
- `apps/desktop`: cliente (Electron + React + Tailwind)
- `apps/server`: API y tiempo real (Fastify + Prisma)
- `packages/shared`: tipos y validaciones compartidas
- `infra`: Docker Compose (Postgres, Redis, MinIO, LiveKit)
- `docs`: contrato de API y decisiones

## Reglas del equipo
- `main` no se toca directo: una rama por tarea y pull request revisado por la otra persona.
- El archivo `.env` nunca se sube; solo `.env.example`.
- Antes de una función nueva, definan endpoint y tipos en `packages/shared`.
