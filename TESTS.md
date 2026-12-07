# Check-list de tests manuels

À faire dans Chrome, avec l'Université de Bordeaux comme premier établissement, **après vous être connecté avec vos identifiants IDNUM**
(en bas de la fenêtre Passe-Partout : « Se connecter », puis la pastille **UB**).

Tous les exemples sont des articles réels, vérifiés via PubMed, doi.org et Crossref.
Pour chaque test : collez l'entrée dans la fenêtre Passe-Partout (extension ou version web), appuyez sur **Entrée**,
puis cochez le résultat.

Ce qui se vérifie sans identifiants ni vrai site est testé automatiquement à chaque envoi sur GitHub
(tests de bout en bout, décrits à la fin de ce fichier) : ces vérifications ne figurent plus ici.
Les numéros des tests retirés ne sont pas réattribués.

« Via docelec » signifie : l'adresse de l'onglet ouvert contient `docelec.u-bordeaux.fr`
(par exemple `onlinelibrary-wiley-com.docelec.u-bordeaux.fr`) et le texte intégral (PDF) est accessible.

## 1. Un article par éditeur

| # | Éditeur | À coller | Résultat attendu | OK ? |
|---|---------|----------|------------------|------|
| 1 | Elsevier (European Urology) | `10.1016/j.eururo.2024.12.002` | ScienceDirect via docelec (passage par `linkinghub.elsevier.com`) | ☐ |
| 2 | Wiley (BJU International) | `10.1111/bju.16637` | Wiley Online Library via docelec | ☐ |
| 3 | Springer (World Journal of Urology) | `10.1007/s00345-024-05417-z` | SpringerLink via docelec | ☐ |
| 4 | Wolters Kluwer (Journal of Urology) | `10.1097/JU.0000000000004405` | AUA Journals via docelec | ☐ |

Si le test 1 aboutit à une page d'erreur EZproxy alors que les autres marchent, notez-le : c'est le passage par
`linkinghub.elsevier.com` qui n'est pas couvert, et il faudra ouvrir directement ScienceDirect.

## 2. PubMed et PMID

| # | Cas | À coller | Résultat attendu | OK ? |
|---|-----|----------|------------------|------|
| 5 | Lien PubMed | `https://pubmed.ncbi.nlm.nih.gov/39740108/` | Article du Journal of Urology (vasectomie) via docelec | ☐ |
| 6 | PMID avec « PMID: » | `PMID: 39725555` | Article de BJU International via docelec | ☐ |
| 7 | Nombre seul | `39739061` | Article de World Journal of Urology via docelec | ☐ |
| 8 | PMID sans DOI ni lien éditeur | `11696826` | Page PubMed de l'article (J Urol 2001), avec le message « Pas de lien vers l'éditeur » | ☐ |

## 3. DOI à parenthèses (ancien Journal of Urology)

| # | À coller | Résultat attendu | OK ? |
|---|----------|------------------|------|
| 9 | `doi: 10.1016/s0022-5347(17)31673-7.` | Article de 1994 (séquestration pulmonaire rétropéritonéale) via docelec ; la parenthèse est conservée, le point final retiré | ☐ |

## 4. Liste mélangée de 5 références

Collez tout le bloc ci-dessous. La fenêtre doit afficher **5 éléments reconnus**, chacun avec son titre et « Prêt ».
Cliquez sur « Tout ouvrir (5) » : 5 onglets doivent s'ouvrir via docelec.

```
1. The Financial Burden of Localized and Metastatic Bladder Cancer. Eur Urol. 2025. doi:10.1016/j.eururo.2024.12.002.
2. TYTOCARE home telemonitoring device after radical cystectomy to optimise postoperative outcomes. BJU Int. 2025. https://doi.org/10.1111/bju.16637
3. Identifying optimal candidates for active surveillance in low-grade intermediate-risk non-muscle invasive bladder cancer. World J Urol. 2024. PMID: 39739061
4. Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man. J Urol. 1994. doi: 10.1016/s0022-5347(17)31673-7.
5. A Contemporary Estimate of Vasectomy Failure in the United States. J Urol. 2025. https://pubmed.ncbi.nlm.nih.gov/39740108/
```

- ☐ 5 éléments reconnus, avec leur titre
- ☐ « Tout ouvrir » ouvre les 5 onglets (version web : voir aussi les tests 19 et 20)

Variante « copier-coller depuis un PDF » : collez ces deux lignes, il doit y avoir **1 élément**, l'article d'European Urology.

```
doi: 10.1016/j.eururo.
2024.12.002
```

- ☐ 1 élément reconnu : `10.1016/j.eururo.2024.12.002`

## 5. Lien déjà proxifié et lien à nettoyer

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 10 | Lien déjà proxifié par votre établissement | Après le test 2, copiez l'adresse de l'onglet Wiley (elle contient `docelec`) et collez-la | Type « Proxifié », « Déjà proxifié : ouvert tel quel » ; Entrée l'ouvre **sans double proxy** | ☐ |
| 11 | Lien propre | Même lien qu'au test 10 | Bloc « Lien propre à partager » : `https://onlinelibrary.wiley.com/doi/…` et `https://doi.org/10.1111/bju.16637`, chacun avec « Copier » | ☐ |
| 12 | Lien à nettoyer (redirection Google Scholar) | Collez `https://scholar.google.com/scholar_url?url=https://onlinelibrary.wiley.com/doi/10.1111/bju.16637&hl=fr&sa=X` | Ouvre Wiley via docelec (la redirection Scholar est retirée) | ☐ |

## 6. doi.org passé par le proxy (à noter pour la suite)

Collez **directement dans la barre d'adresse de Chrome** :

