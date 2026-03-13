const { Ingredient } = require('../src/models');
const { sequelize } = require('../src/config/database');

async function checkIngredients() {
  try {
    await sequelize.authenticate();
    console.log('Database connected.');

    // Fetch a few ingredients with non-null nutrition
    const ingredients = await Ingredient.findAll({
      limit: 5,
      where: {
        // simple check to ensure we get something
      }
    });

    console.log('--- Sample Ingredients ---');
    ingredients.forEach(ing => {
      console.log(`Name: ${ing.name}`);
      console.log('Nutrition:', JSON.stringify(ing.nutrition_per_100g, null, 2));
      console.log('--------------------------');
    });

    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkIngredients();
