# Fiche Chrome Web Store : textes à copier-coller

Tout ce qu'il faut saisir dans le tableau de bord développeur du Chrome Web Store, pour la **version 1.5.0**.
Ce fichier ne contient qu'une version des textes, celle de la version en cours : à chaque mise à jour,
recollez la description et les justifications en entier.
La marche à suivre pas à pas est dans [PUBLICATION.md](../PUBLICATION.md).

Page publique de l'extension : https://chromewebstore.google.com/detail/kdicpjbhephpmpbnmnkkelglbidlmcjf

Aucun nom d'éditeur, de revue, d'établissement ni de logiciel tiers dans la description : une liste de noms fait refuser la fiche.

## Fichiers à envoyer

| Élément | Fichier |
|---------|---------|
| Paquet de l'extension | `dist/passe-partout-1.5.0.zip` (produit par `node scripts/build.mjs`) |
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

**Catégorie** : Outils · **Langues** : le paquet est en français (langue par défaut) et en anglais. Le tableau de bord propose
donc un sélecteur de langue en haut de la fiche : collez les textes français dans « Français », et les textes anglais
(plus bas) dans « English ». Le nom et le résumé sont repris du paquet dans les deux langues.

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
• le titre d'un article, seul, ou avec la revue, l'année ou l'auteur : après votre validation, Passe-Partout le cherche et dit s'il est sûr du résultat ;
• une bibliographie copiée d'un article ou d'un PDF, numérotée ou non, même sans DOI : après votre validation, chaque référence est retrouvée et affichée avec un niveau de confiance (sûr, à vérifier, introuvable) ; « Tout ouvrir » n'ouvre que les références sûres, 15 onglets au plus à la fois ;
• un lien qui passe déjà par le proxy d'un autre établissement : l'article est rouvert via le vôtre, jamais via un site que vous n'avez pas choisi.

SUR LA PAGE D'UN ARTICLE
Cliquez sur l'icône : la fenêtre affiche le titre de l'article et propose de rouvrir la page via votre établissement, d'ouvrir son PDF, ou de copier un lien propre.

L'ACCÈS LIBRE D'ABORD
Quand un article existe en accès libre, Passe-Partout le signale et l'ouvre sans passer par le proxy : pas de connexion inutile.

AU CLIC DROIT
• « Ouvrir via Passe-Partout » sur un lien, la page ou le texte sélectionné ;
• « Rouvrir avec… » un autre de vos établissements ;
• « Copier le lien sans proxy », pour partager un lien propre.

POUR UN COLLÈGUE
« Copier un lien Passe-Partout » : un lien vers un article, ou vers toute une liste, qui s'ouvrira via l'établissement de la personne qui le reçoit.

PLUSIEURS ÉTABLISSEMENTS
Si le proxy répond « site non autorisé », l'extension peut rouvrir l'article avec l'établissement suivant de votre liste (bascule automatique, avec votre accord). L'établissement qui a servi pour un site est retenu : les articles suivants de ce site partent d'abord vers lui. Un sélecteur, en haut de la fenêtre, permet de choisir celui qui sert en premier.

EXPORT
Cochez des articles de l'historique, puis copiez leurs identifiants ou exportez-les dans un fichier RIS, lu par les gestionnaires de références. Le lien exporté est toujours le lien propre, sans proxy.

MODE FANTÔME
Rien n'est enregistré, pas même l'historique, et les articles s'ouvrent dans une fenêtre de navigation privée. À activer dans les Réglages.

FRANÇAIS ET ANGLAIS
L'interface suit la langue de votre navigateur, et se change dans les Réglages.

VIE PRIVÉE
Aucune donnée collectée : pas de compte, pas de statistiques, pas de publicité. Votre établissement, vos réglages et votre historique restent dans votre navigateur. Des identifiants d'articles (DOI, PMID) sont envoyés à des services publics de référencement d'articles, pour retrouver l'adresse du texte intégral et savoir s'il existe en accès libre ; le texte d'une référence sans DOI, ou le titre d'un article, ne leur est envoyé qu'après votre validation. Sur la page d'un article, l'extension ne lit que le titre, le DOI, la revue, la date et l'adresse du PDF que la page annonce : rien d'autre n'est lu, et cette lecture n'envoie rien. Passe-Partout ne voit jamais vos identifiants : vous vous connectez sur la page de votre établissement. Le bouton « Info » ouvre une page qui explique en détail comment fonctionne l'outil et ce que deviennent vos données.