```
https://docelec.u-bordeaux.fr/login?url=https://doi.org/10.1111/bju.16637
```

- ☐ docelec redirige vers l'article Wiley, accessible : le dernier recours de Passe-Partout (`https://doi.org/<DOI>` via le proxy) fonctionne
- ☐ ou bien page d'erreur EZproxy « site non autorisé » : notez-le, le dernier recours ne marchera pas avec docelec

## 7. Extension Chrome uniquement

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 13 | Clic droit sur un lien | Sur https://pubmed.ncbi.nlm.nih.gov/39740108/, clic droit sur le lien « Full text » de l'éditeur → « Ouvrir via Passe-Partout » | Nouvel onglet via docelec | ☐ |
| 14 | Clic droit sur la page | Sur la même page PubMed, clic droit dans le vide → « Rouvrir cette page via Passe-Partout » | Le même onglet affiche l'article chez l'éditeur, via docelec | ☐ |
| 15a | Clic droit sur une sélection | Sélectionnez le texte `10.1111/bju.16637` sur une page, clic droit → « Ouvrir la sélection via Passe-Partout » | Nouvel onglet Wiley via docelec | ☐ |
| 15b | Sélection de plusieurs références | Sélectionnez plusieurs références dans un article en ligne, clic droit → « Ouvrir la sélection… » | Une petite fenêtre Passe-Partout s'ouvre avec la liste et « Tout ouvrir » | ☐ |
| 16 | Copier le lien sans proxy | Sur une page proxifiée (test 2), clic droit → « Copier le lien sans proxy », puis collez dans un document | Le lien `https://onlinelibrary.wiley.com/…` sans docelec ; l'icône affiche brièvement ✓ | ☐ |
| 17 | Boutons de la popup | Sur une page PubMed, ouvrez la popup → « Page actuelle via le proxy ». Sur une page proxifiée → « Copier le lien propre » | L'onglet passe chez l'éditeur via docelec / le lien propre est copié | ☐ |
| 18 | Presse-papiers | Copiez `PMID: 39730299`, puis cliquez sur l'icône Passe-Partout | La zone est pré-remplie et sélectionnée ; Entrée ouvre l'article | ☐ |

## 8. Version web uniquement

| # | Cas | Résultat attendu | OK ? |
|---|-----|------------------|------|
| 19 | « Tout ouvrir » avant autorisation | Le premier onglet s'ouvre, puis un message jaune explique comment autoriser les pop-ups et propose les liens un par un | ☐ |
| 20 | « Tout ouvrir » après autorisation des pop-ups | Tous les onglets s'ouvrent | ☐ |
| 21 | Installation comme application | Icône « Installer » dans la barre d'adresse (ou lien « Installer comme application » en bas) → la fenêtre a son icône dans la barre des tâches | ☐ |
| 22 | Presse-papiers au retour dans la fenêtre | Copiez un DOI ailleurs, revenez dans la fenêtre Passe-Partout (sans avoir tapé dedans) : la zone se remplit avec ce DOI | ☐ |

## 9. Historique et réglages

- ☐ L'onglet « Historique » liste les articles ouverts (date, titre), avec « Rouvrir » et « Copier le lien propre »
- ☐ « Effacer l'historique » demande une confirmation, puis vide la liste
- ☐ Réglages : ajouter un 2e établissement fait apparaître les boutons « Avec… » ; le retirer les fait disparaître
- ☐ Le thème suit Windows (Paramètres → Personnalisation → Couleurs → Mode clair / sombre)

## 10. Établissements (version 1.1)

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 23 | Premier lancement (extension) | Installez l'extension (ou retirez-la puis rechargez-la) | Un onglet d'accueil s'ouvre sur « Choisissez votre établissement », Université de Bordeaux en tête et déjà sélectionnée ; « Valider » suffit | ☐ |
| 24 | Recherche | Tapez « lyon », « INSB », « cote d'azur » (sans accent) | Les établissements correspondants s'affichent, avec leur pastille | ☐ |
| 25 | **Le choix reste après redémarrage** | Choisissez un établissement, **fermez complètement Chrome**, rouvrez-le, puis ouvrez la popup **et** la version web | Pas d'écran de choix : l'établissement choisi est toujours là, dans l'extension comme dans la version web (chacune garde le sien) | ☐ |
| 27 | Plusieurs établissements | Réglages → « Ajouter un établissement » → CNRS INSB ; puis flèches ↑ ↓ et glisser-déposer | L'ordre change ; le premier est indiqué « utilisé en premier » ; le bouton du haut suit | ☐ |
| 28 | « Avec… » | Avec deux établissements, collez `10.1111/bju.16637`, cliquez sur « Avec… » → INSB | L'article s'ouvre via `insb.bib.cnrs.fr` ; un message rappelle que chaque établissement a sa propre connexion | ☐ |
| 29 | Bascule automatique (extension) | Avec UB puis INSB, et l'autorisation accordée (Réglages → « Bascule automatique »). Connecté à l'UB, collez dans la barre d'adresse `https://docelec.u-bordeaux.fr/login?url=https://example.com/` | La page « site non autorisé » de docelec s'affiche, puis le message « Non couvert par UB → essai via INSB » et l'ouverture via INSB | ☐ |
| 30 | Fin de liste | Même essai avec l'UB seule | Bandeau « Votre établissement ne couvre pas ce site », sans nom de catalogue, avec le bouton « Ouvrir sans proxy » ; rien ne s'ouvre tout seul. Un clic sur le bouton ouvre `https://example.com/` sans proxy, dans le même onglet. (Avec UB puis INSB, après la bascule : « Aucun de vos établissements ne couvre ce site ».) | ☐ |
| 31 | Proxy suivant (éditeur qui bloque) | Sur une page d'article ouverte via docelec, ouvrez la popup → « Essayer avec le proxy suivant (INSB) » ; ou clic droit → « Rouvrir avec… » | L'article est rouvert via INSB, dans le même onglet | ☐ |
| 32 | Signaler, proposer | Réglages → « Signaler une erreur » sous un établissement ; écran de choix → « Mon établissement n'est pas dans la liste » | Formulaire GitHub pré-rempli (identifiant de l'établissement) ; formulaire de proxy personnalisé | ☐ |
| 32 b | Signaler par e-mail (quand l'adresse de contact de l'outil sera renseignée) | Réglages → « ou par e-mail », à côté de « Signaler une erreur » ; puis « Mon établissement n'est pas dans la liste » → saisissez un nom → « ou par e-mail » | Votre messagerie s'ouvre sur un message adressé à l'outil, avec l'établissement, la version de Passe-Partout et le navigateur ; rien n'est envoyé tant que vous ne cliquez pas sur « Envoyer » | ☐ |
| 33 | Signature | Bas de la popup, de la version web, des Réglages (« À propos ») et de la page de confidentialité | « Dev by Alex B » suivi d'un lien vers GitHub, toujours visible en bas | ☐ |

