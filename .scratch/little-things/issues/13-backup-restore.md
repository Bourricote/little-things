# 13: Exporter et restaurer les petits bonheurs

**What to build:** Depuis Réglages, l'utilisateur peut exporter ses petits bonheurs dans une archive ZIP puis restaurer une archive en remplaçant ses données locales de façon sûre.

**Blocked by:** 10 — Joindre une photo à un petit bonheur.

**Status:** ready-for-agent

- [ ] L'export manuel crée une archive ZIP avec les données, le manifeste versionné et les photos disponibles.
- [ ] La restauration prévalide l'archive et affiche un résumé ainsi qu'un avertissement avant le remplacement complet.
- [ ] Les archives inconnues, invalides, incohérentes ou trop volumineuses sont rejetées avant écriture; les photos absentes sont restaurées en placeholders lorsque les données du petit bonheur restent valides.
- [ ] Le remplacement est atomique : une erreur conserve toutes les données locales précédentes, et la réussite indique le bilan de restauration.
