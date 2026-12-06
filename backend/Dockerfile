# TEMAN NestJS API — Bun. Deploy on Railway, Render, Fly, or any Docker host.
# Vercel is for the Next.js frontend only; this service needs a long-running Node/Bun process.
FROM oven/bun:1.4.4-alpine

WORKDIR /app

COPY package.json bun.lock ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# Prisma client is generated in postinstall. Run the TypeScript entry with Bun.
CMD ["bun", "src/main.ts"]
