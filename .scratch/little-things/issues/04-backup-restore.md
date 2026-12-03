Type: grilling
Status: resolved

# Concevoir sauvegarde, export et restauration

## Question

Décider du format et du comportement de l'archive ZIP : structure du manifeste JSON, noms de fichiers photos, métadonnées de version, validation avant restauration, remplacement ou fusion des données existantes, gestion des fichiers manquants et erreurs partielles.

Blocked by: 02-data-model

## Answer

### Format de l'archive

- L'export et la restauration sont des actions manuelles en v1.
- Aucune sauvegarde périodique automatique n'est prévue.
- L'archive est un ZIP lisible sans mot de passe ni chiffrement.
- L'archive contient `data/little-things.json` et un dossier `photos/`.
- Chaque photo est enregistrée sous `photos/<photoId>.<extension>`, avec une extension dérivée de JPEG, PNG ou WebP.
- Une archive inconnue ou dépassant 1 Go est rejetée avant extraction.
- Les fichiers hors des chemins prévus sont rejetés.

### Manifeste

- Le ZIP contient un manifeste JSON aux champs minimaux suivants :
  - `formatVersion`
  - `appId`
  - `exportedAtUtc`
  - `dataSchemaVersion`
  - `littleHappinessCount`
  - `photoCount`
  - `photos`
- Chaque entrée `photos` contient au minimum `photoId`, `mimeType`, `byteSize` et, lorsqu'elles sont disponibles, `width` et `height`.
- La version actuelle du format est acceptée.
- Les schémas plus anciens pris en charge sont migrés.
- Toute version future ou inconnue du format ou du schéma est rejetée.

### Export

- Le navigateur propose un téléchargement nommé avec la date de l'export.
- Une photo absente ou illisible déclenche une confirmation avant export.
- L'export peut être confirmé sans cette photo, mais il doit conserver les données du bonheur et signaler la photo manquante dans l'archive ou son manifeste.
- Les données locales ne sont pas envoyées vers un serveur ou un stockage cloud.

### Validation avant restauration

- La restauration lit le fichier via le sélecteur de fichier local du navigateur.
- L'utilisateur reçoit un résumé du nombre de souvenirs et de photos avant confirmation.
- Le remplacement avertit explicitement que toutes les données locales seront supprimées.
- La prévalidation vérifie :
  - le format et la version du manifeste ;
  - la compatibilité du schéma ;
  - les identifiants dupliqués ;
  - les champs obligatoires et les valeurs invalides ;
  - la cohérence des références entre souvenirs et photos ;
  - les limites de taille ;
  - les fichiers inattendus ;
  - les photos absentes ou illisibles.
- Une photo référencée absente ou illisible est restaurée comme placeholder.
- Les données du bonheur associé sont conservées lorsque cela est possible.
- Une archive dont les données sont invalides, dont les UUID sont dupliqués ou dont les métadonnées nécessaires sont incohérentes est rejetée avant écriture.

### Restauration

- La restauration est un remplacement complet des données locales, pas une fusion.
- L'utilisateur confirme explicitement avant le remplacement.
- L'écriture utilise une migration ou transaction atomique : toute erreur annule la restauration complète et conserve l'état local précédent.
- À la réussite, l'interface affiche le nombre de souvenirs restaurés, de photos restaurées et de photos laissées en placeholder.
- À l'échec, l'interface affiche une erreur explicite et aucune modification partielle n'est laissée.