Pour le test 29, si la page d'erreur de docelec n'est pas reconnue, enregistrez-la (Ctrl+S, « Page Web, HTML uniquement ») et
envoyez-la-moi : elle servira d'exemple réel aux tests automatiques (voir CONTRIBUTING.md).

## 11. Téléphone (version web)

Ces essais demandent un vrai téléphone. Suivez d'abord l'installation de la section « Sur téléphone » du README.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 34 | Affichage | Ouvrez https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux dans le navigateur du téléphone | Tout tient dans la largeur ; les boutons sont faciles à toucher ; « Dev by Alex B » reste visible en bas ; une aide propose d'installer l'application | ☐ |
| 35 | Liste sur téléphone | Collez la liste de 5 références de la section 4 | 5 lignes, chacune avec son bouton « Ouvrir » ; **pas** de bouton « Tout ouvrir » | ☐ |
| 36 | Lien direct | Ouvrez `https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux&url=10.1111%2Fbju.16637` | L'article de BJU International s'ouvre directement via docelec ; le retour arrière revient à Passe-Partout sans le rouvrir | ☐ |
| 37 | Installation Android | Chrome → ⋮ → « Installer l'application » | Icône Passe-Partout sur l'écran d'accueil ; l'application s'ouvre en plein écran | ☐ |
| 38 | Partage Android depuis le navigateur | Dans Chrome, sur une page PubMed (par exemple https://pubmed.ncbi.nlm.nih.gov/39740108/) : Partager → Passe-Partout | L'article du Journal of Urology s'ouvre via docelec | ☐ |
| 39 | Partage Android depuis un mail | Dans Gmail, un mail qui contient un lien ou un DOI : appui long sur le lien → Partager (ou Partager le mail) → Passe-Partout | Un seul article : il s'ouvre ; plusieurs : la liste s'affiche | ☐ |
| 40 | Partage Android depuis WhatsApp | Un message qui contient un lien d'article au milieu d'une phrase : appui long → Partager → Passe-Partout | Le lien est trouvé dans la phrase et l'article s'ouvre via docelec | ☐ |
| 41 | Installation iPhone | Safari → Partager → « Sur l'écran d'accueil » | Icône Passe-Partout sur l'écran d'accueil | ☐ |
| 42 | Raccourci iPhone depuis Safari | Créez le raccourci (README), puis dans Safari, sur une page d'article : Partager → Passe-Partout | Safari ouvre Passe-Partout, qui ouvre l'article via docelec | ☐ |
| 43 | Raccourci iPhone depuis un texte | Sélectionnez un DOI dans Notes ou Mail → Partager → Passe-Partout | L'article correspondant s'ouvre | ☐ |

## 12. Références sans DOI (version 1.3)

Références réelles d'urologie (PMID et DOI vérifiés). Bloc à coller pour les tests 44 à 47, tel quel (la ligne coupée est voulue) :

```
1. Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old
man. J Urol. 1994;152(6 Pt 2):2341-3.
2. Ha A, Zhang CA, Li S, Langroudi AP, et al. A Contemporary Estimate of Vasectomy Failure in the United States: Analysis of US Claims Data. J Urol. 2025 May;213(5):638-647. doi: 10.1097/JU.0000000000004405
3. Chevalier MF, Bohner P, Pieraerts C, Lhermitte B, et al. Immunoregulation of Dendritic Cell Subsets by Inhibitory Receptors in Urothelial Cancer. Eur Urol. 2017;71(6):854-857.
4. Scilipoti P, Moschini M, Li R, Lerner SP, et al. The Financial Burden of Localized and Metastatic Bladder Cancer. Eur Urol. 2025.
```

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 44 | Bibliographie collée | Collez le bloc ci-dessus, puis cliquez sur « Chercher les 3 références » (ou appuyez sur Entrée) | Avant le clic : la 2 en **DOI**, les trois autres « Recherche non lancée ». Après : « Réf. 1 » et « Réf. 3 » **Sûr** (« Trouvé via PubMed », titre et revue affichés) ; « Réf. 4 » **À vérifier** (« Trouvé via Crossref ») | ☐ |
| 45 | « Tout ouvrir » | Cliquez sur « Tout ouvrir » | Le bouton indique **3** ; s'ouvrent les articles 1, 2 et 3 via docelec, **pas** le 4 | ☐ |
| 46 | « Ce n'est pas ça » | Sur la « Réf. 1 », cliquez sur « Ce n'est pas ça » | « Recherche… », puis **Introuvable** — « Plus d'autre candidat : cherchez sur PubMed. » | ☐ |
| 47 | « Chercher sur PubMed » | Sur la « Réf. 4 », cliquez sur « Chercher sur PubMed » | PubMed s'ouvre sur une recherche du titre ; l'article de European Urology 2025 est en tête | ☐ |
| 48 | Une seule référence + Entrée | Collez seulement la ligne 4 (sans « 4. »), puis Entrée | La recherche part à ce moment-là ; rien ne s'ouvre ; message « Référence à vérifier : comparez le titre trouvé… » | ☐ |
| 49 | Clic droit (extension) | Sur une page web, sélectionnez la référence 3, clic droit → « Ouvrir la sélection via Passe-Partout » | Une petite fenêtre Passe-Partout montre la référence, cherchée aussitôt (le clic droit vaut validation) : **Sûr**, avec « Ouvrir » | ☐ |
| 50 | Presse-papiers | Copiez la référence 3 (sans DOI), puis ouvrez la popup ou la version web | La zone n'est **pas** pré-remplie (une référence n'est envoyée que si vous la collez vous-même) | ☐ |

