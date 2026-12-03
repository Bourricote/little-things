Type: grilling
Status: resolved

# Prototyper l'expérience principale

## Question

Produire un prototype de basse fidélité couvrant l'ajout rapide d'un petit bonheur, le rappel du soir, le calendrier et la recherche. Décider de l'organisation des écrans, du nombre d'étapes d'ajout, de la gestion d'une photo et des actions principales d'édition/suppression/export.

Blocked by: 02-data-model

## Answer

### Niveau du livrable

- Le ticket produit un prototype interactif détaillé et navigable.
- Le prototype reste orienté validation UX : il ne constitue pas encore l'implémentation React de production.
- La priorité visuelle est la lisibilité mobile, avec adaptation responsive.

### Organisation des écrans

- L'application ouvre sur l'écran **Aujourd'hui**.
- Cet écran présente les petits bonheurs du jour et une action principale pour en ajouter un.
- La navigation principale contient quatre destinations :
  - Aujourd'hui ;
  - Journal ;
  - Recherche ;
  - Réglages.
- Exporter et Restaurer sont accessibles dans Réglages.

### Ajout rapide

- L'ajout tient dans une vue compacte à une seule étape.
- Les champs sont :
  - `text` obligatoire ;
  - `title` facultatif ;
  - date locale préremplie ;
  - photo facultative.
- Une photo peut être prise ou choisie depuis la galerie.
- Le prototype doit permettre d'afficher un aperçu, de retirer la photo et de visualiser les erreurs de format ou de taille.
- L'action principale est Enregistrer.

### Rappel du soir

- Lorsque le rappel est dû, l'écran Aujourd'hui affiche une carte dédiée.
- Cette carte utilise le petit bonheur du jour ou jusqu'à trois souvenirs des sept derniers jours selon les règles du ticket 3.
- Elle propose une action directe pour ajouter un petit bonheur.

### Journal et calendrier

- Le Journal regroupe les petits bonheurs par `localDate`.
- Les dates sont triées de la plus récente à la plus ancienne.
- Chaque entrée affiche au minimum un titre ou extrait du texte, la date et l'éventuelle photo.
- Le Journal contient un sélecteur mensuel permettant de filtrer une date.
- La sélection d'une date vide affiche un état explicite.

### Recherche

- La recherche porte sur le titre et le texte.
- Les résultats sont filtrés progressivement pendant la saisie.
- Ils sont triés par `localDate` décroissante.
- Un état sans résultat propose une piste utile plutôt qu'une page vide.

### États vides

- Chaque liste ou recherche vide possède un message explicite.
- Lorsqu'une action est possible, l'état vide propose directement la navigation adaptée.

### Détail, édition et suppression

- Une carte ouvre une vue détail plein écran ou modale.
- Le détail affiche le texte complet, le titre, la date, la photo et les actions Modifier/Supprimer.
- Modifier réutilise la vue compacte d'ajout.
- `localDate` reste figée à la création et n'est pas modifiable.
- Modifier recalcule `updatedAtUtc`.
- Supprimer demande une confirmation explicite.
- La confirmation précise que la suppression est définitive et qu'elle purge le bonheur et sa photo.
- Aucun statut supprimé, corbeille ou annulation n'est proposé en v1.

### Sauvegarde et restauration

- Exporter et Restaurer utilisent les emplacements et confirmations décidés au ticket 4.
- Exporter lance le téléchargement de l'archive ZIP.
- Restaurer ouvre le sélecteur de fichier puis affiche résumé et avertissement avant remplacement.

### Responsive et thème

- Le prototype est conçu mobile-first.
- Les zones tactiles sont suffisamment grandes pour les actions principales.
- La navigation principale est placée en bas lorsque l'espace l'exige.
- Le thème clair/sombre peut être représenté si nécessaire.
- Aucun thème personnalisé ou système avancé de personnalisation n'est ajouté en v1.

### Parcours couverts

Le prototype interactif doit permettre de parcourir :

- ajouter un petit bonheur ;
- modifier un petit bonheur ;
- supprimer un petit bonheur ;
- afficher le rappel du soir ;
- parcourir le Journal ;
- utiliser le calendrier ;
- rechercher ;
- exporter ;
- restaurer.
