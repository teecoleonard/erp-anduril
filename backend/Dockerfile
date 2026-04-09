# ─── Stage 1: Builder ────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copiar manifests primeiro (cache de layers)
COPY package.json package-lock.json* ./

# Instalar TODAS as dependências (incluindo dev para o NestJS CLI compilar)
RUN npm install

# Copiar source e compilar com NestJS CLI
COPY tsconfig.json tsconfig.build.json* nest-cli.json* ./
COPY src ./src

RUN npx nest build

# ─── Stage 2: Production ─────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

# Instalar apenas dependências de produção
COPY package.json package-lock.json* ./
RUN npm install --omit=dev && npm cache clean --force

# Copiar código compilado do builder
COPY --from=builder /app/dist ./dist

# Criar diretório para o banco de dados e CNAB
RUN mkdir -p /app/data /app/cnab/remessas /app/cnab/retornos

# Usuário não-root para segurança
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001
RUN chown -R nestjs:nodejs /app
USER nestjs

# Expor porta
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

# Iniciar em modo produção
CMD ["node", "dist/main"]