## 13. Export vers Zotero (version 1.3)

Avec Zotero installé sur l'ordinateur. Ouvrez d'abord, avec Passe-Partout, `10.1111/bju.16637`, `PMID: 7966738`
et un lien sans DOI ni PMID (par exemple la page d'accueil d'un site).

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 51 | Sélection | Onglet Historique : cochez une ligne, puis « Tout sélectionner » | « 1 sélectionné », puis « 3 sélectionnés » ; les boutons d'export s'activent | ☐ |
| 52 | Identifiants | « Copier les identifiants pour Zotero », puis dans Zotero : baguette magique → collez → validez | Message « 2 identifiants copiés » et « 1 article sans DOI ni PMID » ; Zotero crée 2 documents complets | ☐ |
| 53 | Fichier RIS | « Exporter en RIS », puis dans Zotero : Fichier › Importer… → le fichier `passe-partout-AAAA-MM-JJ.ris` | 3 documents : l'article de BJU International avec ses **12 auteurs** (dont « Quarà », avec l'accent) ; Journal of Urology 1994, pages **2341-2343** ; la page web avec son lien | ☐ |
| 54 | Lien propre | Ouvrez le fichier .ris avec le Bloc-notes | Lignes « TY  - JOUR »… ; les liens commencent par `https://doi.org/` et ne contiennent **jamais** `docelec` | ☐ |

## 14. Mesure d'audience (version web, après la mise en ligne)

Ouvrez les outils de développement de Chrome (F12) → onglet **Réseau**, filtre `goatcounter`.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 55 | Comptage | Rechargez la version web (établissement déjà choisi), puis ouvrez un article | Requêtes vers `passe-partout-ub.goatcounter.com/count` : `p=%2F` et `p=etab%2Fu-bordeaux` au chargement (une seule fois), `p=article-ouvert` à l'ouverture ; jamais de DOI, de PMID, de lien ni de texte collé | ☐ |
| 55 b | Interrupteur | Réglages → « Mesure d'audience » → décochez, rechargez, ouvrez un article ; puis recochez | Décoché : **aucune** requête vers goatcounter, même après rechargement. Recoché : les requêtes reviennent | ☐ |
| 55 c | Tableau de bord | Ouvrez https://passe-partout-ub.goatcounter.com (connecté à votre compte) quelques minutes après le test 55 | La visite « / » et les événements « etab/u-bordeaux » et « article-ouvert » apparaissent | ☐ |
| 56 | Bloqueur de publicité | Avec uBlock Origin (ou équivalent), refaites le test 55 | Les requêtes sont bloquées ; Passe-Partout fonctionne exactement pareil | ☐ |
| 57 | « Ne pas suivre » | Chrome → Paramètres → Confidentialité et sécurité → Cookies → « Envoyer une demande "Ne pas suivre" », puis test 55 | Aucune requête vers goatcounter | ☐ |
| 58 | Extension | Clic droit dans la popup → Inspecter → Réseau, puis ouvrez un article | Aucune requête vers goatcounter | ☐ |

## 15. Mode fantôme (version 1.3)

