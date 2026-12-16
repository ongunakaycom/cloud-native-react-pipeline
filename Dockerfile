# ---------- Stage 1: Build ----------
FROM mirror.gcr.io/library/node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS build

WORKDIR /app

# Install deps first (layer caching)
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy source & build
COPY . .
RUN npm run build

# ---------- Stage 2: Serve ----------
# nginxinc/nginx-unprivileged runs as non-root (nginx, uid 101) on port 8080 by default.
FROM mirror.gcr.io/nginxinc/nginx-unprivileged:alpine-slim@sha256:a8cb0f33d51fa107c96fd2bd3a71aaf564ec131e9d2bdf8700944f0ed8b170d7 AS runtime

# Apply Alpine security patches as root, then drop back to non-root (uid 101).
# ignore-unfixed: true in Trivy only skips unfixed vulns; fixable ones MUST be patched here.
USER root
RUN apk update && apk upgrade --no-cache && rm -rf /var/cache/apk/*

# Remove default nginx config
RUN rm -rf /etc/nginx/conf.d/default.conf

# Copy hardened nginx config
COPY docker/nginx.conf /etc/nginx/conf.d/app.conf

# Copy built static assets (read-only content; readable by nginx user)
COPY --from=build /app/build /usr/share/nginx/html

# Drop privileges back to non-root user
USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
