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
COPY apps/web apps/web
RUN npx tsc -b packages/contracts && npm run build --workspace apps/web

FROM nginx:alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
