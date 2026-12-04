# Cómo trabajamos

El repositorio es privado y GitHub no puede bloquear `main` en cuentas gratuitas, así que estas reglas dependen de nosotros:

1. **No se sube directo a `main`.** Cada tarea va en su rama: `git switch -c feature/nombre-corto`.
2. **Pull request para todo.** La otra persona lo revisa y lo aprueba antes de unirlo.
3. **El CI debe estar en verde** (pestaña Actions) antes de unir. Si falla, se arregla en la misma rama.
4. **Antes de subir:** `pnpm typecheck`.
5. **Nunca se sube `.env`** (está en `.gitignore`); solo `.env.example`.
6. **Antes de una función nueva**, se define el endpoint en `docs/api.md` y los tipos en `packages/shared`.
7. **Si cambias `prisma/schema.prisma`:** `pnpm --filter server db:migrate` y sube también la carpeta `migrations`. Quien reciba el cambio ejecuta el mismo comando.
8. **Si cambias dependencias:** sube también `pnpm-lock.yaml`.

## Flujo del día a día

```
git switch main
git pull
git switch -c feature/lo-que-voy-a-hacer
# ... trabajar ...
git add .
git commit -m "Descripción corta de lo que cambió"
git push -u origin feature/lo-que-voy-a-hacer
```

Luego abrir el pull request en GitHub desde el aviso que aparece en el repositorio.

## Reparto sugerido

- Una persona por área (por ejemplo servidor vs. pantallas) para evitar editar los mismos archivos a la vez.
- Para programar juntos en vivo, usar Live Share de VS Code.
