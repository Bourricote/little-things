# Little things

PWA mobile-first pour conserver des petits bonheurs.

## Développement

```powershell
npm install
npm run dev
```

## Validation

```powershell
npm test
npm run lint
npm run build
```

## Déploiement

Déployer le contenu de `dist/` sur un hébergement HTTPS. La PWA, le manifeste et le Service Worker nécessitent un contexte sécurisé; les domaines HTTP locaux sont réservés aux tests et aux outils de développement.

### GitHub Pages

Le dépôt `little-things` est publié sous `/little-things/` sur GitHub Pages. Le build GitHub Actions choisit automatiquement ce préfixe et les chemins du manifeste et du Service Worker sont relatifs à la portée de l’application.

1. Dans GitHub, ouvrir **Settings → Pages** et sélectionner **GitHub Actions** comme source de déploiement.
2. Pousser les changements sur `main`. Le workflow `.github/workflows/deploy.yml` construit `dist/` et le publie.
3. Vérifier le résultat dans l’onglet **Actions**, puis ouvrir <https://bourricote.github.io/little-things/>.

En local, `npm run dev` et `npm run build` conservent une base `/`.
