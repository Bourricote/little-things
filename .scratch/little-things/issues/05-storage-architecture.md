Type: grilling
Status: resolved

# Valider la couche de stockage hors ligne et évolutive

## Question

Décider si React/TypeScript avec IndexedDB est adapté à la v1 et comment isoler la couche de données. Définir les responsabilités d'un futur adaptateur de synchronisation, les garanties hors ligne, les limites de stockage, la gestion des données corrompues et la stratégie de migration du schéma.

Blocked by: 01-pwa-notifications, 02-data-model

## Answer

### Architecture retenue

- La v1 utilise React/TypeScript pour l'interface et IndexedDB pour les données locales.
- Les composants React n'accèdent pas directement à IndexedDB.
- Ils passent par une couche repository isolée qui constitue l'API locale applicative.
- Cette couche peut être remplacée plus tard par un adaptateur synchronisé sans faire circuler React dans IndexedDB ou dans un protocole réseau.
- Aucun compte, serveur, synchronisation ou résolution de conflits n'est intégré en v1.

### Magasins IndexedDB

- Les petits bonheurs et les photos sont séparés en object stores dédiés.
- Les métadonnées du bonheur utilisent `stableId` comme identifiant.
- Les photos utilisent `photoId` comme identifiant et sont reliées au bonheur qui les référence.
- Les photos sont stockées sous forme de blobs.
- Les métadonnées contiennent leur type MIME, leur taille et leurs dimensions lorsque disponibles.
- Chaque photo reste limitée à 10 Mo et aux formats JPEG, PNG et WebP.
- Les blobs ne sont pas insérés dans les objets JSON des petits bonheurs.

### Transactions et cohérence

- Les créations, modifications et suppressions liées à un bonheur et sa photo sont exécutées dans des transactions IndexedDB transactionnelles.
- Les données sont validées avant chaque écriture.
- Une donnée invalide est signalée et n'est pas écrasée silencieusement.
- Une photo absente ou illisible ne bloque pas l'affichage des petits bonheurs valides : elle est représentée par un placeholder.
- Une suppression définitive supprime aussi la photo associée lors d'une transaction réussie.

### Erreurs de stockage

- Une saturation du quota IndexedDB est remontée comme une erreur utilisateur explicite.
- Le message propose les actions adaptées, notamment supprimer des données ou exporter les petits bonheurs.
- Les erreurs techniques IndexedDB ne sont pas affichées telles quelles.
- Le repository normalise les erreurs en codes métier, avec un libellé sûr pour l'interface et une cause technique distincte.

### Offline et Service Worker

- Le Service Worker met en cache les ressources nécessaires au shell de la PWA.
- Le cache est borné aux ressources versionnées nécessaires à l'installation et au lancement hors ligne.
- Il ne met pas en cache automatiquement des API ni des données personnelles hors IndexedDB.
- L'ouverture hors ligne utilise les données déjà présentes dans IndexedDB.
- Les rappels compatibles sont gérés conformément aux capacités locales décidées pour le ticket 1.

### Requêtes et réactivité

- Le repository expose des opérations CRUD normalisées et, si nécessaire, des événements ou abonnements permettant à React de rafraîchir le journal après une mutation.
- Les URLs de photo utilisées par l'interface sont temporaires et issues du blob IndexedDB.
- Le journal utilise des index adaptés à `localDate` et `createdAtUtc`.
- Les égalités de tri sont départagées par `stableId`.

### Migrations

- La base IndexedDB conserve une `schemaVersion`.
- Les migrations sont séquentielles et autorisées uniquement entre versions connues.
- Chaque migration s'exécute dans une transaction atomique.
- Une migration échouée conserve l'ancien schéma et bloque l'écriture concernée.
- Une version supérieure ou inconnue bloque l'accès avec un message explicite plutôt qu'une migration silencieuse.
- Les exports conservent `dataSchemaVersion` et permettent une migration séquentielle vers la version courante avant restauration.

### Préparation à une future synchronisation

- Le repository reste la frontière architecturale future.
- Les identifiants `stableId` restent stables.
- Les photos sont séparées des données.
- Les timestamps UTC et la date locale figée sont conservés.
- Le contrat local ne contient aucune logique de compte, de serveur ou de résolution de conflits.
