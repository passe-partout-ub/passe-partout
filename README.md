# Passe-Partout

<img src="assets/icons/icon-128.png" alt="" width="64" align="right">

Passe-Partout ouvre vos articles scientifiques **via le proxy de l'université** (EZproxy), pour accéder au texte intégral
auquel l'université est abonnée, même hors du campus. Collez un lien, un DOI, un PMID ou toute une liste de références,
appuyez sur Entrée : l'article s'ouvre, et vous vous connectez avec vos identifiants IDNUM si nécessaire.

> **Outil non officiel, sans lien avec l'université de Bordeaux.** Il est préréglé pour le proxy de l'UB
> (`docelec.u-bordeaux.fr`) et fonctionne avec tout proxy EZproxy.

Il existe en deux versions, avec la même petite fenêtre :

- l'**extension Chrome**, pour votre ordinateur : bouton dans la barre d'outils et commandes du clic droit ;
- la **version web**, https://passe-partout-ub.github.io/passe-partout/, pour les PC du labo ou de l'hôpital où l'on ne peut rien installer.

## Installer l'extension Chrome

1. Ouvrez le lien du Chrome Web Store : *(lien à venir, après publication)*.
2. Cliquez sur **Ajouter à Chrome**, puis **Ajouter l'extension**.
3. Cliquez sur l'icône puzzle 🧩 à droite de la barre d'adresse, puis sur l'épingle à côté de **Passe-Partout** :
   la clé blanche sur fond bleu reste visible dans la barre d'outils.

## Utiliser Passe-Partout

1. **Connectez-vous d'abord** : en bas de la fenêtre, cliquez sur « Se connecter (Université de Bordeaux) » et entrez
   vos identifiants IDNUM sur la page de l'université. Passe-Partout ne voit jamais vos identifiants.
2. Copiez un lien, un DOI ou un PMID, puis cliquez sur l'icône Passe-Partout : la zone est déjà remplie avec ce que
   vous avez copié. Appuyez sur **Entrée**.
3. Pour plusieurs références à la fois (liste copiée d'un article ou d'un PDF), collez tout le bloc :
   Passe-Partout affiche les éléments reconnus. Cliquez sur **Tout ouvrir**, ou sur « Ouvrir » pour une ligne.

Ce que Passe-Partout reconnaît :

- les liens d'éditeurs (ScienceDirect, Wiley, Springer, AUA Journals, Nature, NEJM…) ;
- les DOI : `10.1111/bju.16637`, `doi:10.…`, `https://doi.org/10.…` ;
- les liens PubMed et les PMID : `PMID: 39725555`, ou un nombre seul ;
- les liens Google Scholar et Google, dont il extrait la vraie adresse.

Avec l'extension, le **clic droit** propose aussi :

- sur un lien : « Ouvrir via Passe-Partout » ;
- sur la page : « Rouvrir cette page via Passe-Partout » ;
- sur un texte sélectionné : « Ouvrir la sélection via Passe-Partout » ;
- sur une page déjà proxifiée : « Copier le lien sans proxy », pour envoyer un lien qui marche chez tout le monde.

L'onglet **Historique** garde vos 100 derniers articles, avec « Rouvrir » et « Copier le lien propre ».

## Utiliser la version web

Ouvrez https://passe-partout-ub.github.io/passe-partout/ dans Chrome (ou Edge).

- **Sur un PC où l'on ne peut rien installer** (labo, hôpital) : ajoutez simplement la page à vos favoris (Ctrl+D).
- **L'installer comme application**, avec son icône sur le bureau ou dans la barre des tâches :
  1. sur la page, cliquez sur l'icône **Installer** à droite de la barre d'adresse
     (ou sur le lien « Installer comme application » en bas de la fenêtre) ;
  2. confirmez avec **Installer** : Passe-Partout s'ouvre dans sa propre petite fenêtre ;
  3. pour l'avoir dans la barre des tâches : clic droit sur son icône dans la barre des tâches, puis **Épingler à la barre des tâches**.
- La première fois, Chrome demande d'**autoriser l'accès au presse-papiers** : acceptez, pour que la zone se remplisse
  toute seule avec ce que vous avez copié.

### Autoriser les pop-ups pour « Tout ouvrir »

Une page web ne peut ouvrir qu'un onglet par clic. Pour que « Tout ouvrir » ouvre toute la liste :

1. cliquez une première fois sur **Tout ouvrir** : Chrome bloque les onglets suivants et affiche une petite icône
   (fenêtre barrée) à droite de la barre d'adresse ;
2. cliquez sur cette icône, choisissez **Toujours autoriser les pop-ups et les redirections de https://passe-partout-ub.github.io**,
   puis **OK** ;
3. cliquez à nouveau sur **Tout ouvrir**.

Autre méthode : collez `chrome://settings/content/popups` dans la barre d'adresse, puis ajoutez `https://passe-partout-ub.github.io`
dans « Autorisés à envoyer des pop-ups et à utiliser des redirections ».

L'extension, elle, n'a pas besoin de cette autorisation.

