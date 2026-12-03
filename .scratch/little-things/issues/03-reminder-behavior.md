Type: grilling
Status: resolved

# Spécifier le comportement du rappel du soir

## Question

Décider de l'algorithme exact du rappel configurable : heure par défaut, changement de zone horaire, comportement après minuit, cas où une journée contient des éléments, sélection aléatoire limitée à trois éléments sur les sept derniers jours, et évitement de répétitions trop proches.

## Answer

### Heure et configuration

- L'heure par défaut du rappel quotidien est 20 h 30 dans le fuseau horaire local.
- L'utilisateur peut modifier cette heure dans les réglages.
- Après un changement de zone horaire, l'heure configurée est recalculée dans le nouveau fuseau local. Les dates locales des petits bonheurs ne sont pas recalculées.

### Contenu du rappel

- Si le jour courant contient des petits bonheurs, le rappel affiche tous ceux dont `localDate` correspond à la date locale courante.
- Les souvenirs du jour ne sont ni limités à trois ni soumis à l'évitement des répétitions.
- Sinon, le rappel sélectionne jusqu'à trois petits bonheurs parmi les sept dates locales précédant le jour courant, exclusivement.
- Tous les candidats disponibles sont affichés si leur nombre est inférieur à trois.
- Le tirage est aléatoire et simple côté navigateur.

### Évitement des répétitions

- La sélection historique évite les petits bonheurs affichés lors des deux rappels précédents.
- L'application conserve uniquement l'historique des deux derniers rappels ayant produit une sélection historique.
- Si moins de trois candidats restent disponibles après cet évitement, tous les candidats disponibles peuvent être réutilisés.

### Récurrence et affichage

- Le rappel est mémorisé une fois par date locale via `lastReminderShownDate`.
- Il peut être affiché immédiatement si l'application est ouverte après 20 h 30 le jour courant mais avant minuit.
- Au plus une relance automatique est effectuée par date locale.
- À minuit local, la date courante change et un rappel peut être préparé pour le nouveau jour.
- Le rappel déjà ouvert reste lié à la date courante au moment de son lancement jusqu'au prochain lancement.

### Notification et ouverture

- Les capacités locales compatibles peuvent planifier une notification système à l'heure configurée.
- Le clic sur une notification ouvre directement l'écran du rappel.
- Une notification manquée n'est pas recréée avec une heure passée.
- Si l'application reste fermée après l'heure prévue, une relance visible est proposée au prochain lancement.
- Si les notifications sont refusées, bloquées ou indisponibles, l'application utilise uniquement la relance visible à l'ouverture.

Blocked by: 01-pwa-notifications, 02-data-model
