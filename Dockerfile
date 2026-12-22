# Stage 1: Build & verify frontend + backend
FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm test

# Stage 2: Minimal production runtime (Fastify + Node built-in SQLite + static SPA)
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=80
ENV DB_PATH=/app/data/buyer-account.sqlite

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
COPY --from=builder /app/order.json ./order.json
COPY --from=builder /app/public/materials ./public/materials

RUN mkdir -p /app/data && chown -R node:node /app/data

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/api/v1/health || exit 1

CMD ["node", "dist-server/server/index.js"]