## Ajouter un autre proxy (autre université, autre établissement)

1. Onglet **Réglages**, puis **Ajouter un proxy**.
2. Remplissez :
   - **Nom** : par exemple « Université de X » ;
   - **Modèle d'URL** : l'adresse du proxy, avec `{url}` à la place de l'adresse de l'article,
     par exemple `https://ezproxy.univ-x.fr/login?url={url}`. On la trouve sur le site de la bibliothèque (rubrique
     « accès à distance »). Utilisez `{qurl}` si le proxy attend une adresse encodée ;
   - **Suffixe d'hôte** : le nom du serveur proxy, par exemple `ezproxy.univ-x.fr`. Il sert à reconnaître les liens
     déjà proxifiés et à retrouver le lien d'origine ;
   - **Page de connexion** (facultatif) : par exemple `https://ezproxy.univ-x.fr/login`.
3. Cliquez sur **Enregistrer**. Un sélecteur apparaît en haut à droite pour choisir le proxy actif.

## FAQ

**Une page EZproxy dit que le site n'est pas autorisé (« site non autorisé », *URL not configured*…).**
La ressource n'est pas couverte par les abonnements de l'UB. Cherchez l'article dans **Babord+**, le moteur de recherche
des bibliothèques (champ de recherche de https://bibliotheques.u-bordeaux.fr) : il indique s'il existe un autre accès.
Si l'article est en accès libre, le bouton **Sans proxy** (quand un seul élément est affiché) l'ouvre directement chez l'éditeur.

**Chaque onglet me demande de me connecter.**
Connectez-vous d'abord avec « Se connecter (Université de Bordeaux) », puis relancez « Tout ouvrir ».

**« Tout ouvrir » n'ouvre qu'un seul onglet (version web).**
Autorisez les pop-ups pour le site (voir plus haut), ou utilisez l'extension.

**Un PMID ouvre la page PubMed au lieu de l'article.**
PubMed ne connaît pas de lien vers l'éditeur pour cet article (fréquent pour les articles anciens). Utilisez les liens
« Full text » de la page PubMed avec le clic droit « Ouvrir via Passe-Partout ».

**Le DOI est « introuvable ».**
Vérifiez-le : un DOI copié depuis un PDF peut être coupé ou contenir un caractère en trop. Passe-Partout recolle les DOI
coupés en fin de ligne, mais pas tous les cas.

**Le lien que j'ai envoyé à un collègue ne marche pas chez lui.**
Vous avez sans doute envoyé un lien proxifié (avec `docelec` dedans). Envoyez plutôt le **lien propre** :
clic droit « Copier le lien sans proxy », ou « Copier le lien propre » dans la fenêtre ou l'historique.

**Passe-Partout voit-il mes identifiants ou ce que je lis ?**
Non. Vous vous connectez sur la page de l'université. Réglages et historique restent sur votre ordinateur ;
seuls les DOI et PMID sont envoyés à PubMed (NCBI), doi.org et Crossref pour trouver l'article.
Détails : [politique de confidentialité](https://passe-partout-ub.github.io/passe-partout/confidentialite.html).

**Ça marche avec Edge ou Firefox ?**
La version web marche dans Edge comme dans Chrome. Dans Firefox, elle marche aussi, mais sans remplir la zone toute seule
avec le presse-papiers : collez avec Ctrl+V. Edge peut aussi installer l'extension depuis le Chrome Web Store
(il propose d'« autoriser les extensions provenant d'autres stores »).

**Comment signaler un problème ?**
Page « Issues » du projet : https://github.com/passe-partout-ub/passe-partout/issues

## Pour les développeurs

HTML, CSS et JavaScript (modules ES) sans dépendance ni framework. Node.js (version 22 ou plus) sert seulement aux tests
et au build.

```
src/core/       logique pure, sans DOM : reconnaissance, proxy, nettoyage, résolution PMID/DOI, historique, réglages
src/ui/         interface commune (popup de l'extension et version web)
src/extension/  manifeste MV3, service worker (clic droit), adaptateur Chrome, document offscreen
src/web/        page web, adaptateur navigateur, manifeste PWA, service worker, confidentialité
scripts/        build, serveur local, icônes et captures (Chrome headless)
tests/          tests unitaires (hors ligne) et d'intégration (NCBI, doi.org, Crossref)
docs/           version web construite, publiée par GitHub Pages (branche main, dossier /docs)
store/          fiche et visuels du Chrome Web Store
```

```powershell
node --test "tests/unit/*.test.js"          # tests unitaires
node --test "tests/integration/*.test.js"   # tests d'intégration (Internet)
node scripts\build.mjs                      # docs/, dist/extension/ et dist/passe-partout-<version>.zip
node scripts\serve.mjs                      # version web sur http://localhost:8080
node scripts\screenshots.mjs                # visuels du Store (après un build)
```

Check-list de tests manuels : [TESTS.md](TESTS.md). Publication sur le Store : [PUBLICATION.md](PUBLICATION.md).

## Licence

[MIT](LICENSE) © 2026 Alex B
