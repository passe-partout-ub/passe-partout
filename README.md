# Passe-Partout

**Dev by Alex B** · Lien prêt à l'emploi pour l'Université de Bordeaux :
**https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux**

<img src="assets/icons/icon-128.png" alt="" width="64" align="right">

> **In English.** Passe-Partout opens scientific articles through your institution's library proxy (EZproxy or OpenAthens),
> so that you get the full text it subscribes to, even off campus. More than 100 French institutions are ready to use.
> Paste a link, a DOI, a PMID, the title of an article or a whole reference list, then press Enter.
> The interface exists in French and in English: it follows your browser's language and can be changed in Settings;
> https://passe-partout-ub.github.io/passe-partout/?lang=en opens it in English.
> [Privacy policy in English](https://passe-partout-ub.github.io/passe-partout/privacy.html).
> The rest of this page, the Info page and the phone help are in French. Unofficial tool, not affiliated with the institutions listed.

Passe-Partout ouvre vos articles scientifiques **via le proxy documentaire de votre établissement** (EZproxy ou OpenAthens),
pour accéder au texte intégral auquel il est abonné, même hors du campus. Plus de 100 établissements français sont prêts
à l'emploi : universités (dont les 35 qui ont une faculté de médecine), écoles, organismes de recherche et bibliothèques.

Collez un lien, un DOI, un PMID, le titre d'un article ou toute une liste de références, puis appuyez sur Entrée : l'article s'ouvre,
et vous vous connectez avec vos identifiants si nécessaire.

Comment ça marche, en détail : [page Info](https://passe-partout-ub.github.io/passe-partout/info.html),
aussi [en PDF](https://passe-partout-ub.github.io/passe-partout/Passe-Partout-info.pdf).

> **Outil non officiel, sans lien avec les établissements cités.** Les pastilles de couleur ne sont pas des logos.

Il existe en deux versions, avec la même petite fenêtre :

- l'**extension Chrome** ([Chrome Web Store](https://chromewebstore.google.com/detail/kdicpjbhephpmpbnmnkkelglbidlmcjf)), pour votre ordinateur :
  bouton dans la barre d'outils et commandes du clic droit ;
- la **version web**, https://passe-partout-ub.github.io/passe-partout/, pour les PC du labo ou de l'hôpital où l'on ne peut rien installer.

## Installer l'extension Chrome

1. Ouvrez la page de l'extension sur le Chrome Web Store :
   https://chromewebstore.google.com/detail/kdicpjbhephpmpbnmnkkelglbidlmcjf
2. Cliquez sur **Ajouter à Chrome**, puis **Ajouter l'extension**. Un onglet d'accueil s'ouvre pour choisir votre établissement.
3. Cliquez sur l'icône puzzle 🧩 à droite de la barre d'adresse, puis sur l'épingle à côté de **Passe-Partout**.

## Choisir votre établissement

Au premier lancement, l'écran **« Choisissez votre établissement »** s'affiche :

1. Cherchez par nom, ville ou sigle (« Lyon », « UB », « CNRS »…), sans vous soucier des accents ni des majuscules.
2. Cliquez sur votre établissement, puis sur **Valider**. L'Université de Bordeaux est en tête et déjà sélectionnée : ses usagers n'ont qu'à valider.
3. Le choix est enregistré : l'écran ne revient plus, même après un redémarrage. Pour changer, ouvrez l'onglet **Réglages**.

Un badge **« à vérifier »** signale un établissement dont l'adresse du proxy n'est pas encore confirmée.

**Lien prêt à l'emploi.** Ajoutez `?etab=<identifiant>` à l'adresse de la version web pour la régler d'avance, sans écran de choix,
par exemple https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux. C'est utile :
- en favori sur les PC qui effacent tout à la fermeture de session ;
- pour partager l'outil avec des collègues.

Plusieurs établissements : séparez-les par des virgules (`?etab=u-bordeaux,cnrs-insb`).

Un lien prêt à l'emploi ne remplace jamais des réglages déjà enregistrés. Si les vôtres sont différents, un bandeau
vous laisse le choix : **Ajouter** l'établissement du lien après les vôtres, **Remplacer mes réglages**, ou **Garder mes réglages**
(la question n'est alors plus posée pour ce lien).
Chaque établissement a son lien sur la page [Établissements pris en charge](https://passe-partout-ub.github.io/passe-partout/etablissements.html).

## Utiliser Passe-Partout

1. **Connectez-vous d'abord** : en bas de la fenêtre, cliquez sur votre établissement après « Se connecter », puis entrez
   vos identifiants sur sa page. Passe-Partout ne voit jamais vos identifiants.
2. Copiez un lien, un DOI ou un PMID, puis cliquez sur l'icône Passe-Partout : la zone est déjà remplie. Appuyez sur **Entrée**.
3. Pour plusieurs références à la fois (liste copiée d'un article ou d'un PDF), collez tout le bloc, puis cliquez sur **Tout ouvrir**.
   Les articles s'ouvrent par lots de 15 onglets au plus : pour une longue liste, le bouton devient « Ouvrir les 15 suivants ».

Passe-Partout reconnaît :
- les liens d'éditeurs (ScienceDirect, Wiley, Springer, AUA Journals, Nature, NEJM…) ;
- les DOI (`10.1111/bju.16637`, `doi:…`, `https://doi.org/…`) ;
- les liens PubMed et les PMID (`PMID: 39725555`, ou un nombre seul) ;
- une citation copiée de PubMed (bouton « Cite ») : son DOI, son PMID et son PMCID ne font qu'un seul article ;
- les liens Google Scholar et Google, dont il extrait la vraie adresse ;
- les références d'une bibliographie, **même sans DOI** (voir ci-dessous) ;
- le **titre d'un article**, seul ou avec la revue, l'année ou l'auteur (voir ci-dessous).

Avec l'extension, **sur la page d'un article**, cliquez sur l'icône : la fenêtre affiche le titre de l'article et propose
**Page actuelle via le proxy**, **PDF**, **Copier le lien propre** (le lien doi.org) et **Copier un lien Passe-Partout**.
Pour cela, elle lit dans la page cinq balises que les éditeurs posent pour Google Scholar (DOI, titre, adresse du PDF, revue, date),
et rien d'autre ; cette lecture n'envoie rien. « PDF » n'apparaît que si l'adresse annoncée est sur le même site que l'article.
L'article entre dans l'historique avec son titre et son DOI.

Avec l'extension, le **clic droit** propose aussi :
- « Ouvrir via Passe-Partout » sur un lien ;
- « Rouvrir cette page via Passe-Partout » ;
- « Ouvrir la sélection via Passe-Partout » ;
- « Rouvrir avec… » un autre de vos établissements ;
- « Copier le lien sans proxy », sur une page proxifiée.

L'onglet **Historique** garde vos 100 derniers articles, avec « Rouvrir », « Avec… », « Copier le lien propre » et
« Copier un lien Passe-Partout » (rien en mode fantôme).

Le bouton **Info**, en haut de la fenêtre, ouvre « Comment ça marche, en détail » : le PDF sur ordinateur, la page web sur téléphone.

### Envoyer un article à un collègue

**Copier un lien Passe-Partout**, sur chaque article (résultat, historique, page en cours dans l'extension), copie un lien vers la
version web qui désigne l'article par son DOI (sinon son PMID, sinon son lien d'origine), par exemple
`https://passe-partout-ub.github.io/passe-partout/?url=10.1111/bju.16637`. Votre collègue l'ouvre : l'article passe par **son**
établissement à lui (à sa première visite, il choisit le sien). Le lien ne contient ni votre établissement, ni lien proxifié,
ni paramètre de suivi.

Pour plusieurs articles : **Copier un lien vers cette liste**, sous une liste de résultats, ou dans l'historique après avoir coché
des articles. Un lien ne dépasse pas 1 800 caractères, soit plusieurs dizaines d'articles : au-delà, Passe-Partout le dit et
propose de s'en tenir aux premiers.

### Favori « Via ma fac » (sans rien installer)

Sur un ordinateur où l'on ne peut pas installer l'extension (hôpital, bibliothèque), la version web propose un favori qui fait
la même chose que « Rouvrir cette page via Passe-Partout » :

1. ouvrez la version web, onglet **Réglages**, rubrique **Favori « Via ma fac »** ;
2. glissez le bouton **Via ma fac** dans la barre de favoris du navigateur ;
3. sur la page d'un article, cliquez sur ce favori : la page se rouvre via le proxy de votre premier établissement.

Sur téléphone, « Copier le code » permet de créer le favori à la main (nouveau favori, puis le code à la place de l'adresse).
Le favori ne lit que l'adresse de la page et ne fait qu'y ajouter celle du proxy. Il vaut pour l'établissement en tête de vos
réglages : refaites-le si vous en changez. Quelques sites refusent ce type de favori ; collez alors leur adresse dans Passe-Partout.

### L'accès libre d'abord

Un article en accès libre n'a pas besoin du proxy : y passer coûte une connexion inutile, et parfois une page « site non autorisé ».

- Les sites gratuits s'ouvrent sans proxy : PubMed Central, les archives ouvertes (HAL, Zenodo, arXiv, bioRxiv, medRxiv) et une courte
  liste d'éditeurs dont toutes les revues sont en accès libre. La ligne indique alors « Accès libre : sans proxy ».
- Quand PubMed signale une version libre dans PubMed Central, la ligne propose le bouton **Accès libre (PMC)**, à côté de « Ouvrir »
  (qui passe toujours par le proxy). Le bouton est aussi dans l'historique. Il n'apparaît pas tant qu'un embargo court.
- Quand l'adresse de contact de l'outil est renseignée (`CONTACT_EMAIL`), le DOI est aussi demandé à Unpaywall. Si la version publiée
  est libre, « Ouvrir » l'ouvre sans proxy et « Via le proxy » reste proposé ; si seul un manuscrit est déposé dans une archive,
  le bouton **Version libre** s'ajoute. La recherche ne retarde jamais l'ouverture.

### Mode fantôme

Pour ne rien laisser derrière vous (PC partagé, recherche confidentielle) : **Réglages** → **Mode fantôme**.

- À l'activation, une confirmation, puis l'historique et les sites mémorisés sont **effacés définitivement**. Une pastille « Mode fantôme » reste en haut de la fenêtre.
- Ensuite, **rien n'est enregistré** : ni historique, ni site mémorisé, ni texte collé, ni résultats. Seuls restent votre établissement et vos réglages.
  Pas de mesure d'audience non plus.
- **Extension** : les articles s'ouvrent dans une **fenêtre de navigation privée** ; connectez-vous à votre établissement dans cette fenêtre.
  Pour que la bascule automatique y marche, autorisez l'extension en navigation privée (le bouton est dans les Réglages).
  Si la navigation privée est interdite sur l'ordinateur, Passe-Partout le signale et propose d'ouvrir normalement.
- **Version web** : elle ne peut pas imposer la navigation privée. Ouvrez-la vous-même dans une fenêtre privée (Ctrl+Maj+N),
  avec votre lien prêt à l'emploi.
- À la désactivation, l'historique repart de zéro.

### Chercher un article par son titre

Vous n'avez que le titre (une diapositive, un message, un cours) ? Collez-le. Quand le texte ne contient ni lien, ni DOI, ni PMID
et qu'il ressemble à un titre (un seul paragraphe d'au moins quatre mots), Passe-Partout propose **Chercher ce titre**.

- Le titre peut être seul, ou suivi de la revue et de l'année, ou précédé des auteurs
  (« The Financial Burden of Localized and Metastatic Bladder Cancer Eur Urol 2025 »).
- Dans une phrase, mettez-le entre guillemets (« … » ou "…") : seul ce passage est cherché.
- La recherche se fait dans **PubMed**, puis, à défaut, dans **Crossref**. Le résultat affiche le titre et la revue trouvés, avec les
  niveaux de confiance et les boutons des références sans DOI (ci-dessous) : **Sûr** si le titre est le même ; **À vérifier**
  s'il ressemble seulement, ou si plusieurs articles portent ce titre (précisez alors la revue et l'année) ; **Introuvable** sinon.
- **Entrée** lance la recherche, et n'ouvre directement l'article que s'il est « sûr ».

Rien n'est envoyé tant que vous n'avez pas cliqué sur « Chercher ce titre » ou appuyé sur Entrée, et un titre n'est jamais repris
du presse-papiers. Le texte (ou le seul passage entre guillemets) est alors envoyé à PubMed (NCBI) et à Crossref.

### Références sans DOI (bibliographie collée)

Collez la bibliographie d'un article ou d'un PDF, même avec des lignes coupées. Elle peut être numérotée
(« 1. », « [1] », « 1) », ou « 1 Auteur » comme dans BJU International et le Lancet) ou non (une référence par ligne
ou par paragraphe), dans les styles Vancouver, APA ou Harvard :

- les références qui contiennent un DOI, un PMID ou un lien s'ouvrent comme d'habitude ;
- les autres attendent votre validation : appuyez sur **Entrée**, ou cliquez sur **Chercher les N références**
  (ou sur « Chercher », ligne par ligne). Passe-Partout cherche alors l'article dans **PubMed**, puis, à défaut,
  dans **Crossref**, et compare l'année, la première page, le volume, le premier auteur et la revue.

Chaque référence affiche le titre et la revue trouvés, avec un niveau de confiance :

| Niveau | Signification |
| --- | --- |
| **Sûr** | tout concorde : la référence s'ouvre avec « Tout ouvrir » |
| **À vérifier** | une partie seulement concorde : comparez le titre, puis cliquez sur « Ouvrir » |
| **Introuvable** | aucun article ne correspond |

Boutons : **Ouvrir**, **Ce n'est pas ça** (article suivant proposé) et **Chercher sur PubMed**.
« Tout ouvrir » n'ouvre que les références sûres.

Rien n'est perdu en silence : ce qui n'est ni un identifiant ni une référence lisible apparaît sous la liste
(« 2 lignes non reconnues »), avec le bouton **Chercher sur PubMed**.

Le texte des références sans DOI est envoyé à PubMed (NCBI) et à Crossref, seulement après cette validation
(avec l'extension, « Ouvrir la sélection via Passe-Partout » en tient lieu). Tant que vous n'avez pas validé, rien ne part :
ne validez pas la recherche d'un texte confidentiel.

### Exporter vers Zotero

Dans l'onglet **Historique**, cochez des articles (ou **Tout sélectionner**), puis :

- **Copier les identifiants pour Zotero** : le DOI de chaque article (sinon son PMID), un par ligne.
  Dans Zotero, cliquez sur la baguette magique (« Ajouter un document par son identifiant »), collez, puis validez.
- **Exporter en RIS** : un fichier `.ris` avec les notices complètes (auteurs, titre, revue, année, volume, numéro, pages, DOI)
  et le lien propre, sans proxy. Dans Zotero : **Fichier › Importer…**, puis choisissez le fichier.
  Le format RIS est lu aussi par EndNote, Mendeley et la plupart des gestionnaires de références.
  Un article sans DOI ni PMID est exporté comme page web, avec son lien.

## Langue de l'interface

L'interface existe en **français** et en **anglais**. Elle suit la langue de votre navigateur : français si elle commence par « fr »,
anglais pour toutes les autres. Pour en changer : **Réglages** → **Langue** ; le choix est enregistré avec vos réglages.
Un lien prêt à l'emploi peut la fixer : ajoutez `?lang=en` (ou `?lang=fr`), par exemple
https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux&lang=en pour un collègue non francophone.
Les noms des établissements ne sont pas traduits. La politique de confidentialité existe en anglais
([privacy.html](https://passe-partout-ub.github.io/passe-partout/privacy.html)) ; la page Info et l'aide pour téléphone restent en français.

## Plusieurs établissements

Vous pouvez dépendre de plusieurs établissements, par exemple votre université et un organisme de recherche.

- **Ajouter.** Dans **Réglages**, ouvrez **Ajouter un établissement**.
- **Ordre de priorité.** Un article s'ouvre toujours d'abord avec le **premier** de la liste. Changez l'ordre en faisant glisser les lignes, ou avec les flèches ↑ ↓.
- **Sélecteur.** Dans la fenêtre, la pastille en haut à droite indique l'établissement utilisé en premier. Cliquez dessus pour en choisir un autre de votre liste : il passe en tête.
- **« Avec… ».** Ce bouton, à côté de « Ouvrir », dans la liste des résultats et dans l'historique, ouvre l'article avec un autre établissement.
- **Sites mémorisés.** L'établissement que vous choisissez ainsi (ou avec « Rouvrir avec… », « Essayer avec le proxy suivant »), ou vers
  lequel la bascule automatique vient de passer, est retenu pour le site de l'article : ses articles suivants partent d'abord vers lui,
  et la ligne l'indique (« via INSB, mémorisé pour ce site »). Un message le dit (« C'est noté : les articles de nature.com s'ouvriront
  d'abord via INSB »), avec **Annuler** ; dans l'extension, il s'affiche à la prochaine ouverture de la fenêtre, qui se ferme en ouvrant
  l'article. La liste est dans **Réglages** → **Sites mémorisés** (« Oublier », « Tout oublier ») : 200 sites au plus, sur cet ordinateur
  seulement, à part des réglages. Retirer un établissement efface ses lignes ; le mode fantôme efface tout et ne retient rien.
- **Bascule automatique (extension seulement).** Quand le proxy affiche « site non autorisé », l'extension rouvre l'article avec l'établissement suivant et l'indique en haut de la page (par exemple « Non couvert par UB → essai via INSB »). Elle fait un seul tour de la liste, puis affiche « Aucun de vos établissements ne couvre ce site », avec un bouton « Ouvrir sans proxy » au cas où l'article serait en accès libre. Chrome vous demande d'abord l'autorisation de lire les pages d'erreur de vos proxys, et seulement celles-là.
- **Quand l'éditeur demande de payer.** Passe-Partout ne peut pas le détecter. Cliquez sur l'icône, puis sur **Essayer avec le proxy suivant**, ou faites un clic droit puis **Rouvrir avec…**.
- **Une connexion par établissement.** La première fois, identifiez-vous sur la page de chaque établissement.

## Utiliser la version web

Ouvrez https://passe-partout-ub.github.io/passe-partout/ dans Chrome ou Edge, ou directement votre lien prêt à l'emploi.

- **Sur un PC où l'on ne peut rien installer** : mettez la page en favori (Ctrl+D), de préférence avec `?etab=…`.
- **L'installer comme application**, avec son icône dans la barre des tâches :
  1. cliquez sur l'icône **Installer** à droite de la barre d'adresse, ou sur « Installer comme application » en bas de la fenêtre ;
  2. l'application s'ouvre en petite fenêtre ; le lien **Petite fenêtre**, en bas, remet cette taille à tout moment ;
  3. pour la garder dans la barre des tâches : clic droit sur son icône, puis **Épingler à la barre des tâches**.
- La première fois, Chrome demande d'**autoriser l'accès au presse-papiers** : acceptez, pour que la zone se remplisse toute seule.
- La version web n'a pas de bascule automatique : utilisez **Avec…**.

### Autoriser les pop-ups pour « Tout ouvrir »

Une page web ne peut ouvrir qu'un onglet par clic. Pour que « Tout ouvrir » ouvre toute la liste :

1. cliquez une première fois sur **Tout ouvrir** : Chrome bloque les onglets suivants et affiche une petite icône (fenêtre barrée)
   à droite de la barre d'adresse ;
2. cliquez sur cette icône, choisissez **Toujours autoriser les pop-ups et les redirections de https://passe-partout-ub.github.io**, puis **OK** ;
3. cliquez à nouveau sur **Tout ouvrir**.

Autre méthode : collez `chrome://settings/content/popups` dans la barre d'adresse, puis ajoutez `https://passe-partout-ub.github.io`
dans « Autorisés à envoyer des pop-ups et à utiliser des redirections ».

## Sur téléphone (Android, iPhone)

La version web s'installe sur l'écran d'accueil du téléphone, comme une application. Elle est adaptée aux petits écrans :
une liste de références s'affiche avec un bouton « Ouvrir » par article, car un téléphone n'ouvre qu'un onglet à la fois.
Aide illustrée : [Passe-Partout sur téléphone](https://passe-partout-ub.github.io/passe-partout/telephone.html).

### Installer sur l'écran d'accueil

- **Android** : ouvrez https://passe-partout-ub.github.io/passe-partout/ (ou votre lien `?etab=…`) dans **Chrome**.
  Touchez le menu **⋮**, puis **Installer l'application** (ou **Ajouter à l'écran d'accueil**, puis **Installer**).
- **iPhone** : ouvrez la même adresse dans **Safari**, touchez **Partager** (carré avec une flèche), puis **Sur l'écran d'accueil**, puis **Ajouter**.
  Sur iPhone, l'application de l'écran d'accueil et Safari gardent chacun leurs réglages : choisissez votre établissement dans les deux,
  ou utilisez un lien prêt à l'emploi.

### Ouvrir un lien partagé

**Android** : une fois l'application installée, **Passe-Partout apparaît dans le menu Partager**.
Depuis Chrome, Gmail, WhatsApp… :
1. touchez **Partager**, puis **Passe-Partout** ;
2. s'il n'y a qu'un article, il s'ouvre directement via le proxy ; s'il y en a plusieurs, la liste s'affiche.

**iPhone** : iOS ne laisse pas les applications web apparaître dans le menu Partager. Créez une fois le **raccourci Apple « Passe-Partout »** :

1. Ouvrez l'application **Raccourcis**, puis touchez **+**.
2. Touchez le nom du raccourci, en haut, puis **Renommer** : « Passe-Partout ».
3. Touchez **ⓘ** (en bas), activez **Afficher dans la feuille de partage**, puis **OK**. Une première ligne apparaît : « Recevoir *Tout* depuis *Feuille de partage* ».
   - Touchez *Tout* et ne gardez que **URL** et **Texte**.
   - Si l'option « S'il n'y a pas d'entrée » est proposée, choisissez **Obtenir le presse-papiers**.
4. Ajoutez l'action **Encoder l'URL** (cherchez « encoder » ; en anglais *URL Encode*). Elle doit encoder l'**Entrée du raccourci**.
5. Ajoutez l'action **Texte** et tapez `https://passe-partout-ub.github.io/passe-partout/?url=`, puis insérez juste après `url=` la variable **Texte encodé** (le résultat de l'étape 4).
6. Ajoutez l'action **Ouvrir les URL** : elle ouvre le **Texte** de l'étape 5.
7. Touchez **OK**.

Ensuite, dans Safari, Mail, WhatsApp… : **Partager**, puis **Passe-Partout** (faites défiler les actions au besoin, ou « Modifier les actions » pour l'épingler).
Astuce : pour ne jamais revoir l'écran de choix, écrivez à l'étape 5 `https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux&url=`,
en remplaçant `u-bordeaux` par l'identifiant de votre établissement.

### Lien direct

La version web accepte un lien, un DOI ou un PMID dans son adresse, encodé : `?url=…`. Elle accepte aussi `?text=` et `?title=`, comme pour un partage,
en plus de `?etab=`. Par exemple : https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux&url=10.1111%2Fbju.16637.
Le contenu est traité comme s'il avait été collé : un seul article s'ouvre directement, plusieurs s'affichent en liste.

## Ajouter un proxy personnalisé

Votre établissement n'est pas dans la liste ? Dans l'écran de choix ou dans **Réglages**, ouvrez **Mon établissement n'est pas dans la liste** :

- **Nom** : par exemple « Université d'Exemple » ;
- **Modèle d'URL** : l'adresse du proxy, avec `{url}` à la place de l'adresse de l'article, toujours à la fin
  (`https://ezproxy.univ-exemple.fr/login?url={url}`), ou `{qurl}` si le proxy attend une adresse encodée.
  On la trouve sur le site de la bibliothèque (rubrique « accès à distance ») ;
- **Suffixe d'hôte** : le nom du serveur proxy (`ezproxy.univ-exemple.fr`), qui sert à reconnaître et nettoyer les liens déjà proxifiés ;
- **Page de connexion** (facultatif).

## Proposer un établissement ou signaler une erreur

- **Proposer un établissement** : lien dans l'écran de choix et dans les Réglages, ou
  [formulaire sur GitHub](https://github.com/passe-partout-ub/passe-partout/issues/new?template=proposer-etablissement.yml).
- **Signaler une erreur** : dans les Réglages, lien « Signaler une erreur » sous chaque établissement (le formulaire est pré-rempli).
  Il demande un compte GitHub. Quand l'adresse de contact de l'outil est renseignée (`CONTACT_EMAIL`), un lien « ou par e-mail »
  s'ajoute à côté, ainsi qu'à côté de « Proposer cet établissement » : il ouvre votre messagerie sur un message déjà rempli
  (établissement, version, navigateur), que vous relisez avant de l'envoyer.
- Pour corriger la liste vous-même : voir [CONTRIBUTING.md](CONTRIBUTING.md).

## FAQ

**Une page du proxy dit « site non autorisé » (ou *URL not configured*, *Host needed*…).**
Votre établissement n'est pas abonné à cette ressource. Avec plusieurs établissements, l'extension essaie automatiquement le suivant.
Sinon, cherchez l'article dans le catalogue de votre bibliothèque (à Bordeaux : **Babord+**, le champ de recherche de
https://bibliotheques.u-bordeaux.fr), ou, s'il est en accès libre, ouvrez-le avec le bouton **Sans proxy**
(avec l'extension, le bandeau affiché sur la page du proxy propose aussi « Ouvrir sans proxy »).

**Chaque onglet me demande de me connecter.**
Connectez-vous d'abord avec « Se connecter », en bas de la fenêtre, puis relancez « Tout ouvrir ».

**« Tout ouvrir » n'ouvre qu'un seul onglet (version web).**
Autorisez les pop-ups pour le site (voir plus haut), ou utilisez l'extension.

**Un PMID ouvre la page PubMed au lieu de l'article.**
PubMed ne connaît pas de lien vers l'éditeur pour cet article (fréquent pour les articles anciens). Faites un clic droit sur
les liens « Full text » de la page PubMed, puis « Ouvrir via Passe-Partout ».

**Le DOI est « introuvable ».**
Vérifiez-le : un DOI copié depuis un PDF peut être coupé ou contenir un caractère en trop.

**Une référence est « à vérifier » ou « introuvable ».**
La référence est incomplète, abrégée autrement, ou l'article n'est pas indexé. Comparez le titre trouvé, cliquez sur
« Ce n'est pas ça » pour voir l'article suivant, ou sur « Chercher sur PubMed ». Les références au style Vancouver
(« Auteur AB, … Titre. Revue. Année;Volume(Numéro):Pages. ») sont les mieux reconnues.

**Le lien que j'ai envoyé à un collègue ne marche pas chez lui.**
Vous avez sans doute envoyé un lien proxifié : il passe par votre établissement et demande vos identifiants.
Envoyez plutôt un **lien Passe-Partout** (« Copier un lien Passe-Partout ») : il s'ouvre via l'établissement de votre collègue.
Ou le **lien propre** : clic droit « Copier le lien sans proxy », ou « Copier le lien propre » dans la fenêtre ou l'historique.
Si votre collègue utilise Passe-Partout, il peut aussi coller votre lien tel quel : l'article est rouvert via son établissement à lui.

**J'ai collé un lien qui passe par le proxy d'un autre établissement.**
Passe-Partout ne l'ouvre jamais tel quel. Il retrouve l'article et l'ouvre via votre établissement
(« Lien d'un autre établissement : rouvert via UB »). S'il ne retrouve pas l'article, rien ne s'ouvre tout seul :
la ligne indique par quel site passe le lien, avec un bouton « Ouvrir quand même ».
Vous ne saisissez donc vos identifiants que sur la page de connexion de votre établissement.

**Mon établissement a disparu après la fermeture de session (PC de l'hôpital).**
Ce PC efface les données du navigateur. Mettez en favori votre **lien prêt à l'emploi** (`?etab=…`) : il règle l'outil à chaque ouverture.

**Passe-Partout voit-il mes identifiants ou ce que je lis ?**
Non. Vous vous connectez sur la page de votre établissement. Votre établissement, vos réglages et votre historique restent sur votre ordinateur.
Les DOI et PMID sont envoyés à PubMed (NCBI), doi.org et Crossref ; le texte d'une référence sans DOI, ou d'un titre, que vous faites
chercher est envoyé à PubMed et à Crossref pour retrouver l'article. Quand l'adresse de contact de l'outil est renseignée, le DOI est aussi envoyé à
Unpaywall, pour savoir si l'article existe en accès libre. Cette adresse, que demandent Crossref et Unpaywall, est celle de Passe-Partout,
jamais la vôtre. Détails :
[politique de confidentialité](https://passe-partout-ub.github.io/passe-partout/confidentialite.html).

**Y a-t-il des statistiques ?**
- L'**extension** n'en a aucune.
- La **version web** compte ses visites de façon anonyme et sans cookie, avec GoatCounter. Elle envoie trois choses : une visite (toujours le même chemin « / »), l'établissement principal à chaque visite (« etab/<identifiant> », ou « etab/perso » pour un proxy personnalisé) et « article-ouvert » à chaque ouverture.
- Pour ne pas être compté : **Réglages** → « Mesure d'audience » → décochez « Compter mes visites ». Plus rien n'est envoyé depuis ce navigateur.
- Elle n'envoie jamais d'adresse d'article, de DOI, de PMID, de paramètre d'URL ni de texte collé.
- Rien n'est compté si votre navigateur demande de ne pas être suivi, ni en mode fantôme, et un bloqueur de publicité ne gêne en rien l'outil.

**Ça marche avec Edge, Firefox ou Safari ?**
- **Edge** : la version web fonctionne, et Edge peut installer l'extension depuis le Chrome Web Store (« autoriser les extensions provenant d'autres stores »).
- **Firefox** : la version web fonctionne, mais sans remplir la zone toute seule (collez avec Ctrl+V).
- **Safari** : une version de l'extension est prévue plus tard.

## Pour les développeurs

HTML, CSS et JavaScript (modules ES) sans dépendance ni framework. Node.js 22 ou plus sert seulement aux tests et au build.

```
src/core/       logique pure, sans DOM : reconnaissance, proxys, nettoyage, bascule, résolution PMID/DOI,
                bibliographies sans DOI, recherche par titre, historique, export RIS, réglages
src/core/data/  proxys-france.json : la liste des établissements (voir CONTRIBUTING.md)
src/core/i18n/  textes de l'interface : fr.js et en.js (mêmes clés), t(clé, valeurs) ; aucun texte en dur ailleurs
src/ui/         interface commune (popup, onglet d'accueil de l'extension, version web)
src/extension/  manifeste MV3, service worker (clic droit, bascule), script de détection, adaptateur
src/web/        page web, adaptateur navigateur, manifeste PWA, service worker, confidentialité
scripts/        build, serveur local, vérification des proxys, liste des établissements, icônes et captures
tests/          tests unitaires (hors ligne), de bout en bout (Chrome sans interface, réseau simulé)
                et d'intégration (NCBI, ECitMatch, doi.org, Crossref)
docs/           version web construite, publiée par GitHub Pages (branche main, dossier /docs)
store/          fiche et visuels du Chrome Web Store
```

```powershell
node scripts\build.mjs                                          # docs/, dist/extension/, zip du Store, liste du README
node --test "tests/unit/*.test.js"                              # tests unitaires
node --test --test-concurrency=1 "tests/e2e/*.test.js"          # tests de bout en bout (après le build ; Chrome requis)
node --test --test-concurrency=1 "tests/integration/*.test.js"  # tests d'intégration (Internet)
node scripts\serve.mjs                                          # version web sur http://localhost:8080
node scripts\verifier-proxys.mjs                                # les proxys répondent-ils ? (rapport docs/etat-des-proxys.md)
node scripts\verifier-proxys.mjs --https                        # idem, et passe en https les proxys qui le permettent
node scripts\screenshots.mjs                                    # visuels du Store (après un build)
```

Mesure d'audience de la version web : code du site GoatCounter dans `src/web/stats.js` (`GOATCOUNTER_CODE` = `passe-partout-ub`, vide = désactivée).
Si vous le changez, mettez à jour la CSP de `src/web/index.html` (`connect-src`) : un test le vérifie.
Mode fantôme : tout ce qui s'enregistre passe par `src/core/storage.js` (`createStore`), qui n'écrit rien d'autre que l'état du mode et les réglages ;
une nouvelle donnée d'activité s'ajoute à `ACTIVITY_KEYS` pour être effacée à l'activation (aujourd'hui : l'historique et les sites mémorisés). `stats.setGhost(true)` coupe la mesure d'audience.
Elle n'existe pas dans l'extension : le build refuse de produire un zip qui contiendrait une trace de GoatCounter, et un test relit le zip.
Lancez donc le build avant les tests unitaires.

Tests de bout en bout (`tests/e2e/`) : ils pilotent la version web construite (`docs/`) et l'extension non empaquetée
(`dist/extension/`) dans Chrome sans interface, avec `scripts/lib/chrome.mjs` (aucune dépendance). Les clics et la touche Entrée
sont de vrais événements ; les API sont simulées (`tests/e2e/mocks.js`) et aucun nom de domaine extérieur n'est résolu :
rien ne sort de l'ordinateur. Sans Chrome, ils sont sautés (`CHROME_PATH` indique son chemin si besoin).

Check-list de tests manuels : [TESTS.md](TESTS.md). Publication sur le Store : [PUBLICATION.md](PUBLICATION.md).
Contribuer : [CONTRIBUTING.md](CONTRIBUTING.md). Licence : [MIT](LICENSE) © 2026 Alex B.

## Établissements pris en charge

<!-- etablissements:debut -->

118 établissements (liste du 2026-12-06). « à vérifier » : adresse du proxy non confirmée.

<details><summary><strong>Universités avec faculté de médecine</strong> (35)</summary>

- **UB** — Université de Bordeaux (Bordeaux) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux)
- **AMU** — Aix-Marseille Université (Marseille) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=amu)
- Nantes Université (Nantes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=nantes)
- **SU** — Sorbonne Université (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=sorbonne)
- **UBE** — Université Bourgogne Europe (ex-Université de Bourgogne) (Dijon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ube)
- Université Catholique de Lille (Lille) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-catholille)
- **UCBL** — Université Claude Bernard Lyon 1 (Lyon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=lyon1)
- **UCA** — Université Clermont Auvergne (Clermont-Ferrand) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uca-clermont)
- Université Côte d'Azur (Nice) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-cotedazur)
- **UA** — Université d'Angers (Angers) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-angers)
- Université d'Orléans (Orléans) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-orleans)
- **UBO** — Université de Bretagne Occidentale (Brest) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ubo)
- **Unicaen** — Université de Caen Normandie (Caen) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=unicaen)
- Université de La Réunion (Saint-Denis (La Réunion)) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-reunion)
- Université de Lille (Lille) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-lille)
- **Unilim** — Université de Limoges (Limoges) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=unilim)
- **UL** — Université de Lorraine (Nancy / Metz) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-lorraine)
- **UM** — Université de Montpellier (Montpellier / Nîmes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=umontpellier)
- **UPJV** — Université de Picardie Jules Verne (Amiens) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=upjv)
- Université de Poitiers (Poitiers) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-poitiers)
- **URCA** — Université de Reims Champagne-Ardenne (Reims) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=urca)
- Université de Rennes (Rennes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-rennes)
- Université de Rouen Normandie (Rouen) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-rouen)
- **Unistra** — Université de Strasbourg (Strasbourg) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=unistra)
- **UT** — Université de Toulouse (ex-Toulouse III Paul Sabatier) (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-toulouse)
- Université de Tours (Tours) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-tours)
- **UVSQ** — Université de Versailles Saint-Quentin-en-Yvelines (Versailles / Montigny) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uvsq)
- Université des Antilles (Pointe-à-Pitre / Fort-de-France · OpenAthens) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-antilles)
- **UGA** — Université Grenoble Alpes (Grenoble) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uga)
- **UJM** — Université Jean Monnet Saint-Étienne (Saint-Étienne) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ujm)
- **UMLP** — Université Marie et Louis Pasteur (ex-Franche-Comté) (Besançon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=umlp)
- Université Paris Cité (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=u-paris)
- **UPEC** — Université Paris-Est Créteil (Créteil) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=upec)
- **UPSaclay** — Université Paris-Saclay (Orsay / Le Kremlin-Bicêtre) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=paris-saclay)
- **USPN** — Université Sorbonne Paris Nord (Bobigny / Villetaneuse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uspn)

