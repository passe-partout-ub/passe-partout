# Fiche Chrome Web Store : textes à copier-coller

Tout ce qu'il faut saisir dans le tableau de bord développeur du Chrome Web Store, pour la **version 1.4.0**.
Ce fichier ne contient qu'une version des textes, celle de la version en cours : à chaque mise à jour,
recollez la description et les justifications en entier.
La marche à suivre pas à pas est dans [PUBLICATION.md](../PUBLICATION.md).

Page publique de l'extension : https://chromewebstore.google.com/detail/kdicpjbhephpmpbnmnkkelglbidlmcjf

Aucun nom d'éditeur, de revue, d'établissement ni de logiciel tiers dans la description : une liste de noms fait refuser la fiche.

## Fichiers à envoyer

| Élément | Fichier |
|---------|---------|
| Paquet de l'extension | `dist/passe-partout-1.4.0.zip` (produit par `node scripts/build.mjs`) |
| Icône de la fiche (128 × 128) | `store/icone-128.png` |
| Captures d'écran (1280 × 800) | `store/capture-1-liste.png`, `store/capture-2-choix.png`, `store/capture-3-priorite.png`, `store/capture-4-lien-propre.png`, `store/capture-5-historique.png` |
| Petite vignette promotionnelle (440 × 280) | `store/vignette-440x280.png` |

Les captures se régénèrent avec `node scripts/screenshots.mjs` après un build. Aucune ne montre de logo d'établissement,
ni la mesure d'audience de la version web (l'extension n'en a aucune).

## Onglet « Store listing » (fiche de l'extension)

**Nom** (repris du paquet) : `Passe-Partout`

**Résumé** (repris du paquet, 132 caractères maximum, ici 110) :

```
Ouvrez vos liens, DOI et PMID via le proxy de votre établissement (plus de 100 en France). Outil non officiel.
```

**Catégorie** : Outils · **Langue** : Français

**Description** :

```
Passe-Partout ouvre vos articles scientifiques en passant par le proxy documentaire de votre établissement (EZproxy ou OpenAthens), pour accéder au texte intégral auquel il est abonné, même hors du campus.

Pour les étudiants, internes, doctorants et chercheurs de plus de 100 établissements français : universités (dont les 35 qui ont une faculté de médecine), écoles, organismes de recherche et bibliothèques. Votre établissement n'est pas dans la liste ? Ajoutez son proxy vous-même.

Outil non officiel, sans lien avec les établissements cités. Aucun logo d'établissement n'est utilisé.

CHOISISSEZ VOTRE ÉTABLISSEMENT
• recherche par nom, ville ou sigle, une seule fois : le choix est enregistré ;
• plusieurs établissements possibles, dans l'ordre de votre choix.

CE QUE VOUS POUVEZ COLLER
• un lien vers la page d'un article chez son éditeur : le proxy est ajouté devant ;
• un DOI, un lien PubMed ou un PMID : Passe-Partout retrouve l'article chez l'éditeur ;
• une bibliographie copiée d'un article ou d'un PDF, numérotée ou non, même sans DOI : après votre validation, chaque référence est retrouvée et affichée avec un niveau de confiance (sûr, à vérifier, introuvable) ; « Tout ouvrir » n'ouvre que les références sûres, 15 onglets au plus à la fois ;
• un lien qui passe déjà par le proxy d'un autre établissement : l'article est rouvert via le vôtre, jamais via un site que vous n'avez pas choisi.

L'ACCÈS LIBRE D'ABORD
Quand un article existe en accès libre, Passe-Partout le signale et l'ouvre sans passer par le proxy : pas de connexion inutile.

AU CLIC DROIT
• « Ouvrir via Passe-Partout » sur un lien, la page ou le texte sélectionné ;
• « Rouvrir avec… » un autre de vos établissements ;
• « Copier le lien sans proxy », pour partager un lien propre.

PLUSIEURS ÉTABLISSEMENTS
Si le proxy répond « site non autorisé », l'extension peut rouvrir l'article avec l'établissement suivant de votre liste (bascule automatique, avec votre accord). Un sélecteur, en haut de la fenêtre, permet de choisir celui qui sert en premier.

EXPORT
Cochez des articles de l'historique, puis copiez leurs identifiants ou exportez-les dans un fichier RIS, lu par les gestionnaires de références. Le lien exporté est toujours le lien propre, sans proxy.

MODE FANTÔME
Rien n'est enregistré, pas même l'historique, et les articles s'ouvrent dans une fenêtre de navigation privée. À activer dans les Réglages.

VIE PRIVÉE
Aucune donnée collectée : pas de compte, pas de statistiques, pas de publicité. Votre établissement, vos réglages et votre historique restent dans votre navigateur. Des identifiants d'articles (DOI, PMID) sont envoyés à des services publics de référencement d'articles, pour retrouver l'adresse du texte intégral et savoir s'il existe en accès libre ; le texte d'une référence sans DOI ne leur est envoyé qu'après votre validation. Passe-Partout ne voit jamais vos identifiants : vous vous connectez sur la page de votre établissement. Le bouton « Info » ouvre une page qui explique en détail comment fonctionne l'outil et ce que deviennent vos données.

Dev by Alex B
```

