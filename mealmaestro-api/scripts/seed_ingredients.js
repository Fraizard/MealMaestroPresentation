const { sequelize } = require('../src/config/database');
const { Ingredient } = require('../src/models');
const { v4: uuidv4 } = require('uuid');

const ingredients = [
  // Vegetables
  { name: 'Tomate', category: 'vegetable', default_unit: 'pièce', nutrition: { calories: 18, protein_g: 0.9, carbs_g: 3.9, fat_g: 0.2, fiber_g: 1.2 } },
  { name: 'Oignon', category: 'vegetable', default_unit: 'pièce', nutrition: { calories: 40, protein_g: 1.1, carbs_g: 9.3, fat_g: 0.1, fiber_g: 1.7 } },
  { name: 'Carotte', category: 'vegetable', default_unit: 'pièce', nutrition: { calories: 41, protein_g: 0.9, carbs_g: 9.6, fat_g: 0.2, fiber_g: 2.8 } },
  { name: 'Courgette', category: 'vegetable', default_unit: 'pièce', nutrition: { calories: 17, protein_g: 1.2, carbs_g: 3.1, fat_g: 0.3, fiber_g: 1.0 } },
  { name: 'Poivron', category: 'vegetable', default_unit: 'pièce', nutrition: { calories: 20, protein_g: 0.9, carbs_g: 4.6, fat_g: 0.2, fiber_g: 1.7 } },
  { name: 'Ail', category: 'vegetable', default_unit: 'gousse', nutrition: { calories: 149, protein_g: 6.4, carbs_g: 33.1, fat_g: 0.5, fiber_g: 2.1 } },
  { name: 'Pomme de terre', category: 'vegetable', default_unit: 'kg', nutrition: { calories: 77, protein_g: 2.0, carbs_g: 17.5, fat_g: 0.1, fiber_g: 2.2 } },
  { name: 'Salade', category: 'vegetable', default_unit: 'pièce', nutrition: { calories: 15, protein_g: 1.4, carbs_g: 2.9, fat_g: 0.2, fiber_g: 1.3 } },
  { name: 'Epinard', category: 'vegetable', default_unit: 'g', nutrition: { calories: 23, protein_g: 2.9, carbs_g: 3.6, fat_g: 0.4, fiber_g: 2.2 } },
  { name: 'Brocoli', category: 'vegetable', default_unit: 'pièce', nutrition: { calories: 34, protein_g: 2.8, carbs_g: 6.6, fat_g: 0.4, fiber_g: 2.6 } },

  // Fruits
  { name: 'Pomme', category: 'fruit', default_unit: 'pièce', nutrition: { calories: 52, protein_g: 0.3, carbs_g: 13.8, fat_g: 0.2, fiber_g: 2.4 } },
  { name: 'Banane', category: 'fruit', default_unit: 'pièce', nutrition: { calories: 89, protein_g: 1.1, carbs_g: 22.8, fat_g: 0.3, fiber_g: 2.6 } },
  { name: 'Orange', category: 'fruit', default_unit: 'pièce', nutrition: { calories: 47, protein_g: 0.9, carbs_g: 11.8, fat_g: 0.1, fiber_g: 2.4 } },
  { name: 'Citron', category: 'fruit', default_unit: 'pièce', nutrition: { calories: 29, protein_g: 1.1, carbs_g: 9.3, fat_g: 0.3, fiber_g: 2.8 } },
  { name: 'Fraise', category: 'fruit', default_unit: 'g', nutrition: { calories: 32, protein_g: 0.7, carbs_g: 7.7, fat_g: 0.3, fiber_g: 2.0 } },

  // Meats & Fish
  { name: 'Poulet (blanc)', category: 'meat', default_unit: 'g', nutrition: { calories: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, fiber_g: 0 } },
  { name: 'Boeuf (haché 5%)', category: 'meat', default_unit: 'g', nutrition: { calories: 137, protein_g: 21, carbs_g: 0, fat_g: 5, fiber_g: 0 } },
  { name: 'Saumon', category: 'fish', default_unit: 'g', nutrition: { calories: 208, protein_g: 20, carbs_g: 0, fat_g: 13, fiber_g: 0 } },
  { name: 'Thon (boîte)', category: 'fish', default_unit: 'boîte', nutrition: { calories: 116, protein_g: 26, carbs_g: 0, fat_g: 1, fiber_g: 0 } },
  { name: 'Oeuf', category: 'other', default_unit: 'pièce', nutrition: { calories: 155, protein_g: 13, carbs_g: 1.1, fat_g: 11, fiber_g: 0 } },
  { name: 'Jambon blanc', category: 'meat', default_unit: 'tranche', nutrition: { calories: 120, protein_g: 20, carbs_g: 1, fat_g: 4, fiber_g: 0 } },

  // Dairy
  { name: 'Lait demi-écrémé', category: 'dairy', default_unit: 'L', nutrition: { calories: 46, protein_g: 3.2, carbs_g: 4.8, fat_g: 1.6, fiber_g: 0 } },
  { name: 'Beurre', category: 'dairy', default_unit: 'g', nutrition: { calories: 717, protein_g: 0.9, carbs_g: 0.1, fat_g: 81, fiber_g: 0 } },
  { name: 'Yaourt nature', category: 'dairy', default_unit: 'pot', nutrition: { calories: 63, protein_g: 5.3, carbs_g: 7, fat_g: 1.5, fiber_g: 0 } },
  { name: 'Fromage râpé', category: 'dairy', default_unit: 'g', nutrition: { calories: 350, protein_g: 25, carbs_g: 2, fat_g: 28, fiber_g: 0 } },
  { name: 'Crème fraîche', category: 'dairy', default_unit: 'cl', nutrition: { calories: 292, protein_g: 2.3, carbs_g: 2.9, fat_g: 30, fiber_g: 0 } },

  // Grains
  { name: 'Pâtes', category: 'grain', default_unit: 'g', nutrition: { calories: 158, protein_g: 5.8, carbs_g: 30.9, fat_g: 0.9, fiber_g: 1.8 } }, // Cuites
  { name: 'Riz blanc', category: 'grain', default_unit: 'g', nutrition: { calories: 130, protein_g: 2.7, carbs_g: 28, fat_g: 0.3, fiber_g: 0.4 } }, // Cuit
  { name: 'Pain', category: 'grain', default_unit: 'tranche', nutrition: { calories: 265, protein_g: 9, carbs_g: 49, fat_g: 3.2, fiber_g: 2.7 } },
  { name: 'Farine', category: 'grain', default_unit: 'kg', nutrition: { calories: 364, protein_g: 10, carbs_g: 76, fat_g: 1, fiber_g: 2.7 } },

  // Essentials
  { name: 'Huile d\'olive', category: 'condiment', default_unit: 'c.à.s', nutrition: { calories: 884, protein_g: 0, carbs_g: 0, fat_g: 100, fiber_g: 0 } },
  { name: 'Sel', category: 'spice', default_unit: 'pincée', nutrition: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 } },
  { name: 'Poivre', category: 'spice', default_unit: 'pincée', nutrition: { calories: 251, protein_g: 10, carbs_g: 64, fat_g: 3.3, fiber_g: 25 } },
  { name: 'Sucre', category: 'condiment', default_unit: 'g', nutrition: { calories: 387, protein_g: 0, carbs_g: 100, fat_g: 0, fiber_g: 0 } },
];

async function seedIngredients() {
  try {
    await sequelize.authenticate();
    console.log('Connection to database established successfully.');

    let createdCount = 0;
    let updatedCount = 0;

    for (const ing of ingredients) {
      const [ingredient, created] = await Ingredient.findOrCreate({
        where: { name: ing.name },
        defaults: {
          id: uuidv4(),
          category: ing.category,
          default_unit: ing.default_unit,
          nutrition_per_100g: ing.nutrition
        }
      });

      if (created) {
        createdCount++;
      } else {
        // Update existing ingredient with better data if needed
        await ingredient.update({
          category: ing.category,
          default_unit: ing.default_unit,
          nutrition_per_100g: ing.nutrition
        });
        updatedCount++;
      }
    }

    console.log(`Seeding complete! Created: ${createdCount}, Updated: ${updatedCount}`);
    process.exit(0);
  } catch (error) {
    console.error('Unable to connect to the database or seed data:', error);
    process.exit(1);
  }
}

seedIngredients();
