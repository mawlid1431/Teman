# TEMAN NestJS API — Bun. Optional Docker path (Railway / Render / Fly).
# Primary hackathon deploy is Vercel NestJS Fluid (see vercel.json + root README).
FROM oven/bun:1.1.38-alpine AS base

WORKDIR /app

# Install dependencies
FROM base AS deps
COPY package.json bun.lockb ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile --production=false

# Generate Prisma client
RUN bunx prisma generate

# Build stage
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma client again in builder
RUN bunx prisma generate

# Production stage
FROM base AS runner

ENV NODE_ENV=production
ENV PORT=4000

# Copy node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./
COPY --from=builder /app/tsconfig.build.json ./
COPY --from=builder /app/package.json ./

# Ensure Prisma client is available
RUN bunx prisma generate

EXPOSE 4000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/health || exit 1

# Run the TypeScript entry with Bun
CMD ["bun", "run", "src/main.ts"]