Avec au moins un article dans l'Historique avant de commencer.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 59 | Confirmation | Réglages → « Mode fantôme » → cochez la case | La case reste décochée ; un encadré demande « L'historique et les sites mémorisés seront effacés définitivement. Activer le mode fantôme ? » | ☐ |
| 60 | Annuler | Cliquez sur « Annuler » | L'encadré disparaît ; rien ne change, l'historique est intact | ☐ |
| 62 | Extension : fenêtre privée | Collez `10.1111/bju.16637`, Entrée | L'article s'ouvre dans une **fenêtre de navigation privée** ; connectez-vous à l'UB dans cette fenêtre | ☐ |
| 63 | Extension : « Tout ouvrir » | Collez la liste de 5 références de la section 4, « Tout ouvrir » | Une seule fenêtre privée, avec un onglet par article | ☐ |
| 64 | Extension : clic droit | Sur une page, clic droit sur un lien d'article → « Ouvrir via Passe-Partout » | Il s'ouvre en fenêtre privée | ☐ |
| 65 | Extension : bascule en privé | Réglages → « Ouvrir la page de l'extension » → activez « Autoriser en mode navigation privée », puis rouvrez les Réglages | La ligne devient « ✓ Passe-Partout est autorisé en navigation privée » | ☐ |
| 66 | Rien d'enregistré | Fermez et rouvrez la fenêtre Passe-Partout, onglet Historique | Toujours « Mode fantôme : rien n'est enregistré » ; la pastille est toujours là | ☐ |
| 68 | Désactivation | Décochez « Mode fantôme », ouvrez un article | Plus de pastille ; l'Historique ne contient que ce nouvel article (il est reparti de zéro) | ☐ |
| 69 | Navigation privée interdite (si possible) | Sur un PC où la navigation privée est bloquée (par exemple à l'hôpital), mode fantôme actif, ouvrez un article depuis l'extension | Message « La navigation privée est bloquée sur cet ordinateur » et bouton « Ouvrir normalement » | ☐ |

## 16. Lien « Info » (version 1.3)

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 70 | Ordinateur | Dans l'extension puis la version web, cliquez sur **Info** en haut de la fenêtre, dès l'accueil | Le PDF « Comment ça marche, en détail » s'ouvre dans un nouvel onglet | ☐ |
| 71 | Contenu à jour | Dans le PDF : parties « Les autres fonctions » et « Vos données » | Références sans DOI, export Zotero et mode fantôme y sont ; mesure d'audience et son interrupteur dans « Vos données » ; plus de partie « Bientôt » | ☐ |
| 72 | Téléphone | Version web sur téléphone : touchez **Info** | La page web `info.html` s'ouvre (pas le PDF) ; tout tient dans la largeur | ☐ |

## 17. Sélecteur d'établissement (version 1.3)

Avec deux établissements, par exemple UB puis CNRS INSB.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 73 | Ouvrir le sélecteur | Cliquez sur la pastille **UB ▾** en haut à droite | Menu « Ouvrir d'abord via : » avec UB (✓), INSB et « Gérer mes établissements… » | ☐ |
| 74 | Changer | Choisissez INSB | La pastille affiche INSB ; message « Vos articles s'ouvrent maintenant d'abord via INSB… » ; dans les Réglages, INSB est en tête | ☐ |
| 75 | Clavier | Tab jusqu'à la pastille, Entrée, flèche ↓, Entrée ; puis Échap sur le menu ouvert | Le choix se fait au clavier ; Échap ferme le menu et rend la main à la pastille | ☐ |
| 76 | Un seul établissement | Avec l'UB seule, cliquez sur la pastille | Les Réglages s'ouvrent (pas de menu) | ☐ |

## 18. Liens qui passent par le proxy d'un autre site (version 1.3.1)

Un lien proxifié ne s'ouvre tel quel que s'il passe par l'un de vos établissements. Lien d'essai, au proxy de Lille :
`https://www-sciencedirect-com.ressources-electroniques.univ-lille.fr/science/article/pii/S0302283816307126`

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 80 | Second établissement | Ajoutez CNRS INSB, puis collez `https://insb.bib.cnrs.fr/login?url=https://www.sciencedirect.com/science/article/pii/S0302283816307126` | « Déjà proxifié : ouvert tel quel » (c'est l'un des vôtres). Retirez l'INSB : le même lien devient « Lien d'un autre établissement : rouvert via UB » | ☐ |
| 81 | Clic droit (extension) | Avec l'UB seule, sur une page qui contient le lien d'essai ci-dessus, clic droit sur ce lien → « Ouvrir via Passe-Partout » | L'article s'ouvre via docelec ; la bulle de l'icône indique « lien d'un autre établissement, rouvert via UB » | ☐ |

## 20. Proxys en https (version 1.3.1)

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 87 | Proxy passé en https | Avec CNRS INSB dans vos établissements, collez `10.1111/bju.16637`, puis « Avec… » → INSB | L'adresse ouverte commence par `https://insb.bib.cnrs.fr/` ; Chrome n'affiche aucun avertissement | ☐ |
| 88 | Proxy resté en http | Réglages → « Ajouter un établissement » → cherchez « Toulon » | Sous le nom, la note « Ce proxy n'existe qu'en http : Chrome affiche un avertissement, choisissez « Continuer vers le site ». » | ☐ |

## 21. Citation copiée de PubMed (version 1.3.1)

Sur PubMed, le bouton « Cite » puis « Copy » donne une citation qui contient le DOI, le PMID et parfois le PMCID du même article.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 89 | Citation avec DOI et PMID | Collez `Ha A, Zhang CA, Li S, Langroudi AP, Basran S, Scott M, Glover F, Del Giudice F, Eisenberg ML. A Contemporary Estimate of Vasectomy Failure in the United States: Analysis of US Claims Data. J Urol. 2025 May;213(5):638-647. doi: 10.1097/JU.0000000000004405. Epub 2024 Dec 31. PMID: 39740108.`, puis Entrée | Une seule ligne (et non deux) ; Entrée ouvre l'article via le proxy, sans passer par la liste | ☐ |
| 90 | Citation avec PMCID | Collez `Brant A, Campi R, Carrion DM, Esperto F, Sze C, Johnson JP, Hu JC, Borregales LD. Findings from an international survey of urology trainee experience with prostate biopsy. BJU Int. 2023 Jun;131(6):705-711. doi: 10.1111/bju.15935. Epub 2022 Dec 13. PMID: 36424894; PMCID: PMC10205912.` | Une seule ligne, sans ligne « Gratuit » à part ; après ouverture, l'historique affiche le DOI et le PMID de l'article | ☐ |
| 91 | Bloc d'identifiants de la page PubMed | Collez `PMID: 36424894 PMCID: PMC10205912 DOI: 10.1111/bju.15935` | Une seule ligne : le DOI `10.1111/bju.15935` | ☐ |
| 92 | Deux articles différents | Collez `PMID: 39740108` et, sur la ligne suivante, `PMID: 36424894` | Deux lignes : rien n'est regroupé | ☐ |

## 24. Titres et notices demandés à Crossref (version 1.3.1)

Passe-Partout n'envoie plus qu'un appel à la fois à Crossref (trois quand l'adresse de contact de l'outil est renseignée),
et recommence une fois après un refus. Collez ces 17 DOI (articles réels de BJU International, 2025) :

```
10.1111/bju.16696
10.1111/bju.16697
10.1111/bju.16691
10.1111/bju.16695
10.1111/bju.16714
10.1111/bju.16694
10.1111/bju.16713
10.1111/bju.16710
10.1111/bju.16677
10.1111/bju.16707
10.1111/bju.16701
10.1111/bju.16706
10.1111/bju.16708
10.1111/bju.16692
10.1111/bju.16704
10.1111/bju.16654
10.1111/bju.16636
```

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 99 | Titres d'une longue liste | Collez les 17 DOI | En quelques secondes, chaque ligne affiche le titre de son article ; les titres peuvent arriver l'un après l'autre, mais aucune ligne ne reste sans titre | ☐ |
| 100 | Export RIS | Ouvrez ces articles (par lots), puis onglet « Historique » → « Tout sélectionner » → « Exporter en RIS » | Le message final n'annonce aucune « notice incomplète » ; dans Zotero, chaque notice a ses auteurs, sa revue et ses pages | ☐ |

## 25. Portails BibCnrs (version 1.3.1)

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 101 | Les trois portails ajoutés | Réglages → « Ajouter un établissement » → tapez « chimie », puis « INSMI », puis « informatique » | « CNRS – Chimie (BibCnrs INC) », « CNRS – Mathématiques (BibCnrs INSMI) » et « CNRS – Sciences informatiques (BibCnrs INS2I) » apparaissent, avec la note « Réservé aux membres des unités CNRS (connexion Janus). » | ☐ |
| 102 | Lien via un nouveau portail | Ajoutez « CNRS – Chimie », collez `10.1111/bju.16637`, puis « Avec… » → INC | L'adresse ouverte commence par `https://inc.bib.cnrs.fr/login?url=` | ☐ |

## 26. Lien du Chrome Web Store (version 1.3.1)

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 104 | Page Info | Bouton « Info », partie 7 « Limites et bon usage » : cliquez sur « Chrome Web Store » | La même page du Store s'ouvre | ☐ |

## 27. L'accès libre d'abord (version 1.4.0)

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 108 | Embargo | Collez `PMID: 41724391` | Pas de bouton « Accès libre (PMC) » : cet article est sous embargo dans PubMed Central jusqu'au 20 février 2027 | ☐ |
| 109 | Éditeur entièrement en accès libre | Collez `10.1371/journal.pone.0353181`, puis Entrée | Statut « Accès libre : sans proxy » ; l'article s'ouvre chez l'éditeur, sans passer par docelec | ☐ |
| 110 | Version publiée libre (quand l'adresse de contact de l'outil sera renseignée) | Collez `10.1186/s12894-026-02075-8` | Statut « Accès libre : sans proxy », boutons « Ouvrir » (sans proxy) et « Via le proxy » | ☐ |

## 28. Bibliographies : autres styles, et rien de perdu (version 1.4.0)

Mêmes articles que la section 12, écrits autrement. Collez chaque bloc en entier (sans le signe « > »).

Style de BJU International, Wiley et du Lancet (numéro sans point) :

> 1 Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man. J Urol 1994; 152: 2341–3
>
> 2 Ha A, Zhang CA, Li S et al. A contemporary estimate of vasectomy failure in the United States: analysis of US claims data. J Urol 2025; 213: 638–47
>
> 3 Chevalier MF, Bohner P, Pieraerts C et al. Immunoregulation of dendritic cell subsets by inhibitory receptors in urothelial cancer. Eur Urol 2017; 71: 854–7

Style APA :

> Nelson, J. B., Blum, M. D., & Cook, W. A. (1994). Retroperitoneal pulmonary sequestration: A rare congenital anomaly in a 71-year-old man. The Journal of Urology, 152(6 Pt 2), 2341–2343.
>
> Ha, A., Zhang, C. A., Li, S., Langroudi, A. P., Basran, S., Scott, M., Glover, F., Del Giudice, F., & Eisenberg, M. L. (2025). A contemporary estimate of vasectomy failure in the United States: Analysis of US claims data. The Journal of Urology, 213(5), 638–647.
>
> Chevalier, M. F., Bohner, P., Pieraerts, C., Lhermitte, B., Gourmaud, J., Nobile, A., Rotman, S., Cesson, V., Martin, V., Legris, A. S., Dartiguenave, F., Gharbi, D., De Leval, L., Speiser, D. E., Nardelli-Haefliger, D., Jichlinski, P., & Derré, L. (2017). Immunoregulation of dendritic cell subsets by inhibitory receptors in urothelial cancer. European Urology, 71(6), 854–857.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 111 | Numérotation « 1 Auteur » | Collez le premier bloc | Trois lignes « Réf. 1 », « Réf. 2 », « Réf. 3 », chacune « Sûr » (et non une seule référence) | ☐ |
| 114 | Style APA | Collez le second bloc | Trois références « Sûr » (et non « Rien de reconnu ») | ☐ |

## 29. Favori « Via ma fac » (version web, version 1.4.0)

Sur un ordinateur, la barre de favoris affichée. Connectez-vous d'abord à votre établissement.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 115 | Créer le favori | Version web → Réglages → « Favori « Via ma fac » » : glissez le bouton « Via ma fac » dans la barre de favoris | Un favori « Via ma fac » apparaît dans la barre | ☐ |
| 116 | Rouvrir une page | Ouvrez `https://onlinelibrary.wiley.com/doi/10.1111/bju.16637`, puis cliquez sur le favori | La page se rouvre via docelec, comme avec l'extension | ☐ |
| 117 | Page déjà proxifiée | Sur la page obtenue, cliquez de nouveau sur le favori | Message « cette page passe déjà par votre établissement » ; la page ne change pas | ☐ |
| 118 | Téléphone | Version web sur téléphone → Réglages → « Copier le code » ; créez un favori et collez le code à la place de son adresse ; sur la page d'un article, tapez « Via ma fac » dans la barre d'adresse et touchez le favori | La page se rouvre via docelec | ☐ |

## 30. Chercher un article par son titre (version 1.5.0)

Les titres sont ceux d'articles réels. Rien ne doit partir avant le clic sur « Chercher ce titre » ou la touche Entrée.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 119 | Titre seul | Collez `The Financial Burden of Localized and Metastatic Bladder Cancer`, puis cliquez sur « Chercher ce titre » | Ligne « Titre », « Sûr », « Trouvé via PubMed », « Eur Urol · 2025 ». Entrée ouvre ensuite ScienceDirect via docelec | ☐ |
| 120 | Titre, revue et année | Collez `The Financial Burden of Localized and Metastatic Bladder Cancer Eur Urol 2025`, puis Entrée | L'article s'ouvre directement, via docelec | ☐ |
| 121 | Titre dans une phrase, entre guillemets | Collez `Tu as lu « TYTOCARE home telemonitoring device after radical cystectomy to optimise postoperative outcomes » ?`, puis Entrée | Wiley Online Library via docelec | ☐ |
| 122 | Article très commenté | Collez `Radical Prostatectomy or Watchful Waiting in Prostate Cancer - 29-Year Follow-up`, puis « Chercher ce titre » | « Sûr », « N Engl J Med · 2018 » : l'article, pas l'un de ses commentaires « Re: … ». « Ce n'est pas ça » propose ensuite ces commentaires, « À vérifier » | ☐ |
| 123 | Titre porté par plusieurs articles | Collez `Epidemiology of Bladder Cancer`, puis Entrée | « À vérifier », « Plusieurs articles portent ce titre » ; rien ne s'ouvre. Ajoutez ` Med Sci 2020` à la fin, puis Entrée : l'article s'ouvre (accès libre, sans proxy) | ☐ |
| 124 | Extension : titre sélectionné | Sur une page web, sélectionnez le titre d'un article, clic droit → « Ouvrir la sélection via Passe-Partout » | La petite fenêtre s'ouvre et cherche aussitôt le titre | ☐ |
| 125 | Presse-papiers | Copiez le titre du test 119, puis cliquez sur l'icône de l'extension | La zone de saisie reste vide : un titre n'est jamais repris du presse-papiers | ☐ |

## 31. Lien Passe-Partout pour un collègue (version 1.5.0)

Le lien copié commence par `https://passe-partout-ub.github.io/passe-partout/?url=` (un article) ou `?text=` (une liste),
et ne contient ni « etab », ni « docelec ».

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 126 | Lien d'un article | Collez `10.1111/bju.16637`, cliquez sur « Copier un lien Passe-Partout », puis collez le lien dans la barre d'adresse d'une fenêtre de navigation privée | Message « Lien copié : il s'ouvrira via l'établissement de la personne qui le reçoit. » Dans la fenêtre privée : choix de l'établissement (première visite), puis l'article s'ouvre via cet établissement | ☐ |
| 127 | Lien d'une liste | Collez la liste de la section 4, cliquez sur « Copier un lien vers cette liste », puis ouvrez le lien copié dans un nouvel onglet | La liste des cinq articles s'affiche ; « Tout ouvrir » les ouvre via docelec | ☐ |
| 128 | Historique : plusieurs articles | Historique → cochez trois articles → « Copier un lien vers cette liste », puis ouvrez le lien copié | Les trois articles s'affichent | ☐ |
| 129 | Extension : page en cours | Sur la page d'un article ouverte via docelec, cliquez sur l'icône de l'extension, puis sur « Copier un lien Passe-Partout » | Le lien copié désigne l'article (son DOI ou son adresse chez l'éditeur), sans « docelec » | ☐ |
| 130 | Dans une messagerie | Envoyez-vous par courriel le lien Passe-Partout de `10.1016/s0022-5347(17)31673-7` (DOI à parenthèses) | Le lien reçu est cliquable en entier et ouvre le bon article | ☐ |

## 32. Sites mémorisés (plusieurs établissements, version 1.5.0)

Avec deux établissements dans les Réglages, par exemple l'Université de Bordeaux puis le CNRS INSB.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 131 | « Avec… » est retenu | Version web : collez `10.1111/bju.16637`, puis « Avec… » → INSB | L'article s'ouvre via INSB ; message « C'est noté : les articles de onlinelibrary.wiley.com s'ouvriront d'abord via INSB. Annuler » | ☐ |
| 132 | Article suivant du même site | Collez `10.1111/bju.15935`, puis Entrée | La ligne indique « via INSB, mémorisé pour ce site » ; l'article s'ouvre via INSB | ☐ |
| 133 | Extension | Dans la fenêtre de l'extension, refaites le test 131 avec un autre site, puis rouvrez la fenêtre | À la réouverture, le message « C'est noté… » s'affiche, avec « Annuler » | ☐ |
| 134 | Bascule automatique | Extension : ouvrez un article que votre premier établissement ne couvre pas (page « site non autorisé ») | La bascule rouvre l'article via le second ; l'article suivant du même site part directement via le second | ☐ |
| 135 | Clic droit | Sur la page d'un article, clic droit → « Rouvrir avec… » → INSB | L'infobulle de l'icône indique « c'est noté… » ; Réglages → « Sites mémorisés » montre le site | ☐ |
| 136 | Oublier | Réglages → « Sites mémorisés » → « Oublier » sur une ligne, puis « Tout oublier » | Les lignes disparaissent ; les articles de ces sites repartent via le premier établissement | ☐ |

## 33. Extension : ce que la page dit d'elle-même (version 1.5.0)

Sur la page d'un article, chez l'éditeur. La fenêtre de l'extension lit le titre, le DOI et l'adresse du PDF annoncés par la page.

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 137 | Titre et boutons | Ouvrez `https://link.springer.com/article/10.1007/s00345-024-05417-z`, puis cliquez sur l'icône de l'extension | Sous la zone de saisie : le titre de l'article, « World Journal of Urology · 2025 », et les boutons « Page actuelle via le proxy », « PDF », « Copier le lien propre », « Copier un lien Passe-Partout » | ☐ |
| 138 | PDF | Cliquez sur « PDF » | Un nouvel onglet ouvre le PDF via docelec (connexion demandée si besoin) ; l'article est dans l'historique, avec son titre et son DOI | ☐ |
| 139 | Page sans DOI dans son adresse | Ouvrez l'article du test 1 sur ScienceDirect (sans le proxy), cliquez sur l'icône, puis sur « Copier le lien propre » | Le lien copié est `https://doi.org/10.1016/j.eururo.2024.12.002` | ☐ |
| 140 | Page déjà proxifiée | Sur la page d'un article ouverte via docelec, cliquez sur l'icône, puis sur « PDF » | Le PDF s'ouvre via docelec, sans nouvelle connexion | ☐ |
| 141 | Page ordinaire | Sur une page qui n'est pas un article (un moteur de recherche, par exemple), cliquez sur l'icône | Pas de titre ni de bouton « PDF » ; la fenêtre fonctionne comme avant | ☐ |
| 142 | Page de Chrome | Ouvrez `chrome://extensions`, puis cliquez sur l'icône | La fenêtre s'ouvre normalement, sans boutons de page | ☐ |

## 34. Interface en anglais (version 1.5.0)

| # | Cas | Comment faire | Résultat attendu | OK ? |
|---|-----|---------------|------------------|------|
| 143 | Lien « ?lang=en » | Ouvrez `https://passe-partout-ub.github.io/passe-partout/?lang=en` | L'interface est en anglais (« Open », « History », « Settings ») ; les noms des établissements restent en français ; « Privacy » ouvre la politique en anglais | ☐ |
| 144 | Réglages → Langue | Réglages → « Langue » → English, puis fermez et rouvrez la fenêtre | La fenêtre passe en anglais et le reste ; « Language » → Français la remet en français | ☐ |
| 145 | Langue du navigateur | Dans Chrome, Paramètres → Langues : placez l'anglais en premier, puis ouvrez la version web sans paramètre (Réglages → Langue jamais touché) | Interface en anglais | ☐ |
| 146 | Extension : fiche et menus | Avec Chrome en anglais : ouvrez `chrome://extensions`, puis faites un clic droit sur un lien | Description de l'extension en anglais ; commandes « Open via Passe-Partout », « Reopen with… » | ☐ |
| 147 | Pages restées en français | En anglais, survolez « Info », et ouvrez Settings → About | La bulle de « Info » et le lien vers l'aide pour téléphone portent la mention « in French » | ☐ |

## Tests automatiques (pour information)

```powershell
node scripts/build.mjs
node --test "tests/unit/*.test.js"
node --test --test-concurrency=1 "tests/e2e/*.test.js"
node --test --test-concurrency=1 "tests/integration/*.test.js"
```

- Les **tests unitaires** vérifient la logique hors ligne.
- Les **tests de bout en bout** pilotent la vraie interface (version web construite, extension non empaquetée) dans Chrome
  sans interface, avec de vrais clics. Le réseau est simulé : rien ne sort de l'ordinateur. Ils couvrent :
  premier lancement ; lien prêt à l'emploi `?etab=`, avec ou sans réglages, et son bandeau « Ajouter », « Remplacer mes réglages »,
  « Garder mes réglages » ; DOI collé puis Entrée ; « Tout ouvrir », par lots de 15 ; liens `?url=` ; liens qui passent par le proxy
  d'un autre site ; mode fantôme et mesure d'audience ; Réglages sur petit écran ; bouton « Accès libre (PMC) » ;
  bibliographie non numérotée et lignes non reconnues ; références sans DOI cherchées seulement après validation ;
  recherche par titre (proposée sans rien envoyer, « Sûr », « À vérifier », passage entre guillemets) ;
  liens Passe-Partout (copie sur un résultat et dans l'historique, lien de liste ouvert via un autre établissement, lien trop long) ;
  sites mémorisés (choix « Avec… » retenu, réutilisé, annulé, oublié ; établissement retiré ; mode fantôme) ;
  fenêtre de l'extension ouverte par un clic sur son icône, sur la page locale d'un article (titre, « PDF », lien propre, historique) ;
  interface en anglais (lien « ?lang=en », langue du navigateur, choix dans les Réglages) ;
  lien « Installer l'extension » ; favori « Via ma fac » ; fenêtre de l'extension.
- Les **tests d'intégration** interrogent vraiment NCBI (dont ECitMatch et la recherche par titre), doi.org et Crossref : à lancer à la main.

Sur GitHub, les tests unitaires et de bout en bout tournent à chaque envoi (onglet **Actions**), et les proxys sont vérifiés chaque lundi.
