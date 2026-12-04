FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production

# Install production dependencies only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy backend source code only (no client build, no .env, no tests)
COPY server.js ./
COPY src/ ./src/

# Prepare local fallback directory with non-root ownership
RUN mkdir -p /app/storage /app/storage/objects /app/storage/private /app/storage/published /app/storage/support \
    && chown -R node:node /app

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/api/health').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"

CMD ["node", "server.js"]
