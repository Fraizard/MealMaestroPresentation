/**
 * reset_and_seed_openfoodfacts.js
 *
 * Stratégie "Mix" :
 *   1. Génériques — moyenne nutritionnelle par catégorie OFF → 1 entrée par catégorie
 *   2. Marques fortes — whitelist + seuil de popularité (unique_scans_n)
 *
 * Usage:
 *   node scripts/reset_and_seed_openfoodfacts.js --dry-run
 *   node scripts/reset_and_seed_openfoodfacts.js --apply
 *   node scripts/reset_and_seed_openfoodfacts.js --apply --no-purge
 */

const { v4: uuidv4 } = require('uuid');
const { sequelize } = require('../src/config/database');
const { Ingredient } = require('../src/models');

// ─── Configuration ──────────────────────────────────────────────

const API_BASE = 'https://world.openfoodfacts.org';
const API_FIELDS = 'product_name_fr,nutriments,categories_tags,brands,unique_scans_n,code,image_front_url';
const PAGE_SIZE = 100; // max pages OFF par requête
const MAX_PAGES_PER_CATEGORY = 5; // limite pour ne pas surcharger l'API
const REQUEST_DELAY_MS = 350; // politesse envers l'API OFF
const POPULARITY_THRESHOLD = 500; // unique_scans_n minimum pour les marques auto-détectées

// ─── Mapping catégories OFF → catégories app ────────────────────
// Chaque entrée : { tag: OFF category tag, name_fr: nom affiché, appCategory, default_unit }

