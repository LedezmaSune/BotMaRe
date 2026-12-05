# ═══════════════════════════════════════════════════════════════════
#  STAGE 1: Compilación de Assets y Dashboard (Builder)
# ═══════════════════════════════════════════════════════════════════
FROM node:25-slim AS builder

WORKDIR /app
ENV CI=true

# Herramientas base para dependencias nativas (better-sqlite3) y gitHosted (libsignal)
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@12

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile --network-concurrency=16

COPY . .

# Compilar exportación estática de Next.js (genera carpeta /app/out)
RUN pnpm run build

# ═══════════════════════════════════════════════════════════════════
#  STAGE 2: Dependencias de Producción (Prod-Deps)
# ═══════════════════════════════════════════════════════════════════
FROM node:25-slim AS prod-deps

WORKDIR /app
ENV CI=true

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@12

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --prod --frozen-lockfile --network-concurrency=16

# ═══════════════════════════════════════════════════════════════════
#  STAGE 3: Imagen Final Segura y No Privilegiada (Runner)
# ═══════════════════════════════════════════════════════════════════
FROM node:25-slim AS runner

WORKDIR /app

# Solo curl para comprobación de salud del contenedor; sin compiladores ni toolchain
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@12

ENV NODE_ENV=production

# Copiar dependencias de producción limpias
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/package.json ./

# Copiar aplicación, estáticos y scripts
COPY --from=builder /app/out ./out
COPY --from=builder /app/src ./src
COPY --from=builder /app/bin ./bin

# Crear directorios de persistencia con permisos para usuario node
RUN mkdir -p data backups && chown -R node:node /app

# Ejecución bajo usuario no-root
USER node

EXPOSE 8000

# Verificación de salud contra endpoint público /healthz
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fs http://localhost:8000/healthz || exit 1

CMD ["pnpm", "run", "start"]
