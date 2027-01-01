FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.ts tsconfig.json tsconfig.node.json ./
COPY public ./public
COPY src ./src
COPY api ./api
COPY server ./server
COPY scripts ./scripts

ARG VITE_AI_SUMMARY_AUTO=false
ENV VITE_AI_SUMMARY_AUTO=${VITE_AI_SUMMARY_AUTO}

RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

COPY package.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["node", "dist-server/index.mjs"]
