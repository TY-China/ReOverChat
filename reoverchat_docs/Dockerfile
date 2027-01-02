# SPDX-License-Identifier: AGPL-3.0-or-later
#
# ReOverChat documentation site - lightweight static nginx image.
# Based on the Fluxer docs Dockerfile (AGPL-3.0-or-later), rebuilt to serve the
# static output of `pnpm --filter reoverchat_docs build` instead of running an
# Astro Node server.
#
# Build (from the repository root, after the docs are built into reoverchat_docs/dist):
#   docker build -f reoverchat_docs/Dockerfile -t ghcr.io/ty-china/reoverchat-docs:latest .
#
# The image serves the site at /docs/ (the base path is baked into the build).

FROM nginx:1.27-alpine

ARG BUILD_VERSION=""
ARG SOURCE_SHA=""
ARG SOURCE_DATE=""

LABEL maintainer="ReOverChat"
LABEL org.opencontainers.image.title="reoverchat-docs"
LABEL org.opencontainers.image.description="ReOverChat API and self-hosting documentation (based on Fluxer docs)"
LABEL org.opencontainers.image.licenses="AGPL-3.0-or-later"
LABEL org.opencontainers.image.vendor="ReOverChat"
LABEL org.opencontainers.image.url="https://chat.leatiny.icu/docs/"
LABEL org.opencontainers.image.documentation="https://chat.leatiny.icu/docs/"
LABEL org.opencontainers.image.source="https://github.com/TY-China/ReOverChat"
LABEL org.opencontainers.image.version="${BUILD_VERSION}"
LABEL org.opencontainers.image.revision="${SOURCE_SHA}"
LABEL org.opencontainers.image.created="${SOURCE_DATE}"

COPY dist/ /usr/share/nginx/html/

# Serve the pre-built base path (/docs/) and send unknown paths to the 404 page.
RUN printf '%s\n' \
	'server {' \
	'    listen 8080;' \
	'    server_name _;' \
	'    root /usr/share/nginx/html;' \
	'    index index.html;' \
	'    location /docs/ {' \
	'        alias /usr/share/nginx/html/;' \
	'        try_files $uri $uri/ $uri.html =404;' \
	'    }' \
	'    location = /docs { return 301 /docs/; }' \
	'    error_page 404 /docs/404.html;' \
	'    location = /healthz { return 200 "ok\n"; add_header Content-Type text/plain; }' \
	'    gzip on;' \
	'    gzip_types text/plain text/css application/javascript application/json image/svg+xml;' \
	'}' \
	> /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
	CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
