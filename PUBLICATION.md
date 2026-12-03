# Publier Passe-Partout sur le Chrome Web Store (visibilité « Non répertoriée »)

Guide pas à pas. Les textes à copier-coller sont dans [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md).

« Non répertoriée » : l'extension n'apparaît pas dans les recherches du Store ; seules les personnes
qui ont le lien peuvent l'installer.

- **Première publication** (version 1.0.1, déjà envoyée) : étapes 0 à 7.
- **Mise à jour vers la 1.2.0** (multi-établissements, version mobile) : section « Publier une mise à jour », à la fin.
- **Après un refus** : section « Resoumettre après un refus ».
- **Mise à jour vers la 1.3.0** (références sans DOI, export RIS), une fois la 1.2.0 publiée : section « Mise à jour 1.3.0 ».

## 0. Avant de commencer

1. La version web doit être en ligne (GitHub Pages) : la fiche du Store renvoie vers sa page de confidentialité,
   `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`. Vérifiez qu'elle s'affiche.
2. Préparez le paquet : dans PowerShell, dans le dossier du projet, lancez

   ```powershell
   node scripts\build.mjs
   ```

   Le fichier à envoyer est `dist\passe-partout-<version>.zip`. Le build produit le zip de la version du code
   (`dist\passe-partout-1.3.0.zip`) ; les zips des versions précédentes, dont `dist\passe-partout-1.2.0.zip`, restent dans `dist\`.

## 1. Créer le compte développeur (une seule fois)

1. Ouvrez https://chrome.google.com/webstore/devconsole et connectez-vous avec le compte Google qui publiera.
   Google exige la **validation en deux étapes** sur ce compte : activez-la si on vous le demande.
2. Acceptez le contrat des développeurs.
3. Payez les **frais d'inscription uniques** (5 dollars US au moment où ce guide est écrit, montant affiché sur la page).
   C'est vous qui saisissez votre moyen de paiement.

## 2. Nom d'éditeur affiché : Alex B

Dans **Paramètres** (ou *Compte*, *Account*) :

1. **Nom de l'éditeur** (*Publisher name*) : saisissez exactement `Alex B`. C'est le nom affiché sur la fiche, à côté de « Dev by Alex B » dans la description.
2. **Adresse e-mail de contact** : saisissez-la, enregistrez, puis cliquez sur **Valider**. Ouvrez l'e-mail de Google et cliquez sur le lien.
   Cette adresse peut apparaître sur la fiche : utilisez une adresse dédiée si vous ne voulez pas y montrer votre adresse personnelle.
3. **Statut de commerçant** (*Trader status*, exigé par la réglementation européenne) : déclarez-vous **non-commerçant**
   (*Non-trader*). L'extension est gratuite et sans activité commerciale.
4. Enregistrez.

## 3. Envoyer le paquet

1. Dans le tableau de bord, cliquez sur **Nouvel élément** (*New item*).
2. Choisissez le zip (voir étape 0).
3. Le tableau de bord de l'extension s'ouvre, avec plusieurs onglets à remplir.

## 4. Onglet « Store listing » (fiche)

Recopiez depuis [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md) :

- description (elle se termine par « Dev by Alex B »), catégorie (**Outils**) et langue (**Français**) ;
- icône : `store\icone-128.png` ;
- captures d'écran : les fichiers `store\capture-*.png` ;
- petite vignette promotionnelle : `store\vignette-440x280.png` ;
- site Web et URL d'assistance.

N'ajoutez **aucun logo d'établissement** (sauf accord écrit) : la fiche doit rester clairement non officielle.

## 5. Onglet « Privacy practices » (pratiques de confidentialité)

1. **Objectif unique** : collez le texte de la fiche.
2. **Justification des autorisations** : une justification par autorisation à coller depuis la fiche :
   - `contextMenus`, `storage`, `activeTab` ;
   - `clipboardRead`, `clipboardWrite`, `scripting` ;
   - les autorisations d'hôte facultatives.
3. **Code distant** : « Non ».
4. **Utilisation des données** : cochez seulement **Contenu du site Web**, puis les trois certifications.
5. **URL des règles de confidentialité** : `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`
6. Enregistrez (*Save draft*).

## 6. Onglet « Distribution »

- **Gratuit**.
- **Visibilité** : **Non répertoriée** (*Unlisted*).
- **Régions** : toutes.

## 7. Soumettre et partager

1. Cliquez sur **Envoyer pour examen** (*Submit for review*). Laissez cochée la case de publication automatique après l'examen.
   Sinon, vous aurez 30 jours pour publier vous-même, après quoi la version repasse en brouillon.
2. L'examen dure en général quelques jours, parfois plus. Google vous écrit à la fin.
3. En cas de refus, l'e-mail indique la règle en cause : envoyez-moi le message.
4. Une fois l'extension publiée, copiez son lien dans le tableau de bord. Il a la forme `https://chromewebstore.google.com/detail/passe-partout/<identifiant>`.
5. Ajoutez ce lien au début du [README.md](README.md), à la place de « lien à venir ».
6. Partagez-le.

## Publier une mise à jour (par exemple la 1.2.0)

1. Vérifiez le numéro de version dans `package.json` (`1.2.0`). Chaque nouvelle version doit avoir un numéro plus grand.
2. Lancez `node scripts\build.mjs`.
3. Dans le tableau de bord, onglet **Package**, cliquez sur **Importer un nouveau package** (*Upload new package*), puis choisissez `dist\passe-partout-1.2.0.zip`.
4. Mettez à jour la fiche :
   - la description (nouvelle version, plus de 100 établissements) ;
   - les captures (`store\capture-*.png`) ;
   - dans **Privacy practices**, les justifications de `scripting` et des autorisations d'hôte facultatives ; `offscreen` n'est plus demandé.
5. Soumettez à nouveau. Chaque mise à jour repasse par l'examen.
6. Une fois la version publiée, Chrome met l'extension à jour tout seul chez vos collègues.

Si la version précédente est encore en cours d'examen, le tableau de bord peut demander d'attendre la fin de cet examen, ou de l'annuler.

## Resoumettre après un refus (par exemple « Yellow Argon »)

« Yellow Argon » vise une description jugée trop chargée en mots-clés ou en noms de marques. La fiche a été corrigée :
plus de liste d'éditeurs, de revues ni d'établissements.

1. Onglet **Package** : si le paquet refusé est toujours là, gardez-le ; sinon, importez `dist\passe-partout-1.2.0.zip`
   (déjà construit : ne relancez pas le build pour cette resoumission).
2. Onglet **Store listing** : remplacez **toute** la description par celle de la fiche (section « Description »).
3. Vérifiez les autres textes (résumé, justifications) : ils n'ont pas changé.
4. **Ne remplacez pas les captures** déjà envoyées : celles du dossier `store\` montrent maintenant la 1.3.0.
5. **Envoyer pour examen**.

## Mise à jour 1.3.0 (plus tard, une fois la 1.2.0 publiée)

1. Onglet **Package** → **Importer un nouveau package** → `dist\passe-partout-1.3.0.zip`.
2. Fiche et pratiques de confidentialité : appliquez les changements de la section « Mise à jour 1.3.0 »
   de [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md).
3. Remplacez les cinq captures par les nouvelles (`store\capture-*.png`) : elles montrent les références sans DOI,
   l'export, le bouton « Info » et le sélecteur d'établissement.
4. **Envoyer pour examen**.
