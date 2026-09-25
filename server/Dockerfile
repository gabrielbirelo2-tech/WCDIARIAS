FROM node:22-alpine AS build
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.4.1 --activate

COPY server/package.json server/pnpm-lock.yaml* ./
RUN pnpm install --no-frozen-lockfile

COPY server/tsconfig.json ./
COPY server/src ./src
RUN pnpm build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
EXPOSE 8082
CMD ["node", "dist/main.js"]
