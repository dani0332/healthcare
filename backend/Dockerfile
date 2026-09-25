# --- Stage 1: Dependencies ---
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package*.json ./
RUN npm ci

# --- Stage 2: Build ---
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build
# Prune dev-dependencies to keep the final production runtime lightweight
RUN npm prune --production

# --- Stage 3: Production Runtime ---
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
# Needed so `npm run db:migrate` can be run inside the container (e.g. as a
# one-off ECS task) rather than only from a developer machine
COPY --from=builder /app/scripts ./scripts

USER nestjs

# The ECS task definition's PORT env var and portMappings override these. Keep all three
# in agreement -- `main` currently ships 4000 here while `develop` ships 3000.
EXPOSE 3000
ENV PORT=3000

CMD ["node", "dist/src/main.js"]