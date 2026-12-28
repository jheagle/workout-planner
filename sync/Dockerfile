# The sync server (README.md, "Running it"). Node runs the TypeScript as it is, so there's nothing to build.
FROM node:24.21.0-slim

WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY src ./src

ENV NODE_ENV=production
USER node
EXPOSE 3200

# Healthy while it answers. This one doesn't ask the database
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3200/session').then(answer => process.exit(answer.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "src/start/server.ts"]
