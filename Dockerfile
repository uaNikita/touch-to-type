# the production image: CI builds it on every green master and publishes it to ghcr.io
# (.github/workflows/ci.yml), and compose.yaml pulls it onto the server and runs it behind Caddy.
# three stages, so that neither the devDependencies nor the build toolchain reach the image
# that runs — vite is only imported by the development branch of server/index.mts.

# --- the bundle ---------------------------------------------------------------
FROM node:24-slim AS build
WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn/releases .yarn/releases
RUN yarn install --immutable

# react-router build alone rather than `npm run build`: lint, typecheck and the tests are
# CI's job, and a deploy should not fail on a lint warning CI already let through
COPY . .
RUN yarn react-router build

# --- production dependencies --------------------------------------------------
FROM node:24-slim AS deps
WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn/releases .yarn/releases
RUN yarn workspaces focus --all --production

# --- what runs ----------------------------------------------------------------
FROM node:24-slim
WORKDIR /app

# NODE_ENV picks server/config/production.cjs, which reads PORT like every other deployment
# fact, and implies SERVE_BUILD
ENV NODE_ENV=production
ENV PORT=5550

# node_modules before the source, so a deploy that changes only code reuses the cached layer
# rather than writing another few hundred MB to the server's disk
COPY --from=deps /app/node_modules node_modules

# the source as well as the bundle: node runs server/index.mts itself, and the race sockets,
# the migrator and the seed are all on node's side of the split rather than in build/
COPY . .
COPY --from=build /app/build build

USER node
EXPOSE 5550
CMD ["node", "server/index.mts"]
