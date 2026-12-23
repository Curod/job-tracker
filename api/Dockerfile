# syntax=docker/dockerfile:1

# ---- Build: install all dependencies and compile TypeScript ----
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# ---- Runtime: production dependencies and compiled JavaScript only ----
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
USER node
EXPOSE 3000
# Apply pending migrations, then start the server (exec so Node receives SIGTERM directly).
CMD ["sh", "-c", "node dist/migrate.js && exec node dist/index.js"]