Dev by Alex B
```

**Résumé en anglais** (repris du paquet, 132 caractères maximum) :

```
Open your links, DOIs and PMIDs through your institution’s proxy (100+ in France). Unofficial tool.
```

**Description en anglais** (à coller dans la fiche « English ») :

```
Passe-Partout opens scientific articles through your institution's library proxy (EZproxy or OpenAthens), so that you get the full text it subscribes to, even off campus.

For students, residents, PhD students and researchers of more than 100 French institutions: universities (including the 35 with a medical school), schools, research organisations and libraries. Your institution is not in the list? Add its proxy yourself.

Unofficial tool, not affiliated with the institutions listed. No institution logo is used.

CHOOSE YOUR INSTITUTION
• search by name, city or acronym, once: your choice is saved;
• several institutions are possible, in the order you choose.

WHAT YOU CAN PASTE
• a link to the page of an article on its publisher's site: the proxy is added in front;
• a DOI, a PubMed link or a PMID: Passe-Partout finds the article on the publisher's site;
• the title of an article, alone or with the journal, the year or the author: after you confirm, Passe-Partout looks for it and says whether it is sure of the result;
• a reference list copied from an article or a PDF, numbered or not, even without DOIs: after you confirm, each reference is found and shown with a confidence level (sure, to check, not found); “Open all” only opens the references that are sure, 15 tabs at most at a time;
• a link that already goes through another institution's proxy: the article is reopened through yours, never through a site you did not choose.

ON THE PAGE OF AN ARTICLE
Click the icon: the window shows the title of the article and offers to reopen the page through your institution, to open its PDF, or to copy a clean link.

FREE ACCESS FIRST
When an article exists in open access, Passe-Partout says so and opens it without the proxy: no needless sign-in.

RIGHT-CLICK
• “Open via Passe-Partout” on a link, the page or the selected text;
• “Reopen with…” another of your institutions;
• “Copy the link without the proxy”, to share a clean link.

FOR A COLLEAGUE
“Copy a Passe-Partout link”: a link to an article, or to a whole list, that will open through the institution of whoever receives it.

SEVERAL INSTITUTIONS
If the proxy answers “site not authorised”, the extension can reopen the article with the next institution in your list (automatic fallback, with your consent). The institution that worked for a site is remembered: the next articles from that site go to it first. A selector at the top of the window lets you choose which one is used first.

EXPORT
Tick articles in the history, then copy their identifiers or export them to a RIS file, read by reference managers. The exported link is always the clean link, without the proxy.

GHOST MODE
Nothing is saved, not even the history, and articles open in a private window. Turn it on in Settings.

FRENCH AND ENGLISH
The interface follows your browser's language, and can be changed in Settings. The detailed help page is in French.

