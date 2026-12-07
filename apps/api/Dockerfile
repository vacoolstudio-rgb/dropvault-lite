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
RUN npx tsc -b apps/api/tsconfig.build.json

FROM node:26-alpine
ENV NODE_ENV=production CI=true
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY .husky/install.mjs .husky/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
RUN npm ci --omit=dev --workspace apps/api --workspace packages/contracts
COPY --from=build /app/packages/contracts/dist packages/contracts/dist
COPY --from=build /app/apps/api/dist apps/api/dist
EXPOSE 3000
CMD ["node", "apps/api/dist/main.js"]
