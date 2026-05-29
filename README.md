# XomaxX — Gestion de Produits

Dashboard de gestion de produits : interface web (frontend) connectée à une API REST
via un proxy Node.js qui résout le problème CORS. CRUD complet, filtres, recherche et
interface moderne.

## Structure du projet

```
xomaxx/
├── server.js          ← serveur Node + proxy API
├── package.json
└── public/
    ├── index.html     ← structure HTML
    ├── style.css      ← tout le design
    └── app.js         ← toute la logique JS
```

## Lancer le projet

### 1. Installer les dépendances (une seule fois)
```bash
npm install
```

### 2. Démarrer le serveur
```bash
npm start
```

### 3. Ouvrir dans le navigateur
```
http://localhost:3000
```

## Fonctionnalités

- **Catalogue** — affichage de tous les produits avec stats en temps réel
- **Recherche** — par nom ou catégorie
- **Filtres** — par catégorie, prix max
- **Tri** — nom, prix, quantité (asc/desc)
- **Pagination** — 9 produits par page
- **Fiche produit** — détail complet (GET /products/:id)
- **Ajouter** — formulaire POST avec gestion d'erreur (ID déjà existant)
- **Modifier** — formulaire pré-rempli (PUT /products/:id)
- **Supprimer** — modal de confirmation (DELETE /products/:id)
- **Stock** — onglets Disponibles / Stock faible / Rupture + valeur totale

## API utilisées

| Méthode | Endpoint | Usage |
|---------|----------|-------|
| GET | /products | Catalogue complet |
| GET | /products/:id | Fiche produit |
| POST | /products | Ajouter un produit |
| PUT | /products/:id | Modifier un produit |
| DELETE | /products/:id | Supprimer un produit |
| GET | /products/available | Produits disponibles |
| GET | /products/low-stock | Stock faible |
| GET | /products/out-of-stock | Rupture de stock |
| GET | /products/stock-value | Valeur totale du stock |

## Variables d'environnement

| Variable | Défaut | Description |
|----------|--------|-------------|
| `PORT` | `3000` | Port d'écoute du serveur |
| `API_BASE` | `https://apipostman.onrender.com/api` | URL de l'API distante |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Origines CORS autorisées (séparées par des virgules) |

## Crédits

Frontend développé par moi, API REST développée par mon collègue.
