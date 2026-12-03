# 12: Afficher le rappel du soir

**What to build:** À l'heure configurée, l'utilisateur retrouve le rappel du soir dans l'application, avec les petits bonheurs du jour ou des souvenirs récents selon les règles définies.

**Blocked by:** 08 — Ajouter et consulter un petit bonheur du jour.

**Status:** ready-for-agent

- [ ] L'utilisateur peut configurer l'heure du rappel, réglée par défaut à 20 h 30 dans son fuseau horaire local.
- [ ] Le rappel présente tous les petits bonheurs du jour ou, si la journée est vide, jusqu'à trois petits bonheurs des sept jours locaux précédents.
- [ ] La sélection historique évite les petits bonheurs des deux derniers rappels historiques, avec réutilisation si nécessaire lorsque les candidats sont insuffisants.
- [ ] Le rappel dû peut apparaître à l'ouverture après l'heure prévue, au plus une fois par date locale; une notification native éventuelle est best-effort et ne remplace pas ce comportement de repli.
