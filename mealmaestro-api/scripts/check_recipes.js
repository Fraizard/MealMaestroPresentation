const { Recipe } = require('../src/models');
const { sequelize } = require('../src/config/database');

async function checkRecipes() {
  try {
    await sequelize.authenticate();
    console.log('Database connected.');

    // Fetch the "Test" recipe or the latest one
    const recipes = await Recipe.findAll({
      limit: 5,
      order: [['created_at', 'DESC']]
    });

    console.log('--- Last 5 Recipes ---');
    recipes.forEach(r => {
      console.log(`Title: ${r.title}`);
      console.log('Nutrition Per Serving:', JSON.stringify(r.nutrition_per_serving, null, 2));
      console.log('--------------------------');
    });

    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkRecipes();
