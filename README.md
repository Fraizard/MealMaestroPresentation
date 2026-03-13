# MealMaestroCV

Application full-stack de planification de repas et gestion nutritionnelle, pensée pour un usage réel en foyer/colocation.

## Aperçu

MealMaestro combine :
- une API Node.js/Express robuste (auth JWT, validation Joi, architecture en couches),
- une app mobile React Native/Expo TypeScript,
- une base relationnelle pilotée par Sequelize.

Fonctionnalités principales :
- gestion de recettes,
- planification de repas,
- génération de listes de courses,
- suivi de stock,
- gestion collaborative par foyer,
- support de suggestions assistées par IA.

## Stack technique

- Backend : Node.js, Express, Sequelize, MariaDB/PostgreSQL
- Frontend : React Native, Expo, TypeScript, Zustand
- Authentification : JWT (access + refresh), Google OAuth
- Validation / qualité : Joi, middleware d’erreurs centralisé

## Architecture du dépôt

```
.
├── mealmaestro-api/      # API Express
├── mealmaestro-app/      # Application mobile Expo
└── database/             # Schéma et migrations SQL
```

## Démarrage local

### 1) API

```bash
cd mealmaestro-api
npm install
cp .env.example .env
npm run dev
```

### 2) Application mobile

```bash
cd mealmaestro-app
npm install
npx expo start
```

## Sécurité (publication CV)

Ce dépôt public est volontairement assaini :
- aucun secret runtime n’est versionné,
- aucun fichier `.env` n’est inclus,
- aucun artefact de build / logs / uploads n’est inclus,
- la configuration se fait uniquement via variables d’environnement locales.

## Ce que ce projet démontre

- Conception API REST modulaire
- Gestion d’authentification sécurisée
- Développement mobile cross-platform
- Structuration monorepo pragmatique
- Intégration de services externes (OpenFoodFacts, IA)

## Auteur

Projet réalisé dans le cadre d’un portfolio d’ingénierie logicielle.