</details>

<details><summary><strong>Autres universités</strong> (38)</summary>

- Avignon Université (Avignon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-avignon)
- **CYU** — CY Cergy Paris Université (Cergy) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cyu)
- INU Champollion (Albi) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=champollion)
- La Rochelle Université (La Rochelle) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-lr)
- Le Mans Université (Le Mans) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-lemans)
- **UBM** — Université Bordeaux Montaigne (Bordeaux) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux-montaigne)
- **UBS** — Université Bretagne Sud (Lorient / Vannes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-ubs)
- **UCO** — Université Catholique de l'Ouest (Angers) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uco)
- Université d'Artois (Arras) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-artois)
- **UEVE** — Université d'Évry Paris-Saclay (Évry) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-evry)
- **UHA** — Université de Haute-Alsace (Mulhouse / Colmar) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uha)
- **UNC** — Université de la Nouvelle-Calédonie (Nouméa) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-nc)
- **UPF** — Université de la Polynésie française (Papeete) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=upf)
- **Unîmes** — Université de Nîmes (Nîmes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=unimes)
- **UPPA** — Université de Pau et des Pays de l'Adour (Pau) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-pau)
- **UPVD** — Université de Perpignan Via Domitia (Perpignan) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-perp)
- **UTBM** — Université de technologie de Belfort-Montbéliard (Belfort) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=utbm)
- **UTC** — Université de technologie de Compiègne (Compiègne) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=utc)
- **UTT** — Université de technologie de Troyes (Troyes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=utt)
- **UTTOP** — Université de technologie Tarbes Occitanie Pyrénées (Tarbes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uttop)
- **UTLN** — Université de Toulon (Toulon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-tln)
- **ULCO** — Université du Littoral Côte d'Opale (Dunkerque / Calais / Boulogne) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-littoral)
- **UGE** — Université Gustave Eiffel (Marne-la-Vallée) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-eiffel)
- Université Jean Moulin Lyon 3 (Lyon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=lyon3)
- **ULHN** — Université Le Havre Normandie (Le Havre) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-lehavre)
- Université Lumière Lyon 2 (Lyon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=lyon2)
- Université Paris 1 Panthéon-Sorbonne (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=paris1)
- Université Paris 8 (Saint-Denis) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=paris8)
- Université Paris Nanterre (Nanterre) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=parisnanterre)
- Université Paris-Panthéon-Assas (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=paris2)
- **UPVM** — Université Paul-Valéry Montpellier 3 (Montpellier) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-montp3)
- **UPHF** — Université Polytechnique Hauts-de-France (Valenciennes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=uphf)
- **PSL** — Université PSL (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=psl)
- Université Rennes 2 (Rennes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=rennes2)
- **USMB** — Université Savoie Mont Blanc (Chambéry / Annecy) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=univ-smb)
- Université Sorbonne Nouvelle (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=paris3)
- **UT Capitole** — Université Toulouse Capitole (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ut-capitole)
- **UT2J** — Université Toulouse Jean Jaurès (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ut2j)

