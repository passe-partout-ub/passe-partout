# Fiche Chrome Web Store : textes à copier-coller

Tout ce qu'il faut saisir dans le tableau de bord développeur du Chrome Web Store.
La marche à suivre pas à pas est dans [PUBLICATION.md](../PUBLICATION.md).

## Fichiers à envoyer

| Élément | Fichier |
|---------|---------|
| Paquet de l'extension | `dist/passe-partout-1.0.0.zip` (produit par `node scripts/build.mjs`) |
| Icône de la fiche (128 × 128) | `store/icone-128.png` |
| Captures d'écran (1280 × 800) | `store/capture-1-liste.png`, `store/capture-2-lien-propre.png`, `store/capture-3-historique.png` |
| Petite vignette promotionnelle (440 × 280) | `store/vignette-440x280.png` |

Les captures se régénèrent avec `node scripts/screenshots.mjs` après un build.

## Onglet « Store listing » (fiche de l'extension)

**Nom** (repris du paquet) : `Passe-Partout`

**Résumé** (repris du paquet, 132 caractères maximum, ici 92) :

```
Ouvre vos liens, DOI et PMID via le proxy de votre université (EZproxy). Outil non officiel.
```

**Catégorie** : Outils · **Langue** : Français

**Description** :

```
Passe-Partout ouvre vos articles scientifiques en passant par le proxy de votre université (EZproxy), pour accéder au texte intégral auquel votre établissement est abonné.

Outil non officiel, sans lien avec l'université de Bordeaux ni avec aucun établissement. Il est préréglé pour le proxy de l'université de Bordeaux (docelec) et fonctionne avec tout proxy EZproxy : il suffit de l'ajouter dans les réglages.

CE QUE VOUS POUVEZ COLLER
• un lien d'éditeur (ScienceDirect, Wiley, Springer, AUA Journals, Nature, NEJM…) : le proxy est ajouté devant ;
• un DOI (10.xxxx/…, doi:…, https://doi.org/…), un lien PubMed ou un PMID : Passe-Partout retrouve l'article chez l'éditeur ;
• une liste de références copiée d'un article ou d'un PDF : les éléments reconnus sont listés, avec « Tout ouvrir ».

AU CLIC DROIT
• « Ouvrir via Passe-Partout » sur un lien ;
• « Rouvrir cette page via Passe-Partout » ;
• « Ouvrir la sélection via Passe-Partout » (DOI, PMID ou liens sélectionnés) ;
• « Copier le lien sans proxy » sur une page déjà proxifiée, pour partager un lien propre.

ET AUSSI
• jamais de double proxy ; les articles de PubMed Central (gratuits) s'ouvrent sans proxy ;
• historique des 100 derniers articles ouverts ;
• plusieurs proxys possibles ;
• thème clair ou sombre, interface en français, utilisable au clavier.

VIE PRIVÉE
Aucune donnée collectée : pas de compte, pas de statistiques, pas de publicité. Réglages et historique restent dans votre navigateur. Seuls des identifiants d'articles (DOI, PMID) sont envoyés à NCBI (PubMed), doi.org et Crossref pour retrouver l'adresse du texte intégral. Passe-Partout ne voit jamais vos identifiants : vous vous connectez sur la page de votre établissement.
```

**Site Web officiel** : `https://passe-partout-ub.github.io/passe-partout/`
**URL d'assistance** : `https://github.com/passe-partout-ub/passe-partout/issues`

## Onglet « Privacy practices » (pratiques de confidentialité)

**Objectif unique** :

```
Ouvrir des articles scientifiques (liens d'éditeurs, DOI, PMID) via le proxy EZproxy de l'établissement de l'utilisateur, et retrouver le lien d'origine d'un lien déjà proxifié.
```

**Justification des autorisations** :

| Autorisation | Justification à coller |
|--------------|------------------------|
| `contextMenus` | Ajoute les commandes du clic droit : ouvrir un lien, la page affichée ou le texte sélectionné via le proxy de l'établissement, et copier le lien sans proxy d'une page proxifiée. |
| `storage` | Enregistre sur l'ordinateur de l'utilisateur les réglages (liste des proxys) et l'historique des 100 derniers articles ouverts. Ces données ne sont envoyées nulle part. |
| `activeTab` | Lit l'adresse de l'onglet affiché, uniquement après un clic de l'utilisateur sur l'extension ou sur une commande du clic droit, pour rouvrir cette page via le proxy ou copier son lien sans proxy. |
| `clipboardRead` | À l'ouverture de la fenêtre de l'extension, pré-remplit la zone de saisie avec le presse-papiers s'il contient un lien, un DOI ou un PMID, pour qu'il suffise d'appuyer sur Entrée. Le contenu n'est ni stocké ni transmis, à l'exception de l'identifiant d'article recherché. |
| `clipboardWrite` | Copie dans le presse-papiers le lien sans proxy demandé par l'utilisateur avec la commande du clic droit « Copier le lien sans proxy ». |
| `offscreen` | Crée un document invisible (motif CLIPBOARD) servant uniquement à copier le lien sans proxy depuis le clic droit, sur les versions de Chrome où le service worker ne peut pas écrire directement dans le presse-papiers. |

**Code distant** : « Non, je n'utilise pas de code distant. » Tout le code JavaScript est dans le paquet ;
les seules requêtes réseau récupèrent des données JSON (NCBI, doi.org, Crossref).

**Utilisation des données** (recommandation prudente) :

- cochez **Contenu du site Web** : quand vous utilisez le clic droit, le DOI ou le PMID présent dans le lien ou le texte sélectionné est envoyé à NCBI, doi.org ou Crossref pour trouver l'article ;
- ne cochez rien d'autre ;
- cochez les trois certifications : les données ne sont pas vendues à des tiers, ne sont pas utilisées à des fins sans rapport avec l'objectif unique, ne servent pas à évaluer la solvabilité.

**URL des règles de confidentialité** : `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`

## Onglet « Distribution »

Les noms d'onglets et de champs peuvent apparaître en français ou en anglais selon la langue du tableau de bord.


- Paiement : **Gratuit**
- Visibilité : **Non répertoriée** (seules les personnes qui ont le lien peuvent installer l'extension)
- Régions : toutes
