FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
COPY tsconfig.json ./
COPY prisma ./prisma/

RUN npm ci

COPY src ./src/
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat tzdata

COPY package*.json ./
COPY tsconfig.json ./
COPY prisma/schema.prisma ./schema.prisma
COPY prisma ./prisma/

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/health >/dev/null 2>&1 || exit 1

CMD ["sh", "-c", "cp -f /app/schema.prisma /app/prisma/schema.prisma && if [ ! -f /app/prisma/dev.db ]; then npx prisma db push --schema=/app/prisma/schema.prisma --skip-generate && npx tsx prisma/seed.ts; else npx prisma db push --schema=/app/prisma/schema.prisma --skip-generate; fi && node dist/server.js"]
