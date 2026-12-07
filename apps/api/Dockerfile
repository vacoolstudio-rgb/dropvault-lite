# syntax=docker/dockerfile:1
FROM node:26-alpine AS build
ENV CI=true
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY .husky/install.mjs .husky/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
RUN npm ci
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN cd apps/api && npx prisma generate && cd ../.. && npx tsc -b apps/api/tsconfig.build.json

FROM node:26-alpine
ENV NODE_ENV=production CI=true
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY .husky/install.mjs .husky/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
RUN npm ci --omit=dev --workspace apps/api --workspace packages/contracts
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
RUN cd apps/api && npx prisma generate
COPY --from=build /app/packages/contracts/dist packages/contracts/dist
COPY --from=build /app/apps/api/dist apps/api/dist
RUN chown -R node:node /app
USER node
EXPOSE 3000
WORKDIR /app/apps/api
# migrate -> seed (idempotent) -> serve
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/seed.js && node dist/main.js"]
