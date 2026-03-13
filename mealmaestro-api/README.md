# MealMaestro API

Backend Node.js/Express pour l'application MealMaestro.

## 🚀 Démarrage

```bash
# Installation des dépendances
npm install

# Copier et configurer les variables d'environnement
cp .env.example .env

# Lancer en développement
npm run dev

# Lancer en production
npm start
```

## 📁 Structure

```
src/
├── config/         # Configuration (DB, auth, IA)
├── controllers/    # Contrôleurs HTTP
├── middleware/     # Middlewares Express
├── models/         # Modèles Sequelize
├── routes/         # Routes Express
├── services/       # Logique métier
├── utils/          # Utilitaires
└── validations/    # Schémas Joi
```

## 🔧 Scripts

| Commande | Description |
|----------|-------------|
| `npm run dev` | Lancer avec hot-reload (nodemon) |
| `npm start` | Lancer en production |
| `npm test` | Lancer les tests |
| `npm run ingredients:off:dry-run -- --file <fichier.jsonl(.gz)>` | Simuler purge + import OpenFoodFacts |
| `npm run ingredients:off:apply -- --file <fichier.jsonl(.gz)>` | Purger puis importer réellement OpenFoodFacts |

## 📝 Variables d'environnement

Voir `.env.example` pour la liste complète.

## 🥗 Reset ingrédients via OpenFoodFacts

Le script `scripts/reset_and_seed_openfoodfacts.js` remplace complètement les ingrédients existants.

- Purge effectuée: `recipe_ingredients`, `stock_items`, `ingredients`
- Neutralisation des références courses: `shopping_items.ingredient_id = NULL`
- Déduplication import: priorité `barcode`, sinon nom normalisé
- Source attendue: fichier OpenFoodFacts en `JSONL/NDJSON` (optionnellement compressé en `.gz`)

### Exemple d'utilisation

```bash
# 0) Source online directe (pas de fichier local requis)
npm run ingredients:off:dry-run -- --url https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz --limit 50000

# 1) Simulation (aucune écriture DB)
npm run ingredients:off:dry-run -- --file /chemin/openfoodfacts.jsonl.gz --limit 50000

# 2) Exécution réelle
npm run ingredients:off:apply -- --file /chemin/openfoodfacts.jsonl.gz

# 3) Exécution réelle directement en ligne
npm run ingredients:off:apply -- --url https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz
```

Options disponibles:

- `--limit <n>`: limite le nombre de lignes lues (utile pour test)
- `--no-purge`: importe sans vider les tables existantes
- `--url <url>`: importe depuis une URL JSONL/JSONL.GZ

Si `--file` et `--url` sont absents, le script utilise automatiquement:

- `https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz`
