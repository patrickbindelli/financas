# Dev and test image only: production runs on Vercel and never uses this.
FROM node:24-bookworm

RUN npm install -g pnpm@12.11.2

ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app

# Install dependencies and Chromium (both Playwright projects use it) at build
# time, so the node_modules volume starts out populated.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile \
 && pnpm exec playwright install --with-deps chromium \
 && mkdir -p /app/.next \
 && chown -R node:node /app /ms-playwright

USER node