</details>

<details><summary><strong>Écoles</strong> (30)</summary>

- Arts et Métiers (ENSAM) (Paris et régions) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ensam)
- **Cnam** — Conservatoire national des arts et métiers (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnam)
- **ECL** — École Centrale de Lyon (Lyon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ec-lyon)
- **ENAC** — École nationale de l'aviation civile (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=enac)
- **ENPC** — École nationale des ponts et chaussées (Champs-sur-Marne) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=enpc)
- École nationale supérieure d'architecture de Toulouse (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ensa-toulouse)
- **ENS** — École normale supérieure (Ulm) (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ens-ulm)
- **EHESP** — EHESP (École des hautes études en santé publique) (Rennes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ehesp)
- **emlyon** — emlyon business school (Lyon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=em-lyon)
- **ENS Lyon** — ENS de Lyon (Bibliothèque Diderot) (Lyon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=ens-lyon)
- **ESCP** — ESCP Business School (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=escp)
- **ESSEC** — ESSEC (Cergy) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=essec)
- **HEC** — HEC Paris (Jouy-en-Josas) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=hec)
- Humathèque Campus Condorcet (Aubervilliers) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=condorcet)
- **IMT Mines Albi** — IMT Mines Albi (Albi) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=mines-albi)
- **INSA Lyon** — INSA Lyon (Lyon · à vérifier) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=insa-lyon)
- **INSA Rennes** — INSA Rennes (Rennes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=insa-rennes)
- **INSA Toulouse** — INSA Toulouse (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=insa-toulouse)
- **ISAE** — ISAE-SUPAERO (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=isae)
- **KEDGE** — KEDGE Business School (Bordeaux / Marseille) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=kedge)
- **NEOMA** — NEOMA Business School (Reims / Rouen) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=neoma)
- **RSB** — Rennes School of Business (Rennes) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=rennes-sb)
- Sciences Po (Paris) (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=scpo-paris)
- Sciences Po Bordeaux (Pessac) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=scpo-bordeaux)
- Sciences Po Grenoble (Grenoble) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=scpo-grenoble)
- Sciences Po Lyon (Lyon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=scpo-lyon)
- **TBS** — TBS Education (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=tbs)
- Télécom SudParis / Institut Mines-Télécom Business School (Évry / Palaiseau) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=imt-bs)
- **Toulouse INP** — Toulouse INP (et ENVT) (Toulouse) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=inp-toulouse)
- VetAgro Sup (Lyon / Clermont-Ferrand) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=vetagro)

