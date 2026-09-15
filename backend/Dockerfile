# --- Stage 1: Dependencies ---
FROM --platform=$BUILDPLATFORM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package*.json ./
RUN npm install

# --- Stage 2: Build ---
FROM --platform=$BUILDPLATFORM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build
ENV NEXT_TELEMETRY_DISABLED=1
# Prune dev-dependencies to keep the final production runtime lightweight
RUN npm prune --production

# --- Stage 3: Production Runtime ---
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
# Needed so `npm run db:migrate` can be run inside the container (e.g. as a
# one-off ECS task) rather than only from a developer machine
COPY --from=builder /app/scripts ./scripts

USER nestjs
EXPOSE 4000
ENV PORT=4000

CMD ["node", "dist/src/main.js"]
