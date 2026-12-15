# Mini tâches

Petite liste de tâches en Vue 3, qui sert de support à la chaîne d'intégration et de déploiement
continus. La version affichée en haut de la page prouve quelle image est déployée.

## Lancer en local et CI

### Prérequis

- Node.js 22.18+ ou 24.12+
- pnpm 12.28.0 : `corepack enable` installe la version fixée dans `package.json`
- Docker, pour l'image

### Commandes locales

| Action                              | Commande                                                          |
| ----------------------------------- | ----------------------------------------------------------------- |
| Installer les dépendances           | `pnpm install`                                                    |
| Lancer en développement             | `pnpm dev`, puis http://localhost:5173/ (affiche « Version dev ») |
| Linter (corrige ce qui peut l'être) | `pnpm lint`                                                       |
| Tests unitaires (une passe)         | `pnpm exec vitest run`                                            |
| Tests en mode « watch »             | `pnpm test:unit`                                                  |
| Build de production                 | `pnpm build` (vérification des types + `vite build`)              |
| Formater                            | `pnpm format`                                                     |

`vitest run` sort en code 1 si un test échoue. Sans `run`, Vitest reste en mode « watch » et ne
rend jamais la main.

### Image Docker

```sh
docker build --build-arg APP_VERSION=1.0.0 --build-arg GIT_SHA=$(git rev-parse HEAD) -t app .
docker run --rm -p 8080:80 app
```

| URL                                | Réponse                                                  |
| ---------------------------------- | -------------------------------------------------------- |
| http://localhost:8080/             | l'application, avec « Version 1.0.0 »                    |
| http://localhost:8080/health       | `ok` (sonde de vie, utilisée aussi par le `HEALTHCHECK`) |
| http://localhost:8080/version.json | `{"version":"1.0.0","commit":"<sha>"}`, jamais en cache  |

La version est figée au build (variable `VITE_APP_VERSION`) : elle se passe en `--build-arg`, pas
au `docker run`. Sans argument, l'image affiche « dev » et le commit « local ».

L'image est construite en deux étapes : Node construit l'application, puis seul le dossier `dist`
est copié dans une image nginx. L'image finale ne contient ni Node ni `node_modules`.

### Ce que fait la CI

Le workflow `.github/workflows/ci.yml` se lance sur chaque pull request et chaque push sur `main`.
`release.yml` le réutilise aussi (`workflow_call`).

1. **`test`** : `pnpm install --frozen-lockfile`, lint (oxlint + eslint, sans correction
   automatique), `vitest run`, puis `pnpm build`.
2. **`docker`** : démarre seulement si `test` a réussi (`needs: test`). Il construit l'image
   avec la version `ci-<sha>`, lance le conteneur, attend que `/health` réponde (15 s au plus) et
   vérifie que `/version.json` contient le bon commit.

### Ce qui bloque la fusion

Les checks `test` et `docker` sont requis sur `main` :

- une erreur de lint, un test qui échoue ou un build cassé met `test` en rouge ;
- dans ce cas, `docker` est ignoré (_skipped_) : aucune image n'est construite ;
- une image qui ne démarre pas, ou qui ne sert pas `/health`, met `docker` en rouge.

Tant qu'un de ces checks n'est pas vert, le bouton de fusion de la PR reste bloqué. Pour corriger,
on pousse un nouveau commit (ou un `git revert`) : on ne réécrit pas l'historique d'une PR déjà
relue.

Les noms des jobs `test` et `docker` sont ceux des checks requis : les renommer casse la
protection de `main`.

## Publier une version

Une version se publie en poussant un tag Git au format `vX.Y.Z` (SemVer). Le workflow
`.github/workflows/release.yml` s'en charge seul.

```sh
git switch main
git pull
git tag -a v1.2.0 -m "Version 1.2.0"
git push origin v1.2.0
```

Ce que fait le workflow **Release** :

1. **`ci`** : relance toute la CI (`ci.yml` : lint, tests, build, test de l'image). Si un test
   échoue, rien n'est publié.
2. **`publish`** : construit l'image avec la version et le commit, la pousse sur GHCR, puis crée
   la release GitHub avec les notes de version.
3. **`deploy`** : déploie cette image sur Render et vérifie qu'elle est en ligne (voir
   [Déploiement](#déploiement)).

| Tag Git  | Tags de l'image sur GHCR                                          |
| -------- | ----------------------------------------------------------------- |
| `v1.2.0` | `1.2.0`, `1.2`, `latest`, `sha-<7 premiers caractères du commit>` |

Image : `ghcr.io/tryo-esgi/deploiement-integration-continu` (paquet public, nom en minuscules).

```sh
docker pull ghcr.io/tryo-esgi/deploiement-integration-continu:1.2.0
docker run --rm -p 8080:80 ghcr.io/tryo-esgi/deploiement-integration-continu:1.2.0
curl http://localhost:8080/version.json   # {"version":"v1.2.0","commit":"…"}
```

Règles :

- un tag de version n'est jamais réutilisé : pour corriger, on publie `v1.2.1` ;
- les tags d'image n'ont pas de « v » (`1.2.0`), la version affichée dans l'app en a un (`v1.2.0`) ;
- la page **Releases** du dépôt liste toutes les versions vers lesquelles on peut revenir.

## Secrets et variables

Aucun identifiant n'est écrit dans le dépôt. Les secrets sont stockés dans GitHub et masqués
(`***`) dans les logs.

| Nom                      | Type                   | Où le créer                                            | Utilisé par                                              |
| ------------------------ | ---------------------- | ------------------------------------------------------ | -------------------------------------------------------- |
| `GITHUB_TOKEN`           | automatique            | fourni par GitHub Actions à chaque run                 | `release.yml` (connexion à GHCR, création de la release) |
| `RENDER_DEPLOY_HOOK_URL` | secret Actions         | Settings › Secrets and variables › Actions › Secrets   | `deploy.yml` (déclencher le déploiement Render)          |
| `APP_URL`                | variable (non secrète) | Settings › Secrets and variables › Actions › Variables | `deploy.yml` (vérifier la version en ligne)              |

Les permissions sont réduites au minimum : chaque workflow est en lecture seule par défaut, et
seul le job `publish` reçoit `contents: write` (release) et `packages: write` (GHCR).

Le deploy hook Render est un identifiant : quiconque le possède peut déployer. S'il a fui, le
régénérer dans Render (Settings › Deploy Hook) puis mettre à jour le secret dans GitHub.

Vérifier qu'aucun identifiant n'est dans l'historique :

```sh
git log -p | grep -iE "api.render.com/deploy|ghp_|password" || echo "rien"
```

## Déploiement

Le déploiement est automatique : une fois l'image d'une version publiée, le job `deploy` du
workflow **Release** appelle `.github/workflows/deploy.yml`.

```
tag vX.Y.Z → ci (tests, image) → publish (GHCR, release) → deploy (Render) → vérification en ligne
```

Ce que fait le workflow **Deploy** :

1. `scripts/deploy.sh` appelle le deploy hook de Render avec l'image de la version, par exemple
   `ghcr.io/tryo-esgi/deploiement-integration-continu:1.2.0`. L'URL du hook vient du secret
   `RENDER_DEPLOY_HOOK_URL` et n'apparaît jamais dans les logs.
2. `scripts/wait-version.sh` lit `/version.json` toutes les 15 s, pendant 10 minutes au plus.
   Render répond au hook avant la fin du déploiement : le run ne passe au vert que lorsque la
   nouvelle version est vraiment en ligne et que `/health` répond.
3. Le résumé du run indique la version, l'adresse et l'image déployées.

Un seul déploiement tourne à la fois (`concurrency`) : le suivant attend la fin du précédent. Le
job utilise l'environnement `production`, visible dans la page **Deployments** du dépôt.

## Retour arrière

Les versions vers lesquelles on peut revenir sont celles de la page **Releases** : chaque tag a son
image sur GHCR. Un tag dont l'image existe ne doit jamais être supprimé.

### Automatique

Si la vérification échoue, l'étape « retour arrière automatique » redéploie le tag `vX.Y.Z` qui
précède la version demandée, vérifie qu'il est en ligne et l'écrit dans le résumé du run
(`retour arrière : v1.1.0 → v1.0.0`). Le run reste rouge : la version demandée n'est pas en
production.

Pour le montrer sans casser l'application, lancer **Deploy** à la main avec `force_fail` coché :
la vérification échoue exprès et le retour arrière se déclenche.

### Manuel, depuis GitHub

Actions › Deploy › Run workflow, saisir la version voulue (par exemple `v1.0.0`), puis Run
workflow. L'image de cette version est redéployée puis vérifiée.

### Manuel, en ligne de commande

```sh
gh workflow run deploy.yml -f version=v1.0.0
gh run watch
```

La démonstration du retour arrière automatique se lance de la même façon :

```sh
gh workflow run deploy.yml -f version=v1.1.0 -f force_fail=true
```
