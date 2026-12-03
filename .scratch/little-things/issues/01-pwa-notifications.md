Type: research
Status: resolved

# Déterminer les capacités PWA de rappel sur smartphone

## Question

Sur Android et iOS, quelles capacités permettent de livrer un rappel quotidien à 20 h 30 pour une PWA installée sur l'écran d'accueil ? Décider de la stratégie à utiliser pour les notifications locales ou navigateur, du rappel visible à l'ouverture, des limites hors ligne et des exigences d'installation.

Blocages initiaux : aucun.

## Answer

- Les notifications mobiles persistantes doivent être créées par un Service Worker; `Notification()` dans une page ne reste pas fiable sur mobile.
- Le navigateur demande l'autorisation avec `Notification.requestPermission()` lors d'une action utilisateur. Sans autorisation, l'application doit offrir un rappel visible à l'ouverture.
- Une PWA installée peut avoir des notifications système sur les plateformes compatibles, mais la planification locale exacte à 20 h 30 n'est pas garantie uniquement par les APIs du navigateur.
- La Push API reçoit des notifications depuis un serveur. Elle ne permet pas seule de remplacer un backend dans la v1; pour une livraison fiable hors serveur, il faut combiner une planification locale ou accepter que le rappel dépend de l'application ouverte.
- La PWA doit être servie en HTTPS (ou en localhost pour le développement) et disposer d'un manifeste pour l'installation. L'expérience de notification et d'installation varie selon Android/iOS et selon que l'application tourne en navigateur ou depuis l'écran d'accueil.
- Décision provisoire pour la v1 : demander la permission au bon moment, essayer les capacités locales compatibles, sinon afficher le rappel au prochain lancement. Ne pas prévoir de serveur de notification avant que les tests réels Android/iOS aient confirmé qu'un autre niveau de fiabilité est nécessaire.

## Sources

- https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API
- https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
