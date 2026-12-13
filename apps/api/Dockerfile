# syntax=docker/dockerfile:1
# MyFiSo API/worker image. Build context: repository root.
#   docker build -f apps/api/Dockerfile .
# The same image runs the API (default) or the worker (`node dist/worker.js`), per ADR-0001.

ARG NODE_VERSION=24.19.0

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /repo
RUN npm install -g pnpm@12.23.0
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/config/package.json packages/config/
COPY packages/domain/package.json packages/domain/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @myfiso/api...
COPY packages/config packages/config
COPY packages/domain packages/domain
COPY apps/api apps/api
RUN pnpm --filter "@myfiso/api..." run build \
 && pnpm --filter @myfiso/api deploy --prod --legacy /out \
 && cp -r apps/api/dist /out/dist

FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
