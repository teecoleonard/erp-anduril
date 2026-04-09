# ─── Stage 1: Builder (compila o React) ─────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY index.html vite.config.ts tsconfig.json tsconfig.node.json ./
COPY src ./src
COPY public* ./public/

# Em produção, o Vite precisa saber que será servido na raiz "/"
# Sobrescrevemos o base para "/" (o default do electron era "./")
RUN VITE_API_URL=/api npx vite build --base /

# ─── Stage 2: Nginx (serve os assets + proxy para o backend) ────────────────
FROM nginx:1.25-alpine AS production

# Remover config padrão
RUN rm /etc/nginx/conf.d/default.conf

# Config customizada
COPY nginx.conf /etc/nginx/conf.d/app.conf

# Assets compilados
COPY --from=builder /app/dist /usr/share/nginx/html

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://localhost:80/ || exit 1

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
