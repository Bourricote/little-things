Type: grilling
Status: resolved

# Définir le modèle local des petits bonheurs

## Question

Décider du contrat local minimal pour les petits bonheurs : identité stable, titre, texte, date locale, photo, heure de création, heure de modification et suppression. Préciser les scénarios de date, fuseau horaire, changement d'appareil, suppression définitive et préparation à une future synchronisation.

## Answer

### Identité et contenu

- Chaque petit bonheur possède un `stableId` UUID stable.
- `text` est obligatoire, est une chaîne non vide après suppression des espaces périphériques, et est limité à 10 000 caractères.
- `title` est facultatif et limité à 120 caractères.

### Temps et date locale

- `occurredAtUtc` est le timestamp UTC ISO-8601 représentant le moment de création.
- `localDate` est une clé `YYYY-MM-DD` figée lors de la création dans le fuseau horaire local de l'utilisateur.
- Un changement de fuseau horaire ou de périphérique ne recalcule ni ne modifie `localDate`.
- Pour afficher « aujourd'hui », l'application compare `localDate` à la date locale courante.
- `createdAtUtc` et `updatedAtUtc` sont des timestamps UTC ISO-8601.

### Photo

- La photo est facultative et stockée séparément du petit bonheur.
- Une photo est limitée à 10 Mo et aux formats JPEG, PNG et WebP.
- Son contrat contient au minimum `photoId`, `mimeType`, `byteSize`, `width` et `height`, avec `width` et `height` optionnels.
- Une photo absente ou illisible est représentée par un placeholder dans l'interface.

### Suppression

- La suppression est définitive en v1 : elle purge immédiatement le petit bonheur et sa photo.
- Aucun `deletedAt` ni tombstone n'est persistant en v1.

### Stockage et évolution

- Le contrat minimal est : `stableId`, `text`, `title?`, `localDate`, `occurredAtUtc`, `createdAtUtc`, `updatedAtUtc`, `photo?`, `schemaVersion`.
- `schemaVersion` est conservé dans la base et les exports.
- Les migrations sont transactionnelles et les données sont validées avant écriture.
- Un enregistrement invalide est signalé à l'utilisateur et n'est pas écrasé silencieusement.
- Le journal est trié par `localDate` décroissante, puis `createdAtUtc` décroissante, puis `stableId` pour départager les égalités.

### Changement d'appareil

- En v1, le changement d'appareil passe exclusivement par sauvegarde/export et restauration.
- Aucun synchronisation cloud, compte ou résolution automatique des conflits n'est prévu.
- Le modèle conserve néanmoins des identifiants stables et une séparation photo/données pour préparer une future synchronisation.
