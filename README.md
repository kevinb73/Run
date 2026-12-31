# Run Coach

Application iPhone (PWA) qui génère des plans d'entraînement course à pied personnalisés et adaptatifs,
sans abonnement. Données stockées localement sur le téléphone.

## Fonctionnalités (v0.1)

- **Questionnaire** : distance (5 km → marathon), date, objectif chrono, niveau, chrono de référence, volume actuel, jours disponibles.
- **Moteur de plan** (`app/js/engine/`) :
  - Allures calculées avec le modèle **VDOT** (Daniels) : endurance, marathon, seuil, VMA, vitesse, allure course.
  - **Périodisation** inversée depuis la date de course : Fondation → Développement → Spécifique → Affûtage.
  - Volume progressif (~+7 %/semaine), **semaine allégée toutes les 4 semaines**, sortie longue en rampe plafonnée selon la distance.
  - 1 à 2 séances de qualité/semaine selon le niveau, placées loin de la sortie longue.
  - Détection d'objectif irréaliste avec proposition d'un chrono atteignable.
- **Adaptation type coach** : retour après chaque séance (facile / correct / dur + km réels). Le bouton « Réajuster » recalcule les semaines à venir (allures, volume). Un nouveau chrono recalibre tout le plan.
- Séances décrites en **étapes structurées** (échauffement, répétitions, récupérations, allures cibles) : format prévu pour la conversion en séance Garmin.
- Fonctionne hors ligne, export/import de sauvegarde JSON.

## Flâne (app voyage)

`app/voyage/` : application séparée, publiée à l'adresse `…/voyage/`. On saisit l'adresse du logement, elle génère un planning de visites
selon le rythme (tranquille, équilibré, cadencé) et la part de lieux peu touristiques. Sans clé d'API ; un service en ligne ne sert qu'aux voyages partagés.

- `js/engine.js` : choix des lieux, répartition par quartier, ordre de visite, horaires (fonctions pures, `tests/voyage.test.mjs`).
- `js/hours.js` : horaires d'ouverture OSM ; en cas de doute, « inconnu ».
- `js/food.js` : idées pour les pauses (OSM : cuisine, terrasse, horaires ; pas d'avis ni de prix).
- `js/pdf.js` : programme en PDF, fabriqué sur le téléphone (jsPDF, police DejaVu).
- `js/guide.js` : guide libre Wikivoyage, qui fait passer devant ce qui se visite vraiment (horaires, prix, quartiers).
- `js/booking.js` : billets et réservations. `js/weather.js` : prévisions Open-Meteo et échange de journées.
- `js/share.js` : copie dans un lien, sauvegarde en fichier. `js/sync.js` : voyages partagés, chiffrés sur le téléphone et fusionnés jour par jour ; service dans `server/flane/` (fonction et table Supabase, déployées à la main).
- `js/api.js` : Photon/Nominatim (adresses), Wikidata + Wikipédia (notoriété, photos), OpenStreetMap (horaires, petits lieux). Une source en panne n'empêche pas de créer un planning.

## Minuit moins une (jeu du Nouvel An)

`app/minuit/` : application séparée, publiée à l'adresse `…/minuit/`. De 2 à 8 joueurs, chacun sur son téléphone, par un simple lien ou un QR code. Six manches, chacune lancée quand tout le monde a touché « J'ai compris ».

- `js/engine.js` : règles (fonctions pures, `tests/minuit.test.mjs`). Le téléphone qui crée la partie la fait tourner ; les autres reçoivent une vue sans les réponses.
- `js/net.js` : diffusion en direct par Supabase Realtime (canal « broadcast » : aucune table, rien n'est stocké). Réglage dans `js/config.js` ; vide, seul l'essai avec des robots marche.
- `js/questions.js` : toutes les questions, prêtes à jouer. `js/qrcode.js` : qrcode-generator (Kazuhiko Arase, licence MIT), pour rejoindre en scannant.

**Retirer le jeu après le Nouvel An** : tout tient dans un dossier, rien d'autre n'en dépend et rien n'est à nettoyer côté Supabase.
`git rm -r app/minuit tests/minuit.test.mjs tests/e2e/minuit.e2e.mjs`, supprimer cette section, publier.

## Bacs (sorties rap français et reggaeton)

`app/bacs/` : application séparée, publiée à l'adresse `…/bacs/`. Albums, EP et singles jour par jour, extraits de 30 secondes, ouverture dans Deezer, artistes suivis (gardés sur le téléphone).

- `server/bacs/scan.mjs` : robot qui interroge l'API publique de Deezer (sans clé). `regles.mjs` : tri (album ou single, doublons, qui entre dans quelle catégorie), fonctions pures, `tests/bacs.test.mjs`.
- `server/bacs/artistes.json` : artistes de départ et liste `exclus`. Le robot en trouve d'autres seul : artistes reliés à plusieurs artistes suivis, étiquetés rap, avec des enregistrements déposés en France, Belgique ou Suisse.
- `.github/workflows/bacs.yml` : relevé toutes les 3 heures, et autour de minuit la nuit de jeudi à vendredi. La base est publiée sur la branche `bacs-donnees` ; `app/bacs/donnees/` est la copie de départ et de secours.
- `server/bacs/playlists.py` : playlists par usage (run, road trip, apéro, muscu, tard le soir). Tempo et énergie mesurés sur les extraits, popularité donnée par Deezer. `playlists-deezer.json` : lien vers une playlist Deezer existante, par exemple `{"run-mix": "123456"}`.
- `server/bacs/concerts.mjs` : concerts en France des artistes suivis, avec lien de billetterie (API officielle Ticketmaster). Demande une clé gratuite, rangée dans le secret GitHub `TICKETMASTER_KEY` ; sans clé, l'étape est ignorée.
- « À ne pas rater » : sorties de la semaine des artistes suivis et des artistes à plus d'un million de fans (`GROS` dans `js/base.js`). « Top du mois » : popularité Deezer, relue à chaque passage pendant 30 jours. L'onglet Concerts reste caché tant qu'aucune date n'est relevée.
- `server/bacs/podcasts.mjs` : podcasts francophones, d'après les classements par thème d'Apple (sans clé, 20 demandes par minute). Une « pépite » est un indépendant hors du top 200 général, régulier, avec des épisodes d'au moins un quart d'heure. `js/podcasts.js` : onglet et sélection du jour.
- Un artiste manque ? L'ajouter à `artistes.json`. Homonyme : `Nom#identifiantDeezer`. Hors sujet : son nom ou son identifiant dans `exclus`.

## Installer sur iPhone

1. Le dépôt est publié via GitHub Pages (workflow `.github/workflows/pages.yml`, branche `main`).
   Une fois : *Settings → Pages → Source : GitHub Actions*.
2. Ouvrir l'URL Pages dans **Safari** → bouton Partager → **Sur l'écran d'accueil**.

## Développement

```bash
npm test          # tests du moteur (Node 22, aucune dépendance)
npm run serve     # http://localhost:8080
```

## Feuille de route

Voir **[ROADMAP.md](ROADMAP.md)** : validation terrain, esthétique, coach ChatGPT (MCP), prévention, confort.
