# Publier Passe-Partout sur le Chrome Web Store (visibilité « Non répertoriée »)

Guide pas à pas. Les textes à copier-coller sont dans [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md) :
ce sont toujours ceux de la version en cours.

L'extension est publiée : https://chromewebstore.google.com/detail/kdicpjbhephpmpbnmnkkelglbidlmcjf

« Non répertoriée » : l'extension n'apparaît pas dans les recherches du Store ; seules les personnes
qui ont le lien peuvent l'installer.

- **Publier une nouvelle version** : section « Publier une mise à jour », puis « Étiqueter la version publiée ». C'est le cas habituel.
- **Après un refus** : section « Resoumettre après un refus ».
- **Première publication** (déjà faite, gardée pour mémoire) : étapes 1 à 7.

## 0. Avant de commencer

1. La version web doit être en ligne (GitHub Pages) : la fiche du Store renvoie vers sa page de confidentialité,
   `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`. Vérifiez qu'elle s'affiche,
   et que la version indiquée en haut de la page est la bonne.
2. Préparez le paquet : dans PowerShell, dans le dossier du projet, lancez

   ```powershell
   node scripts\build.mjs
   ```

   Le fichier à envoyer est `dist\passe-partout-<version>.zip`, où `<version>` est le numéro de `package.json`.
   Les zips des versions précédentes restent dans `dist\`.

## Publier une mise à jour

1. Vérifiez le numéro de version dans `package.json`. Chaque nouvelle version doit avoir un numéro plus grand que celle du Store.
2. Lancez `node scripts\build.mjs`.
3. Dans le [tableau de bord](https://chrome.google.com/webstore/devconsole), ouvrez Passe-Partout, onglet **Package**,
   cliquez sur **Importer un nouveau package** (*Upload new package*), puis choisissez `dist\passe-partout-<version>.zip`.
4. Mettez la fiche à jour avec [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md) :
   - onglet **Store listing** : remplacez **toute** la description. Le paquet est en français et en anglais : un menu de langue,
     en haut de l'onglet, permet de remplir la fiche dans chacune. Collez la description française dans « Français »,
     puis choisissez « English » et collez la description en anglais (le nom et le résumé viennent du paquet) ;
   - onglet **Privacy practices** : recollez chaque justification, et vérifiez l'**utilisation des données** ;
   - les captures (`store\capture-*.png`), seulement si l'interface a changé.
5. Cliquez sur **Envoyer pour examen** (*Submit for review*). Chaque mise à jour repasse par l'examen, qui dure en général quelques jours.
6. Une fois la version publiée, Chrome met l'extension à jour tout seul chez ceux qui l'ont installée.

Si la version précédente est encore en cours d'examen, le tableau de bord peut demander d'attendre la fin de cet examen, ou de l'annuler.

## Étiqueter la version publiée

Une fois la version **publiée sur le Store**, on la marque dans Git par une étiquette (`v` suivi du numéro de version), et on joint
le zip envoyé à une « release » GitHub. On retrouve ainsi, pour chaque version publiée, le code exact et le paquet.

1. Repérez le commit à partir duquel le zip envoyé a été construit : c'est le dernier commit qui porte ce numéro de version,
   juste avant celui qui passe au numéro suivant (`git log --oneline`). Le build est reproductible : relancé sur ce commit,
   `node scripts\build.mjs` redonne exactement le même zip.
2. Posez l'étiquette sur ce commit :

   ```powershell
   git tag -a v<version> -m "Passe-Partout <version>" <commit>
   ```

3. Envoyez-la sur GitHub :

   ```powershell
   git push origin v<version>
   ```

4. Créez la « release », avec le zip :

   ```powershell
   gh release create v<version> dist\passe-partout-<version>.zip --title "Passe-Partout <version>" --notes "Version publiée sur le Chrome Web Store."
   ```

   Sans l'outil `gh` : sur GitHub, onglet **Releases** → **Draft a new release**, choisissez l'étiquette, joignez le zip, publiez.

Une étiquette ne se déplace pas : si le zip publié change, c'est une nouvelle version, avec un nouveau numéro.

## Resoumettre après un refus

L'e-mail de Google indique la règle en cause. Exemple déjà rencontré : « Yellow Argon », pour une description jugée
trop chargée en mots-clés ou en noms de marques. La fiche ne contient donc aucune liste d'éditeurs, de revues ni d'établissements.

1. Onglet **Package** : si le paquet refusé est toujours là, gardez-le ; sinon, importez de nouveau le même zip
   (ne relancez pas le build pour une simple resoumission).
2. Corrigez ce que vise le refus. Pour un texte : onglet **Store listing**, remplacez **toute** la description par celle de la fiche.
3. Vérifiez les autres textes (résumé, justifications).
4. **Envoyer pour examen**.

## Première publication (pour mémoire)

### 1. Créer le compte développeur (une seule fois)

1. Ouvrez https://chrome.google.com/webstore/devconsole et connectez-vous avec le compte Google qui publiera.
   Google exige la **validation en deux étapes** sur ce compte : activez-la si on vous le demande.
2. Acceptez le contrat des développeurs.
3. Payez les **frais d'inscription uniques** (5 dollars US au moment où ce guide est écrit, montant affiché sur la page).
   C'est vous qui saisissez votre moyen de paiement.

### 2. Nom d'éditeur affiché : Alex B

Dans **Paramètres** (ou *Compte*, *Account*) :

1. **Nom de l'éditeur** (*Publisher name*) : saisissez exactement `Alex B`. C'est le nom affiché sur la fiche, après « Proposé par ».
   S'il est vide, la fiche affiche à sa place l'adresse du compte Google.
2. **Adresse e-mail de contact** : saisissez une adresse dédiée à l'outil, enregistrez, puis cliquez sur **Valider**.
   Ouvrez l'e-mail de Google et cliquez sur le lien. Cette adresse est affichée sur la fiche publique : n'y mettez pas une adresse personnelle.
3. **Statut de commerçant** (*Trader status*, exigé par la réglementation européenne) : déclarez-vous **non-commerçant**
   (*Non-trader*). L'extension est gratuite et sans activité commerciale.
4. Enregistrez.

### 3. Envoyer le paquet

1. Dans le tableau de bord, cliquez sur **Nouvel élément** (*New item*).
2. Choisissez le zip (voir étape 0).
3. Le tableau de bord de l'extension s'ouvre, avec plusieurs onglets à remplir.

### 4. Onglet « Store listing » (fiche)

Recopiez depuis [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md) :

- description (elle se termine par « Dev by Alex B »), en français puis, par le menu de langue en haut de l'onglet, en anglais ;
- catégorie (**Outils**) ;
- icône : `store\icone-128.png` ;
- captures d'écran : les fichiers `store\capture-*.png` ;
- petite vignette promotionnelle : `store\vignette-440x280.png` ;
- site Web et URL d'assistance.

N'ajoutez **aucun logo d'établissement** (sauf accord écrit) : la fiche doit rester clairement non officielle.

### 5. Onglet « Privacy practices » (pratiques de confidentialité)

1. **Objectif unique** : collez le texte de la fiche.
2. **Justification des autorisations** : une justification par autorisation, à coller depuis la fiche :
   - `contextMenus`, `storage`, `activeTab` ;
   - `clipboardRead`, `clipboardWrite`, `scripting` ;
   - les autorisations d'hôte facultatives.
3. **Code distant** : « Non ».
4. **Utilisation des données** : cochez seulement **Contenu du site Web**, puis les trois certifications.
5. **URL des règles de confidentialité** : `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`
6. Enregistrez (*Save draft*).

### 6. Onglet « Distribution »

- **Gratuit**.
- **Visibilité** : **Non répertoriée** (*Unlisted*).
- **Régions** : toutes.

### 7. Soumettre et partager

1. Cliquez sur **Envoyer pour examen** (*Submit for review*). Laissez cochée la case de publication automatique après l'examen.
   Sinon, vous aurez 30 jours pour publier vous-même, après quoi la version repasse en brouillon.
2. L'examen dure en général quelques jours, parfois plus. Google vous écrit à la fin.
3. Le lien de l'extension ne change plus d'une version à l'autre : c'est celui du haut de ce guide. Il figure dans le
   [README.md](README.md), dans la version web (« Installer l'extension ») et dans la page Info.
