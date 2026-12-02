# Check-list de tests manuels

À faire dans Chrome, **après vous être connecté avec vos identifiants IDNUM**
(bouton « Se connecter (Université de Bordeaux) » en bas de la fenêtre Passe-Partout).

Tous les exemples sont des articles réels, vérifiés via PubMed, doi.org et Crossref.
Pour chaque test : collez l'entrée dans la fenêtre Passe-Partout (extension ou version web), appuyez sur **Entrée**,
puis cochez le résultat.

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
| 10 | Lien déjà proxifié | Après le test 2, copiez l'adresse de l'onglet Wiley (elle contient `docelec`) et collez-la | Type « Proxifié », « Déjà proxifié : ouvert tel quel » ; Entrée l'ouvre **sans double proxy** | ☐ |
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
- ☐ Réglages : ajouter un 2e proxy fait apparaître le sélecteur de proxy en haut à droite ; le supprimer le fait disparaître
- ☐ Le thème suit Windows (Paramètres → Personnalisation → Couleurs → Mode clair / sombre)

## Tests automatiques (pour information)

```powershell
node --test "tests/unit/*.test.js"
node --test "tests/integration/*.test.js"
```

Les premiers vérifient la logique hors ligne ; les seconds interrogent vraiment NCBI, doi.org et Crossref.