**Site Web officiel** : `https://passe-partout-ub.github.io/passe-partout/`
**URL d'assistance** : `https://github.com/passe-partout-ub/passe-partout/issues`

## Onglet « Privacy practices » (pratiques de confidentialité)

**Objectif unique** :

```
Ouvrir des articles scientifiques (liens d'éditeurs, DOI, PMID) via le proxy documentaire (EZproxy ou OpenAthens) des établissements choisis par l'utilisateur, et retrouver le lien d'origine d'un lien déjà proxifié.
```

**Justification des autorisations** :

| Autorisation | Justification à coller |
|--------------|------------------------|
| `contextMenus` | Ajoute les commandes du clic droit : ouvrir un lien, la page affichée ou le texte sélectionné via le proxy de l'établissement, « Rouvrir avec… » un autre établissement de l'utilisateur, et copier le lien sans proxy d'une page proxifiée. |
| `storage` | Enregistre sur l'ordinateur de l'utilisateur l'établissement choisi, les réglages (ordre des établissements, proxys personnalisés, mode fantôme) et l'historique des 100 derniers articles ouverts. En mode fantôme, seuls les réglages sont enregistrés. Ces données ne sont envoyées nulle part. |
| `activeTab` | Lit l'adresse de l'onglet affiché, uniquement après un clic de l'utilisateur sur l'extension ou sur une commande du clic droit, pour rouvrir cette page via le proxy ou copier son lien sans proxy. |
| `clipboardRead` | À l'ouverture de la fenêtre de l'extension, pré-remplit la zone de saisie avec le presse-papiers s'il contient un lien, un DOI ou un PMID, pour qu'il suffise d'appuyer sur Entrée. Le contenu n'est ni stocké ni transmis, à l'exception de l'identifiant d'article recherché. Une bibliographie sans identifiants n'est jamais pré-remplie. |
| `clipboardWrite` | Copie dans le presse-papiers ce que l'utilisateur demande : le lien sans proxy (commande du clic droit « Copier le lien sans proxy » ou bouton « Copier ») et les identifiants des articles cochés dans l'historique, pour les ajouter à un gestionnaire de références. |
| `scripting` | Deux usages, tous deux limités : (1) copier le lien sans proxy dans l'onglet où l'utilisateur a fait le clic droit (accès donné par activeTab), quand le service worker ne peut pas écrire dans le presse-papiers ; (2) installer, sur les seuls hôtes des proxys accordés par l'utilisateur, le script qui reconnaît la page « site non autorisé » pour la bascule automatique. |
| Autorisations d'hôte facultatives (`optional_host_permissions`) | La liste ne contient que les hôtes des proxys documentaires des établissements pris en charge (par exemple `*://*.ezproxy.univ-exemple.fr/*`). Rien n'est demandé à l'installation : l'extension demande l'accès aux seuls proxys des établissements que l'utilisateur choisit, au moment de ce choix, et l'utilisateur peut le refuser ou le retirer. Sur ces pages, un script lit le titre et le texte d'une demande d'accès pour reconnaître le message « site non autorisé » d'EZproxy, et rouvrir l'article avec l'établissement suivant ou proposer de l'ouvrir sans proxy. Ce texte est analysé localement et n'est transmis nulle part. |

Aucune autre autorisation : ni la fenêtre de navigation privée du mode fantôme, ni la recherche d'une version en accès libre n'en demandent.

**Code distant** : « Non, je n'utilise pas de code distant. » Tout le code JavaScript est dans le paquet ;
la liste des établissements est intégrée ; les seules requêtes réseau récupèrent des données (NCBI, doi.org, Crossref et,
quand l'adresse de contact de l'outil est renseignée, Unpaywall).

**Utilisation des données** (recommandation prudente) :

- cochez **Contenu du site Web** : le DOI ou le PMID d'un article collé ou sélectionné par l'utilisateur est envoyé à ces services, uniquement pour retrouver l'article et savoir s'il existe en accès libre ; le texte d'une référence sans DOI ne leur est envoyé qu'après une validation de l'utilisateur (le texte des pages d'erreur des proxys, lui, reste sur l'ordinateur) ;
- ne cochez rien d'autre ;
- cochez les trois certifications : les données ne sont pas vendues à des tiers, ne sont pas utilisées à des fins sans rapport avec l'objectif unique, ne servent pas à évaluer la solvabilité.

**URL des règles de confidentialité** : `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`

## Onglet « Distribution »

Les noms d'onglets et de champs peuvent apparaître en français ou en anglais selon la langue du tableau de bord.

- Paiement : **Gratuit**
- Visibilité : **Non répertoriée** (seules les personnes qui ont le lien peuvent installer l'extension)
- Régions : toutes

## Compte développeur

- **Nom de l'éditeur** (*Publisher name*) : `Alex B`.
- **Adresse de contact** : une adresse dédiée à l'outil, pas une adresse personnelle : elle est affichée sur la fiche publique.
