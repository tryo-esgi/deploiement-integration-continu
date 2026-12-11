# Étape 1 : build de l'application avec Node
FROM node:22-alpine AS build
WORKDIR /app

# pnpm, à la version fixée par "packageManager" dans package.json
RUN corepack enable
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0

# Dépendances d'abord : cette couche reste en cache tant que le lockfile ne change pas
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# Les variables VITE_ sont figées au build : la version se passe en --build-arg
ARG APP_VERSION=dev
ARG GIT_SHA=local
ENV VITE_APP_VERSION=$APP_VERSION
RUN pnpm build \
 && printf '{"version":"%s","commit":"%s"}\n' "$APP_VERSION" "$GIT_SHA" > dist/version.json

# Étape 2 : service des fichiers statiques par nginx (ni Node ni node_modules)
FROM nginx:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/health || exit 1