const CATEGORY_MAP = [
  // === LÉGUMES ===
  { tag: 'en:carrots', name_fr: 'Carotte', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:tomatoes', name_fr: 'Tomate', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:potatoes', name_fr: 'Pomme de terre', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:onions', name_fr: 'Oignon', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:courgettes', name_fr: 'Courgette', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:peppers', name_fr: 'Poivron', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:green-beans', name_fr: 'Haricot vert', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:spinach', name_fr: 'Épinard', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:broccoli', name_fr: 'Brocoli', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:cauliflowers', name_fr: 'Chou-fleur', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:mushrooms', name_fr: 'Champignon', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:leeks', name_fr: 'Poireau', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:salads', name_fr: 'Salade', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:lettuces', name_fr: 'Laitue', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:cucumbers', name_fr: 'Concombre', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:eggplants', name_fr: 'Aubergine', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:peas', name_fr: 'Petit pois', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:sweet-corn', name_fr: 'Maïs doux', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:radishes', name_fr: 'Radis', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:celery', name_fr: 'Céleri', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:artichokes', name_fr: 'Artichaut', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:asparagus', name_fr: 'Asperge', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:beets', name_fr: 'Betterave', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:cabbages', name_fr: 'Chou', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:turnips', name_fr: 'Navet', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:parsnips', name_fr: 'Panais', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:fennel', name_fr: 'Fenouil', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:avocados', name_fr: 'Avocat', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:sweet-potatoes', name_fr: 'Patate douce', appCategory: 'vegetable', default_unit: 'pièce' },
  { tag: 'en:lentils', name_fr: 'Lentilles', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:chickpeas', name_fr: 'Pois chiches', appCategory: 'vegetable', default_unit: 'g' },
  { tag: 'en:dried-beans', name_fr: 'Haricots secs', appCategory: 'vegetable', default_unit: 'g' },

  // === FRUITS ===
  { tag: 'en:apples', name_fr: 'Pomme', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:bananas', name_fr: 'Banane', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:oranges', name_fr: 'Orange', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:strawberries', name_fr: 'Fraise', appCategory: 'fruit', default_unit: 'g' },
  { tag: 'en:grapes', name_fr: 'Raisin', appCategory: 'fruit', default_unit: 'g' },
  { tag: 'en:peaches', name_fr: 'Pêche', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:pears', name_fr: 'Poire', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:lemons', name_fr: 'Citron', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:mangoes', name_fr: 'Mangue', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:pineapples', name_fr: 'Ananas', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:cherries', name_fr: 'Cerise', appCategory: 'fruit', default_unit: 'g' },
  { tag: 'en:kiwis', name_fr: 'Kiwi', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:melons', name_fr: 'Melon', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:watermelons', name_fr: 'Pastèque', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:raspberries', name_fr: 'Framboise', appCategory: 'fruit', default_unit: 'g' },
  { tag: 'en:blueberries', name_fr: 'Myrtille', appCategory: 'fruit', default_unit: 'g' },
  { tag: 'en:plums', name_fr: 'Prune', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:apricots', name_fr: 'Abricot', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:clementines', name_fr: 'Clémentine', appCategory: 'fruit', default_unit: 'pièce' },
  { tag: 'en:coconuts', name_fr: 'Noix de coco', appCategory: 'fruit', default_unit: 'pièce' },

  // === VIANDES ===
  { tag: 'en:chicken-breasts', name_fr: 'Blanc de poulet', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:chicken-thighs', name_fr: 'Cuisse de poulet', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:ground-beef', name_fr: 'Bœuf haché', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:beef-steaks', name_fr: 'Steak de bœuf', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:pork-chops', name_fr: 'Côte de porc', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:pork-loin', name_fr: 'Filet mignon de porc', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:lamb', name_fr: 'Agneau', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:veal', name_fr: 'Veau', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:turkey-breast', name_fr: 'Escalope de dinde', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:duck', name_fr: 'Canard', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:sausages', name_fr: 'Saucisse', appCategory: 'meat', default_unit: 'pièce' },
  { tag: 'en:bacons', name_fr: 'Bacon', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:ham', name_fr: 'Jambon', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:chicken-nuggets', name_fr: 'Nuggets de poulet', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:merguez', name_fr: 'Merguez', appCategory: 'meat', default_unit: 'pièce' },
  { tag: 'en:mince-meat', name_fr: 'Viande hachée', appCategory: 'meat', default_unit: 'g' },
  { tag: 'en:lardons', name_fr: 'Lardons', appCategory: 'meat', default_unit: 'g' },

  // === POISSONS / FRUITS DE MER ===
  { tag: 'en:salmon', name_fr: 'Saumon', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:tuna', name_fr: 'Thon', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:cod', name_fr: 'Cabillaud', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:sardines', name_fr: 'Sardine', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:shrimps', name_fr: 'Crevette', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:mussels', name_fr: 'Moule', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:trout', name_fr: 'Truite', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:mackerel', name_fr: 'Maquereau', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:smoked-salmon', name_fr: 'Saumon fumé', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:surimi', name_fr: 'Surimi', appCategory: 'fish', default_unit: 'g' },
  { tag: 'en:fish-sticks', name_fr: 'Bâtonnet de poisson', appCategory: 'fish', default_unit: 'g' },

  // === PRODUITS LAITIERS ===
  { tag: 'en:milks', name_fr: 'Lait', appCategory: 'dairy', default_unit: 'ml' },
  { tag: 'en:semi-skimmed-milks', name_fr: 'Lait demi-écrémé', appCategory: 'dairy', default_unit: 'ml' },
  { tag: 'en:whole-milks', name_fr: 'Lait entier', appCategory: 'dairy', default_unit: 'ml' },
  { tag: 'en:skimmed-milks', name_fr: 'Lait écrémé', appCategory: 'dairy', default_unit: 'ml' },
  { tag: 'en:butters', name_fr: 'Beurre', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:yogurts', name_fr: 'Yaourt', appCategory: 'dairy', default_unit: 'pièce' },
  { tag: 'en:greek-yogurts', name_fr: 'Yaourt grec', appCategory: 'dairy', default_unit: 'pièce' },
  { tag: 'en:fresh-creams', name_fr: 'Crème fraîche', appCategory: 'dairy', default_unit: 'ml' },
  { tag: 'en:emmental', name_fr: 'Emmental', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:gruyere', name_fr: 'Gruyère', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:comté', name_fr: 'Comté', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:camembert', name_fr: 'Camembert', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:brie', name_fr: 'Brie', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:goat-cheeses', name_fr: 'Fromage de chèvre', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:mozzarella', name_fr: 'Mozzarella', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:parmesan', name_fr: 'Parmesan', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:cream-cheeses', name_fr: 'Fromage frais', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:cottage-cheese', name_fr: 'Cottage cheese', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:eggs', name_fr: 'Œuf', appCategory: 'dairy', default_unit: 'pièce' },
  { tag: 'en:whipped-cream', name_fr: 'Crème chantilly', appCategory: 'dairy', default_unit: 'g' },
  { tag: 'en:grated-cheese', name_fr: 'Fromage râpé', appCategory: 'dairy', default_unit: 'g' },

  // === CÉRÉALES / FÉCULENTS ===
  { tag: 'en:rices', name_fr: 'Riz', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:basmati-rice', name_fr: 'Riz basmati', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:pasta', name_fr: 'Pâtes', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:spaghetti', name_fr: 'Spaghetti', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:penne', name_fr: 'Penne', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:noodles', name_fr: 'Nouilles', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:breads', name_fr: 'Pain', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:baguettes', name_fr: 'Baguette', appCategory: 'grain', default_unit: 'pièce' },
  { tag: 'en:sandwich-breads', name_fr: 'Pain de mie', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:wheat-flours', name_fr: 'Farine de blé', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:oat-flakes', name_fr: 'Flocons d\'avoine', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:couscous', name_fr: 'Couscous', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:quinoa', name_fr: 'Quinoa', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:bulgur', name_fr: 'Boulgour', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:corn-flakes', name_fr: 'Corn flakes', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:muesli', name_fr: 'Muesli', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:tortillas', name_fr: 'Tortilla', appCategory: 'grain', default_unit: 'pièce' },
  { tag: 'en:crackers', name_fr: 'Crackers', appCategory: 'grain', default_unit: 'g' },
  { tag: 'en:semolina', name_fr: 'Semoule', appCategory: 'grain', default_unit: 'g' },

  // === ÉPICES ===
  { tag: 'en:salts', name_fr: 'Sel', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:black-peppers', name_fr: 'Poivre noir', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:paprika', name_fr: 'Paprika', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:cumin', name_fr: 'Cumin', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:turmeric', name_fr: 'Curcuma', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:cinnamon', name_fr: 'Cannelle', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:oregano', name_fr: 'Origan', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:thyme', name_fr: 'Thym', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:basil', name_fr: 'Basilic', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:parsley', name_fr: 'Persil', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:garlic', name_fr: 'Ail', appCategory: 'spice', default_unit: 'pièce' },
  { tag: 'en:ginger', name_fr: 'Gingembre', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:nutmeg', name_fr: 'Noix de muscade', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:curry-powder', name_fr: 'Curry', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:vanilla', name_fr: 'Vanille', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:bay-leaves', name_fr: 'Laurier', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:chili-peppers', name_fr: 'Piment', appCategory: 'spice', default_unit: 'g' },
  { tag: 'en:rosemary', name_fr: 'Romarin', appCategory: 'spice', default_unit: 'g' },

  // === CONDIMENTS / SAUCES ===
  { tag: 'en:olive-oils', name_fr: 'Huile d\'olive', appCategory: 'condiment', default_unit: 'ml' },
  { tag: 'en:sunflower-oils', name_fr: 'Huile de tournesol', appCategory: 'condiment', default_unit: 'ml' },
  { tag: 'en:rapeseed-oils', name_fr: 'Huile de colza', appCategory: 'condiment', default_unit: 'ml' },
  { tag: 'en:vinegars', name_fr: 'Vinaigre', appCategory: 'condiment', default_unit: 'ml' },
  { tag: 'en:balsamic-vinegars', name_fr: 'Vinaigre balsamique', appCategory: 'condiment', default_unit: 'ml' },
  { tag: 'en:mustards', name_fr: 'Moutarde', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:ketchup', name_fr: 'Ketchup', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:mayonnaises', name_fr: 'Mayonnaise', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:tomato-sauces', name_fr: 'Sauce tomate', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:soy-sauces', name_fr: 'Sauce soja', appCategory: 'condiment', default_unit: 'ml' },
  { tag: 'en:pesto', name_fr: 'Pesto', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:tomato-concentrates', name_fr: 'Concentré de tomate', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:honey', name_fr: 'Miel', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:jams', name_fr: 'Confiture', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:sugars', name_fr: 'Sucre', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:coconut-milks', name_fr: 'Lait de coco', appCategory: 'condiment', default_unit: 'ml' },
  { tag: 'en:stocks', name_fr: 'Bouillon cube', appCategory: 'condiment', default_unit: 'pièce' },
  { tag: 'en:canned-tomatoes', name_fr: 'Tomates en conserve', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:peanut-butters', name_fr: 'Beurre de cacahuète', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:chocolate', name_fr: 'Chocolat', appCategory: 'condiment', default_unit: 'g' },
  { tag: 'en:dark-chocolates', name_fr: 'Chocolat noir', appCategory: 'condiment', default_unit: 'g' },

  // === BOISSONS ===
  { tag: 'en:waters', name_fr: 'Eau', appCategory: 'beverage', default_unit: 'ml' },
  { tag: 'en:orange-juices', name_fr: 'Jus d\'orange', appCategory: 'beverage', default_unit: 'ml' },
  { tag: 'en:apple-juices', name_fr: 'Jus de pomme', appCategory: 'beverage', default_unit: 'ml' },
  { tag: 'en:coffees', name_fr: 'Café', appCategory: 'beverage', default_unit: 'g' },
  { tag: 'en:teas', name_fr: 'Thé', appCategory: 'beverage', default_unit: 'g' },
  { tag: 'en:plant-milks', name_fr: 'Boisson végétale', appCategory: 'beverage', default_unit: 'ml' },
  { tag: 'en:soy-milks', name_fr: 'Lait de soja', appCategory: 'beverage', default_unit: 'ml' },
  { tag: 'en:oat-milks', name_fr: 'Lait d\'avoine', appCategory: 'beverage', default_unit: 'ml' },
  { tag: 'en:almond-milks', name_fr: 'Lait d\'amande', appCategory: 'beverage', default_unit: 'ml' },

  // === AUTRES (noix, graines, tofu...) ===
  { tag: 'en:almonds', name_fr: 'Amande', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:walnuts', name_fr: 'Noix', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:hazelnuts', name_fr: 'Noisette', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:cashew-nuts', name_fr: 'Noix de cajou', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:peanuts', name_fr: 'Cacahuète', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:tofu', name_fr: 'Tofu', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:dried-fruits', name_fr: 'Fruits secs', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:olives', name_fr: 'Olives', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:canned-tuna', name_fr: 'Thon en conserve', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:frozen-pizzas', name_fr: 'Pizza surgelée', appCategory: 'other', default_unit: 'g' },
  { tag: 'en:corn-tortilla-chips', name_fr: 'Tortilla chips', appCategory: 'other', default_unit: 'g' },
];

// ─── Marques fortes (whitelist) ──────────────────────────────────
// Produits iconiques importés individuellement

const BRAND_WHITELIST = [
  'Nutella', 'Coca-Cola', 'Pepsi', 'Orangina', 'Oasis',
  'Danone', 'Activia', 'Actimel',
  'Président', 'Elle & Vire', 'Paysan Breton',
  'Kiri', 'La Vache qui rit', 'Babybel', 'Caprice des Dieux',
  'Bonduelle', 'Cassegrain',
  'Barilla', 'Panzani', 'Lustucru',
  'Uncle Ben\'s', 'Ebly',
  'Bonne Maman', 'St Dalfour',
  'Maille', 'Amora', 'Heinz',
  'Tabasco', 'Sriracha',
  'Philadelphia', 'Saint Môret', 'Boursin',
  'Herta', 'Fleury Michon', 'Bordeau Chesnel',
  'Lu', 'BN', 'Belvita', 'Prince',
  'Kinder', 'Ferrero Rocher', 'Lindt',
  'Nestlé', 'KitKat',
  'Tropicana', 'Innocent',
  'Red Bull', 'Monster',
  'Volvic', 'Evian', 'Cristaline', 'Perrier', 'San Pellegrino',
  'Bjorg', 'Alpro',
  'Carte Noire', 'Nescafé', 'Lavazza',
  'Lipton', 'Twinings',
  'Maggi', 'Knorr',
  'Haribo', 'Carambar',
];

// ─── Helpers ─────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = { dryRun: true, noPurge: false, help: false };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--apply') args.dryRun = false;
    else if (argv[i] === '--dry-run') args.dryRun = true;
    else if (argv[i] === '--no-purge') args.noPurge = true;
    else if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
  }
  return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseNumber(value, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function fetchJson(url) {
  // Dynamic import pour node-fetch si fetch n'existe pas
  const fetchFn = globalThis.fetch || (await import('node-fetch')).default;
  const res = await fetchFn(url, {
    headers: { 'User-Agent': 'MealMaestro/1.0 (seed script)' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function extractNutrition(nutriments) {
  if (!nutriments) return null;

  const calories = parseNumber(nutriments['energy-kcal_100g'], null);
  const protein = parseNumber(nutriments['proteins_100g'], null);
  const carbs = parseNumber(nutriments['carbohydrates_100g'], null);
  const fat = parseNumber(nutriments['fat_100g'], null);
  const fiber = parseNumber(nutriments['fiber_100g'], 0);

  // On exige au minimum calories OU les 3 macros
  if (calories === null && (protein === null || carbs === null || fat === null)) {
    return null;
  }

  const p = protein ?? 0;
  const c = carbs ?? 0;
  const f = fat ?? 0;
  const computedCal = calories !== null ? calories : (p * 4) + (c * 4) + (f * 9);

  return {
    calories: Math.max(0, Math.round(computedCal)),
    protein_g: Math.max(0, Number(p.toFixed(1))),
    carbs_g: Math.max(0, Number(c.toFixed(1))),
    fat_g: Math.max(0, Number(f.toFixed(1))),
    fiber_g: Math.max(0, Number(fiber.toFixed(1)))
  };
}

function averageNutrition(nutritionArray) {
  if (nutritionArray.length === 0) return null;

  const sum = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };
  for (const n of nutritionArray) {
    sum.calories += n.calories;
    sum.protein_g += n.protein_g;
    sum.carbs_g += n.carbs_g;
    sum.fat_g += n.fat_g;
    sum.fiber_g += n.fiber_g;
  }

  const count = nutritionArray.length;
  return {
    calories: Math.round(sum.calories / count),
    protein_g: Number((sum.protein_g / count).toFixed(1)),
    carbs_g: Number((sum.carbs_g / count).toFixed(1)),
    fat_g: Number((sum.fat_g / count).toFixed(1)),
    fiber_g: Number((sum.fiber_g / count).toFixed(1))
  };
}

// ─── Passe 1 : Génériques par catégorie ──────────────────────────

async function fetchGenericIngredients(counters) {
  const results = [];
  const total = CATEGORY_MAP.length;

  for (let i = 0; i < total; i++) {
    const cat = CATEGORY_MAP[i];
    const progress = `[${i + 1}/${total}]`;

    try {
      const nutritionSamples = [];
      let bestImage = null;

      for (let page = 1; page <= MAX_PAGES_PER_CATEGORY; page++) {
        const url = `${API_BASE}/category/${cat.tag}.json?lc=fr&page_size=${PAGE_SIZE}&page=${page}&fields=${API_FIELDS}`;
        const data = await fetchJson(url);

        if (!data.products || data.products.length === 0) break;

        for (const product of data.products) {
          const nutrition = extractNutrition(product.nutriments);
          if (nutrition) {
            nutritionSamples.push(nutrition);
          }
          if (!bestImage && product.image_front_url) {
            bestImage = product.image_front_url;
          }
        }

        // S'il y a moins de produits que page_size, on a tout
        if (data.products.length < PAGE_SIZE) break;

        await sleep(REQUEST_DELAY_MS);
      }

      if (nutritionSamples.length === 0) {
        console.log(`  ${progress} ⚠ ${cat.name_fr} (${cat.tag}) — aucune donnée nutrition, ignoré`);
        counters.skippedNoNutrition++;
        continue;
      }

      const avg = averageNutrition(nutritionSamples);

      results.push({
        id: uuidv4(),
        name: cat.name_fr,
        category: cat.appCategory,
        default_unit: cat.default_unit,
        nutrition_per_100g: avg,
        barcode: null,
        image_url: bestImage ? String(bestImage).slice(0, 500) : null
      });

      console.log(`  ${progress} ✓ ${cat.name_fr} — ${nutritionSamples.length} échantillons → ${avg.calories} kcal`);
      counters.generics++;

    } catch (err) {
      console.log(`  ${progress} ✗ ${cat.name_fr} (${cat.tag}) — erreur: ${err.message}`);
      counters.errors++;
    }

    await sleep(REQUEST_DELAY_MS);
  }

  return results;
}

// ─── Passe 2 : Marques fortes ────────────────────────────────────

async function fetchBrandProducts(existingNames, counters) {
  const results = [];
  const total = BRAND_WHITELIST.length;

  for (let i = 0; i < total; i++) {
    const brand = BRAND_WHITELIST[i];
    const progress = `[${i + 1}/${total}]`;

    try {
      const url = `${API_BASE}/api/v2/search?brands_tags=${encodeURIComponent(brand.toLowerCase().replace(/\s+/g, '-'))}&lc=fr&page_size=50&fields=${API_FIELDS}`;
      const data = await fetchJson(url);

      if (!data.products || data.products.length === 0) {
        console.log(`  ${progress} ⚠ ${brand} — aucun produit trouvé`);
        continue;
      }

      // Filtrer : nom FR + nutrition + (whitelist OU popularité)
      let brandCount = 0;
      for (const product of data.products) {
        const name = product.product_name_fr;
        if (!name || typeof name !== 'string' || !name.trim()) continue;

        const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 255);
        const nameLower = cleanName.toLowerCase();

        // Dédoublonner avec les génériques et entre marques
        if (existingNames.has(nameLower)) continue;

        const nutrition = extractNutrition(product.nutriments);
        if (!nutrition) continue;

        // Seuil de popularité pour les non-whitelistés
        const scans = parseNumber(product.unique_scans_n, 0);
        if (scans < POPULARITY_THRESHOLD) continue;

        existingNames.add(nameLower);
        const barcode = product.code ? String(product.code).slice(0, 50) : null;

        results.push({
          id: uuidv4(),
          name: cleanName,
          category: inferCategoryFromTags(product.categories_tags),
          default_unit: 'g',
          nutrition_per_100g: nutrition,
          barcode,
          image_url: product.image_front_url ? String(product.image_front_url).slice(0, 500) : null
        });

        brandCount++;
      }

      if (brandCount > 0) {
        console.log(`  ${progress} ✓ ${brand} — ${brandCount} produit(s) ajouté(s)`);
        counters.brands += brandCount;
      } else {
        console.log(`  ${progress} - ${brand} — filtré (pas de données valides ou popularité insuffisante)`);
      }

    } catch (err) {
      console.log(`  ${progress} ✗ ${brand} — erreur: ${err.message}`);
      counters.errors++;
    }

    await sleep(REQUEST_DELAY_MS);
  }

  return results;
}

function inferCategoryFromTags(tags) {
  if (!Array.isArray(tags)) return 'other';
  const joined = tags.join(' ').toLowerCase();

  const rules = [
    { keywords: ['vegetable', 'legume', 'carrot', 'potato', 'tomato', 'onion'], cat: 'vegetable' },
    { keywords: ['fruit', 'apple', 'banana', 'orange', 'berry', 'melon'], cat: 'fruit' },
    { keywords: ['meat', 'beef', 'pork', 'chicken', 'turkey', 'lamb', 'veal', 'ham', 'sausage'], cat: 'meat' },
    { keywords: ['fish', 'salmon', 'tuna', 'seafood', 'shrimp', 'sardine'], cat: 'fish' },
    { keywords: ['dairy', 'milk', 'cheese', 'yogurt', 'butter', 'cream', 'egg'], cat: 'dairy' },
    { keywords: ['grain', 'cereal', 'bread', 'pasta', 'rice', 'flour', 'oat'], cat: 'grain' },
    { keywords: ['spice', 'herb', 'pepper', 'salt', 'cumin', 'curry'], cat: 'spice' },
    { keywords: ['sauce', 'oil', 'vinegar', 'mustard', 'ketchup', 'condiment', 'honey', 'jam', 'sugar'], cat: 'condiment' },
    { keywords: ['beverage', 'drink', 'juice', 'soda', 'water', 'coffee', 'tea', 'cola'], cat: 'beverage' },
  ];

  for (const rule of rules) {
    if (rule.keywords.some((kw) => joined.includes(kw))) return rule.cat;
  }
  return 'other';
}

// ─── Purge ───────────────────────────────────────────────────────

async function purgeIngredientData(transaction) {
  const statements = [
    'DELETE FROM recipe_ingredients',
    'DELETE FROM stock_items',
    'UPDATE shopping_items SET ingredient_id = NULL WHERE ingredient_id IS NOT NULL',
    'DELETE FROM ingredients'
  ];
  for (const sql of statements) {
    await sequelize.query(sql, { transaction });
  }
}

// ─── Main ────────────────────────────────────────────────────────

async function run() {
  const args = parseArgs(process.argv);

  if (args.help) {
    console.log('Usage: node scripts/reset_and_seed_openfoodfacts.js [--dry-run|--apply] [--no-purge]');
    console.log('  --dry-run   Simuler sans écrire (défaut)');
    console.log('  --apply     Écrire en base de données');
    console.log('  --no-purge  Ne pas supprimer les données existantes');
    process.exit(0);
  }

  console.log('╔══════════════════════════════════════════════╗');
  console.log('║  OpenFoodFacts Seed — Stratégie Mix          ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log(`Mode: ${args.dryRun ? '🔍 DRY RUN' : '💾 APPLY'}`);
  console.log(`Catégories génériques: ${CATEGORY_MAP.length}`);
  console.log(`Marques whitelist: ${BRAND_WHITELIST.length}`);
  console.log(`Seuil popularité: ${POPULARITY_THRESHOLD} scans\n`);

  const counters = { generics: 0, brands: 0, skippedNoNutrition: 0, errors: 0 };

  try {
    await sequelize.authenticate();
    console.log('✓ Connexion DB OK\n');

    // Passe 1 : Génériques
    console.log('── Passe 1 : Ingrédients génériques (moyenne par catégorie OFF) ──\n');
    const generics = await fetchGenericIngredients(counters);

    // Passe 2 : Marques
    console.log('\n── Passe 2 : Produits de marques fortes ──\n');
    const existingNames = new Set(generics.map((g) => g.name.toLowerCase()));
    const brandProducts = await fetchBrandProducts(existingNames, counters);

    const allIngredients = [...generics, ...brandProducts];

    console.log('\n── Résumé ──');
    console.log(`  Génériques: ${counters.generics}`);
    console.log(`  Marques:    ${counters.brands}`);
    console.log(`  Total:      ${allIngredients.length}`);
    console.log(`  Ignorés (pas de nutrition): ${counters.skippedNoNutrition}`);
    console.log(`  Erreurs:    ${counters.errors}`);

    if (args.dryRun) {
      console.log('\n🔍 Dry-run terminé — aucune donnée écrite.');
      process.exit(0);
    }

    // Écriture en base
    const transaction = await sequelize.transaction();
    try {
      if (!args.noPurge) {
        console.log('\n🗑  Purge des données existantes...');
        await purgeIngredientData(transaction);
      }

      console.log('💾 Insertion des ingrédients...');
      // Insérer par batch de 100
      for (let i = 0; i < allIngredients.length; i += 100) {
        const batch = allIngredients.slice(i, i + 100);
        await Ingredient.bulkCreate(batch, { transaction, validate: false });
      }

      await transaction.commit();
      console.log(`\n✅ ${allIngredients.length} ingrédients insérés avec succès.`);
    } catch (err) {
      await transaction.rollback();
      throw err;
    }

    process.exit(0);
  } catch (err) {
    console.error('\n❌ Erreur fatale:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
}

run();
