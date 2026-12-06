# Contribuer à Passe-Partout

Merci de votre aide ! La façon la plus simple de contribuer : corriger ou compléter la liste des établissements.

> Ne publiez jamais d'identifiant, de mot de passe ou de lien de session (issue, capture, fichier).

## Proposer ou corriger un établissement sans toucher au code

Ouvrez une issue :

- [Proposer un établissement](https://github.com/passe-partout-ub/passe-partout/issues/new?template=proposer-etablissement.yml) ;
- [Signaler une erreur de proxy](https://github.com/passe-partout-ub/passe-partout/issues/new?template=erreur-proxy.yml).

Dans Passe-Partout, les mêmes liens se trouvent dans l'écran de choix et dans les Réglages.

## Corriger le fichier vous-même

Toute la liste est dans [`src/core/data/proxys-france.json`](src/core/data/proxys-france.json).
Chaque établissement est un objet :

| Champ | Obligatoire | Description |
|-------|-------------|-------------|
| `id` | oui | Identifiant unique, en minuscules, avec des tirets (`u-bordeaux`). Il sert dans les liens `?etab=`. Ne le changez pas pour un établissement existant. |
| `name` | oui | Nom complet (« Université de Bordeaux »). |
| `shortName` | non | Sigle affiché dans la pastille (« UB »). Sans sigle, les initiales du nom sont utilisées. |
| `city` | oui | Ville (ou villes, séparées par « / »). |
| `type` | oui | `university`, `school`, `research` ou `library`. |
| `medicalSchool` | oui | `true` si l'université a une faculté de médecine. |
| `template` | oui | Modèle d'URL du proxy, avec **exactement un** `{url}` (adresse brute, toujours **à la fin**) ou `{qurl}` (adresse encodée, par exemple pour `login?qurl=` ou OpenAthens). Préférez `https` : Chrome affiche un avertissement pleine page pour un site qui n'existe qu'en `http`. |
| `proxiedHostSuffix` | oui pour EZproxy | Fin du nom d'hôte des pages proxifiées (`docelec.u-bordeaux.fr`). Sert à reconnaître les liens déjà proxifiés et à les nettoyer. |
| `system` | oui | `EZproxy` ou `OpenAthens`. |
| `needsCheck` | oui | `true` si l'adresse n'est pas confirmée : un badge « à vérifier » s'affiche. |
| `httpOnly` | pour un modèle en `http` | `true` quand le proxy n'existe qu'en `http`, avec la note qui prévient l'utilisateur. Écrit par `node scripts/verifier-proxys.mjs --https` ; un modèle en `http` sans ce champ fait échouer les tests. |
| `note` | non | Remarque affichée sous le nom (ou `null`). |
| `sources` | oui | Clés de l'objet `sources` en tête de fichier. |
| `references` | non | Liens vers les pages qui documentent l'adresse. |
| `pinned` | non | `true` pour épingler en tête de liste (réservé à l'établissement par défaut). |
| `logo` | non | Nom d'un fichier image dans `assets/logos/`, **uniquement avec l'accord écrit de l'établissement**. Sans accord, pas de logo : une pastille suffit. |
| `lastCheck` | non | Écrit par `scripts/verifier-proxys.mjs` : ne le modifiez pas à la main. |

### Vérifier votre modification

Il faut [Node.js](https://nodejs.org) 22 ou plus récent. Dans le dossier du projet :

```powershell
node --test "tests/unit/*.test.js"
```

Le test « Validation des données » vérifie notamment :
- l'unicité des `id` ;
- la validité de chaque modèle d'URL ;
- la présence du suffixe pour EZproxy ;
- les types autorisés.

Pour vérifier que les proxys répondent (sans jamais se connecter) :

```powershell
node scripts/verifier-proxys.mjs
```

Avec `--https`, le script passe aussi en https les modèles en `http` dont la version https répond avec un certificat valide,
et marque les autres `httpOnly` :

```powershell
node scripts/verifier-proxys.mjs --https
```

Le rapport est écrit dans [`docs/etat-des-proxys.md`](docs/etat-des-proxys.md). Un proxy « injoignable » peut n'être accessible que depuis le réseau de l'établissement : vérifiez avant de le retirer.

Puis reconstruisez, ce qui met aussi à jour la liste du README et la page « Établissements pris en charge » :

```powershell
node scripts/build.mjs
```

Proposez ensuite vos changements dans une *pull request*.

## Aider la bascule automatique

L'extension reconnaît la page « site non autorisé » d'EZproxy grâce à une liste de formulations
([`src/core/needhost.js`](src/core/needhost.js)), testée sur des exemples ([`tests/fixtures/pages/`](tests/fixtures/pages/)).
Les exemples en français y sont encore des formulations types.

Si la page de votre établissement n'est pas reconnue :

1. Connectez-vous à son proxy.
2. Ouvrez un site qu'il ne couvre pas, par exemple `…/login?url=https://example.com/`.
3. Enregistrez la page (Ctrl+S, « Page Web, HTML uniquement »).
4. Retirez-en toute donnée personnelle.
5. Ajoutez-la dans `tests/fixtures/pages/` sous le nom `fr-<etablissement>.html`, puis complétez la liste de formulations si besoin.

## Le reste du code

- Code en JavaScript « vanilla » (modules ES), sans dépendance.
- Toute la logique est dans `src/core/` (sans DOM) et couverte par des tests.
- Voir la section « Pour les développeurs » du [README](README.md).