</details>

<details><summary><strong>Organismes de recherche</strong> (11)</summary>

- **INC** — CNRS – Chimie (BibCnrs INC) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-inc)
- **INEE** — CNRS – Écologie et environnement (BibCnrs INEE) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-inee)
- **INSIS** — CNRS – Ingénierie et systèmes (BibCnrs INSIS) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-insis)
- **INSMI** — CNRS – Mathématiques (BibCnrs INSMI) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-insmi)
- **INP** — CNRS – Physique (BibCnrs INP) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-inp)
- **IN2P3** — CNRS – Physique nucléaire et des particules (BibCnrs IN2P3) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-in2p3)
- **INSB** — CNRS – Sciences biologiques (BibCnrs INSB) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-insb)
- **INSU** — CNRS – Sciences de l’Univers (BibCnrs INSU) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-insu)
- **INSHS** — CNRS – Sciences humaines et sociales (BibCnrs INSHS) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-inshs)
- **INS2I** — CNRS – Sciences informatiques (BibCnrs INS2I) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=cnrs-ins2i)
- Observatoire de Paris – PSL (Paris / Meudon) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=obspm)

</details>

<details><summary><strong>Bibliothèques</strong> (4)</summary>

- **BnF** — Bibliothèque nationale de France (titulaires d’un Pass) (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=bnf)
- **BNU** — Bibliothèque nationale et universitaire de Strasbourg (Strasbourg) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=bnu)
- **Bpi** — Bibliothèque publique d'information (Centre Pompidou) (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=bpi)
- **BSG** — Bibliothèque Sainte-Geneviève (Paris) · [lien prêt à l'emploi](https://passe-partout-ub.github.io/passe-partout/?etab=bsg)

</details>

<!-- etablissements:fin -->
