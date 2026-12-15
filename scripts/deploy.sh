#!/usr/bin/env bash
# demande à render de déployer une version de l'image publiée sur ghcr
# usage : scripts/deploy.sh v1.2.0
set -euo pipefail

VERSION="${1:?version manquante, par exemple v1.2.0}"
if [[ ! "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "::error::version invalide : $VERSION (attendu vX.Y.Z)"
  exit 1
fi

# le tag d'image n'a pas le « v » du tag git, et ghcr veut un nom tout en minuscules
IMAGE="ghcr.io/${GITHUB_REPOSITORY,,}:${VERSION#v}"
ENCODED=$(jq -rn --arg v "$IMAGE" '$v|@uri')

# l'url du hook est un secret : elle ne doit jamais sortir dans les logs (-o /dev/null, pas de set -x)
curl -fsS -o /dev/null -X POST "${RENDER_DEPLOY_HOOK_URL}&imgURL=${ENCODED}"
echo "déploiement demandé : $IMAGE"
