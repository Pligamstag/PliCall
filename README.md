# Pli Call

Application statique de visioconférence PeerJS. Le fichier `index.html` est à la racine ; les feuilles de style sont dans `css/` et les scripts dans `js/`.

## Déploiement

Déployer le contenu du dossier (ou de l’archive) comme site statique, sans étape de compilation :

- **Netlify** : importer le dépôt ou déposer le dossier `final` ; le fichier `netlify.toml` configure le répertoire publié.
- **GitHub Pages** : publier la branche et le dossier contenant `index.html` (racine ou `/docs`, selon le réglage Pages).
- **Vercel** : importer le dépôt et choisir le preset « Other » ; aucune commande de build, racine du projet comme sortie.

L’accès à la caméra et au microphone requiert **HTTPS** (ou `localhost` en développement) et l’autorisation de l’utilisateur. Les appels WebRTC exigent aussi un réseau compatible.

## Limites opérationnelles

PeerJS et le serveur public de signalisation/STUN/TURN configuré dans les scripts nécessitent une connexion Internet et peuvent être soumis à disponibilité, limites ou changements externes. Pour une exploitation durable, configurer et surveiller ses propres services de signalisation et relais TURN dans le code applicatif. Les fonctions d’arrière-plan chargent MediaPipe depuis un CDN au moment de l’usage. Aucun service worker n’est installé afin de ne pas mettre en cache les réponses ou scripts réseau PeerJS/WebRTC.

## Vérification locale

Servir le dossier via HTTP, par exemple :

```sh
python3 -m http.server 8000
```

Puis ouvrir `http://localhost:8000`. Les appels média sur `localhost` bénéficient du contexte sécurisé local du navigateur.