PRIVACY
No data collected: no account, no statistics, no advertising. Your institution, your settings and your history stay in your browser. Article identifiers (DOI, PMID) are sent to public article-indexing services, to find the address of the full text and whether a free version exists; the text of a reference without a DOI, or the title of an article, is only sent to them after you confirm. On the page of an article, the extension only reads the title, the DOI, the journal, the date and the PDF address that the page announces: nothing else is read, and reading them sends nothing. Passe-Partout never sees your credentials: you sign in on your institution's own page.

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
| `storage` | Enregistre sur l'ordinateur de l'utilisateur l'établissement choisi, les réglages (ordre des établissements, proxys personnalisés, langue de l'interface, mode fantôme), l'historique des 100 derniers articles ouverts et, pour qui a plusieurs établissements, la liste des sites d'éditeurs pour lesquels un autre établissement que le premier a servi (200 au plus). En mode fantôme, seuls les réglages sont enregistrés. Ces données ne sont envoyées nulle part. |
| `activeTab` | Donne accès à l'onglet affiché, uniquement après un clic de l'utilisateur sur l'extension ou sur une commande du clic droit. L'extension y lit son adresse, pour rouvrir cette page via le proxy ou copier son lien sans proxy. À l'ouverture de sa fenêtre, elle y lit aussi cinq balises que la page d'un article expose pour les moteurs de recherche académiques : le DOI, le titre, l'adresse du PDF, le nom de la revue et la date de publication. Rien d'autre n'est lu dans la page, et cette lecture n'envoie rien : ces informations servent à afficher le titre de l'article, à proposer les boutons « PDF », « Copier le lien propre » et « Copier un lien Passe-Partout », et à noter le titre et le DOI dans l'historique enregistré sur l'ordinateur. Ce DOI n'est envoyé à un service de référencement d'articles que si l'utilisateur exporte ensuite la notice de l'article. |
| `clipboardRead` | À l'ouverture de la fenêtre de l'extension, pré-remplit la zone de saisie avec le presse-papiers s'il contient un lien, un DOI ou un PMID, pour qu'il suffise d'appuyer sur Entrée. Le contenu n'est ni stocké ni transmis, à l'exception de l'identifiant d'article recherché. Une bibliographie sans identifiants, ou un titre, n'est jamais pré-rempli. |
| `clipboardWrite` | Copie dans le presse-papiers ce que l'utilisateur demande : le lien sans proxy (commande du clic droit « Copier le lien sans proxy » ou bouton « Copier »), le lien Passe-Partout d'un article ou d'une liste (à envoyer à un collègue) et les identifiants des articles cochés dans l'historique, pour les ajouter à un gestionnaire de références. |
| `scripting` | Trois usages, tous limités : (1) copier le lien sans proxy dans l'onglet où l'utilisateur a fait le clic droit (accès donné par activeTab), quand le service worker ne peut pas écrire dans le presse-papiers ; (2) à l'ouverture de la fenêtre de l'extension, lire dans l'onglet affiché (accès donné par activeTab) le contenu de cinq balises « citation_… » de la page d'un article (DOI, titre, adresse du PDF, revue, date) : la fonction injectée ne lit que ces balises, ne modifie pas la page et n'envoie rien ; (3) installer, sur les seuls hôtes des proxys accordés par l'utilisateur, le script qui reconnaît la page « site non autorisé » pour la bascule automatique. |
| Autorisations d'hôte facultatives (`optional_host_permissions`) | La liste ne contient que les hôtes des proxys documentaires des établissements pris en charge (par exemple `*://*.ezproxy.univ-exemple.fr/*`). Rien n'est demandé à l'installation : l'extension demande l'accès aux seuls proxys des établissements que l'utilisateur choisit, au moment de ce choix, et l'utilisateur peut le refuser ou le retirer. Sur ces pages, un script lit le titre et le texte d'une demande d'accès pour reconnaître le message « site non autorisé » d'EZproxy, et rouvrir l'article avec l'établissement suivant ou proposer de l'ouvrir sans proxy. Ce texte est analysé localement et n'est transmis nulle part. |

Aucune autre autorisation : ni la fenêtre de navigation privée du mode fantôme, ni la recherche d'une version en accès libre n'en demandent.

**Code distant** : « Non, je n'utilise pas de code distant. » Tout le code JavaScript est dans le paquet ;
la liste des établissements est intégrée ; les seules requêtes réseau récupèrent des données (NCBI, doi.org, Crossref et,
quand l'adresse de contact de l'outil est renseignée, Unpaywall).

**Utilisation des données** (recommandation prudente) :

- cochez **Contenu du site Web** : le DOI ou le PMID d'un article collé ou sélectionné par l'utilisateur est envoyé à ces services, uniquement pour retrouver l'article et savoir s'il existe en accès libre ; le texte d'une référence sans DOI, ou le titre d'un article, ne leur est envoyé qu'après une validation de l'utilisateur (le texte des pages d'erreur des proxys reste sur l'ordinateur ; des balises lues dans la page d'un article, seul le DOI peut leur être envoyé, si l'utilisateur exporte ensuite la notice de l'article) ;
- ne cochez rien d'autre ;
- cochez les trois certifications : les données ne sont pas vendues à des tiers, ne sont pas utilisées à des fins sans rapport avec l'objectif unique, ne servent pas à évaluer la solvabilité.

**URL des règles de confidentialité** : `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`
(la page porte un lien vers sa version anglaise, `privacy.html`)

## Onglet « Distribution »

Les noms d'onglets et de champs peuvent apparaître en français ou en anglais selon la langue du tableau de bord.

- Paiement : **Gratuit**
- Visibilité : **Non répertoriée** (seules les personnes qui ont le lien peuvent installer l'extension)
- Régions : toutes

## Compte développeur

- **Nom de l'éditeur** (*Publisher name*) : `Alex B`.
- **Adresse de contact** : une adresse dédiée à l'outil, pas une adresse personnelle : elle est affichée sur la fiche publique.
