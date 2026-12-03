# Little things - map

## Destination

Obtenir une PWA Little things installable sur smartphone, privée, mono-utilisateur et utilisable hors ligne, avec journal quotidien, rappel du soir et sauvegarde restaurable.

## Notes

- Utiliser les termes du domaine de `GLOSSARY.md`.
- PWA React/TypeScript, Service Worker et IndexedDB comme direction technique proposée.
- La v1 reste sans compte, backend public, synchronisation, partage ou multi-utilisateur.
- Préparer des identifiants stables et une couche de données isolée pour une migration future.
- Les rappels sont notamment soumis aux contraintes des PWA sur Android/iOS.

## Decisions so far

- [Déterminer les capacités PWA de rappel sur smartphone](issues/01-pwa-notifications.md): la v1 doit utiliser les notifications locales compatibles et une relance visible à l'ouverture; un serveur Push est hors périmètre.
- [Définir le modèle local des petits bonheurs](issues/02-data-model.md): chaque bonheur utilise un UUID stable, un timestamp UTC, une date locale figée, une photo séparée limitée à 10 Mo, une suppression définitive et une migration transactionnelle; aucune synchronisation cloud en v1.
- [Spécifier le comportement du rappel du soir](issues/03-reminder-behavior.md): rappel à 20 h 30 configurable, contenu du jour ou jusqu'à trois souvenirs des sept jours précédents, évitement des deux derniers rappels et relance visible au prochain lancement si nécessaire.
- [Concevoir sauvegarde, export et restauration](issues/04-backup-restore.md): export/import ZIP manuels, remplacement confirmé avec validation atomique, photos manquantes restaurées en placeholders et aucune sauvegarde automatique en v1.
- [Valider la couche de stockage hors ligne et évolutive](issues/05-storage-architecture.md): React/TypeScript utilise IndexedDB via un repository isolé, avec stores séparés, transaction atomique, migrations séquentielles, Service Worker de shell hors ligne et aucune synchronisation en v1.
- [Prototyper l'expérience principale](issues/06-main-experience.md): un prototype interactif mobile couvre Aujourd'hui, l'ajout rapide, le rappel, le Journal/calendrier, la recherche, l'édition/suppression et les sauvegardes depuis les Réglages.

## Not yet specified

- Contraintes exactes des notifications locales sur chaque navigateur et téléphone cible.
- Stratégie de migration d'une installation locale vers une future synchronisation cloud.

## Out of scope

- Compte cloud, synchronisation, partage et droits multi-utilisateur dans la v1.
- Fonctionnalités sociales ou réseau public.
- Hébergement public obligatoire ou serveur applicatif dans la v1.
