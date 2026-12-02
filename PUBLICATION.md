# Publier Passe-Partout sur le Chrome Web Store (visibilité « Non répertoriée »)

Guide pas à pas. Les textes à copier-coller sont dans [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md).
Comptez environ 30 minutes, puis quelques jours d'examen par Google.

« Non répertoriée » : l'extension n'apparaît pas dans les recherches du Store ; seules les personnes
qui ont le lien peuvent l'installer. C'est ce qu'il faut pour la partager entre co-internes.

## 0. Avant de commencer

1. La version web doit être en ligne (GitHub Pages) : la fiche du Store renvoie vers sa page de confidentialité,
   `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`. Vérifiez qu'elle s'affiche.
2. Préparez le paquet : dans PowerShell, dans le dossier du projet, lancez

   ```powershell
   node scripts\build.mjs
   ```

   Le fichier à envoyer est `dist\passe-partout-1.0.1.zip`.

## 1. Créer le compte développeur (une seule fois)

1. Ouvrez https://chrome.google.com/webstore/devconsole et connectez-vous avec le compte Google qui publiera.
   Google exige la **validation en deux étapes** sur ce compte : activez-la si on vous le demande.
2. Acceptez le contrat des développeurs.
3. Payez les **frais d'inscription uniques** (5 dollars US au moment où ce guide est écrit, montant affiché sur la page).
   C'est vous qui saisissez votre moyen de paiement.
4. Dans **Compte** (*Account*) :
   - **Nom de l'éditeur** (*Publisher name*) : `Alex B`. C'est le nom affiché sur la fiche.
   - **Adresse e-mail de contact** : elle doit être vérifiée (Google envoie un e-mail). Elle peut apparaître sur la fiche :
     si vous ne voulez pas y montrer votre adresse personnelle, utilisez une adresse dédiée.
   - **Statut de commerçant** (*Trader status*, exigé par la réglementation européenne) : déclarez-vous
     **non-commerçant** (*Non-trader*). L'extension est gratuite et sans activité commerciale.

## 2. Envoyer le paquet

1. Dans le tableau de bord, cliquez sur **Nouvel élément** (*New item*).
2. Choisissez `dist\passe-partout-1.0.1.zip`.
3. Le tableau de bord de l'extension s'ouvre, avec plusieurs onglets à remplir.

## 3. Onglet « Store listing » (fiche)

Recopiez depuis [store/fiche-chrome-web-store.md](store/fiche-chrome-web-store.md) :

- description, catégorie (**Outils**) et langue (**Français**) ;
- icône : `store\icone-128.png` ;
- captures d'écran : les trois fichiers `store\capture-*.png` ;
- petite vignette promotionnelle : `store\vignette-440x280.png` ;
- site Web et URL d'assistance.

N'ajoutez aucun logo de l'université : la fiche doit rester clairement non officielle.

## 4. Onglet « Privacy practices » (pratiques de confidentialité)

1. **Objectif unique** : collez le texte de la fiche.
2. **Justification des autorisations** : une justification par autorisation (`contextMenus`, `storage`, `activeTab`,
   `clipboardRead`, `clipboardWrite`, `offscreen`), à coller depuis le tableau de la fiche.
3. **Code distant** : « Non ».
4. **Utilisation des données** : cochez seulement **Contenu du site Web**, puis les trois certifications
   (pas de vente, pas d'usage sans rapport, pas d'évaluation de solvabilité). Les raisons sont expliquées dans la fiche.
5. **URL des règles de confidentialité** : `https://passe-partout-ub.github.io/passe-partout/confidentialite.html`
6. Enregistrez (*Save draft*).

## 5. Onglet « Distribution »

- **Gratuit**.
- **Visibilité** : **Non répertoriée** (*Unlisted*).
- **Régions** : toutes.

## 6. Soumettre

1. Cliquez sur **Envoyer pour examen** (*Submit for review*).
   - Si une case propose de publier automatiquement après l'examen, vous pouvez la laisser cochée.
2. L'examen dure en général de quelques jours à une semaine. Google vous écrit à la fin.
3. En cas de refus, l'e-mail indique la règle en cause. Le plus souvent, il suffit de préciser une justification :
   envoyez-moi le message.

## 7. Partager le lien

Une fois l'extension publiée, son lien figure dans le tableau de bord. Il a la forme
`https://chromewebstore.google.com/detail/passe-partout/<identifiant>`.

1. Copiez ce lien.
2. Ajoutez-le au début du [README.md](README.md) : remplacez la ligne « lien à venir ».
3. Partagez-le avec vos co-internes. Ils cliquent sur **Ajouter à Chrome**, puis épinglent l'icône.

## Publier une mise à jour plus tard

1. Augmentez le numéro de version dans `package.json` (par exemple `1.0.1`).
2. Lancez `node scripts\build.mjs`.
3. Dans le tableau de bord, onglet **Package**, cliquez sur **Importer un nouveau package** (*Upload new package*),
   puis choisissez le nouveau zip et soumettez à nouveau.
4. Chrome met à jour l'extension tout seul chez vos collègues, en quelques heures.
