#!/usr/bin/env bash
# attend que l'app en ligne serve la version demandée, 10 minutes au plus
# render répond au hook avant la fin du déploiement : sans cette attente, un run vert ne prouverait rien
# usage : scripts/wait-version.sh v1.2.0 [force]
set -euo pipefail

EXPECTED="${1:?version attendue manquante, par exemple v1.2.0}"
# démonstration du retour arrière (force_fail) : échec simulé, sans interroger l'app
if [ "${2:-}" = force ]; then
  echo "::warning::échec simulé pour montrer le retour arrière"
  exit 1
fi
# sans adresse, chaque essai échouerait en silence pendant 10 minutes : on s'arrête tout de suite
: "${APP_URL:?variable APP_URL manquante ou vide}"

# 40 essais espacés de 15 s : le temps que render tire l'image et réveille le service gratuit
for i in $(seq 1 40); do
  ONLINE=$(curl -fs --max-time 10 "$APP_URL/version.json" | jq -r .version 2>/dev/null || true)
  echo "essai $i : en ligne ${ONLINE:-pas de réponse}, attendu $EXPECTED"
  if [ "$ONLINE" = "$EXPECTED" ] && curl -fs --max-time 10 -o /dev/null "$APP_URL/health"; then
    echo "$EXPECTED est en ligne"
    exit 0
  fi
  sleep 15
done

echo "::error::$EXPECTED n'est pas en ligne après 10 minutes"
exit 1
