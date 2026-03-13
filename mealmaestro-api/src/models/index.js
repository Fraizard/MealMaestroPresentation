/**
 * Index des modèles Sequelize avec toutes les associations
 */

const { sequelize } = require('../config/database');

// Import des modèles
const User = require('./User');
const UserProfile = require('./UserProfile');
const Household = require('./Household');
const HouseholdMember = require('./HouseholdMember');
const Ingredient = require('./Ingredient');
const Recipe = require('./Recipe');
const RecipeIngredient = require('./RecipeIngredient');
const RecipeStep = require('./RecipeStep');
const SharedRecipe = require('./SharedRecipe');
const Favorite = require('./Favorite');
const StockItem = require('./StockItem');
const MealPlan = require('./MealPlan');
const MealPlanItem = require('./MealPlanItem');
const Store = require('./Store');
const StoreSection = require('./StoreSection');
const ShoppingList = require('./ShoppingList');
const ShoppingItem = require('./ShoppingItem');
const ExpenseRecord = require('./ExpenseRecord');
const ExpenseShare = require('./ExpenseShare');
const RefreshToken = require('./RefreshToken');
const FaqCategory = require('./FaqCategory');
const FaqItem = require('./FaqItem');
const ContactMessage = require('./ContactMessage');
const Friendship = require('./Friendship');
const RecipeInvitation = require('./RecipeInvitation');

// ========================================
// ASSOCIATIONS
// ========================================

// User <-> UserProfile (1:1)
User.hasOne(UserProfile, { foreignKey: 'user_id', as: 'profile' });
UserProfile.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User <-> Household (via HouseholdMember, N:M)
User.belongsToMany(Household, {
    through: HouseholdMember,
    foreignKey: 'user_id',
    otherKey: 'household_id',
    as: 'households'
});
Household.belongsToMany(User, {
    through: HouseholdMember,
    foreignKey: 'household_id',
    otherKey: 'user_id',
    as: 'members'
});

// Household -> User (créateur)
Household.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
User.hasMany(Household, { foreignKey: 'created_by', as: 'createdHouseholds' });

// HouseholdMember relations directes
HouseholdMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
HouseholdMember.belongsTo(Household, { foreignKey: 'household_id', as: 'household' });

// User <-> Recipe (1:N)
User.hasMany(Recipe, { foreignKey: 'author_id', as: 'recipes' });
Recipe.belongsTo(User, { foreignKey: 'author_id', as: 'author' });

// Recipe <-> Ingredient (via RecipeIngredient, N:M)
Recipe.belongsToMany(Ingredient, {
    through: RecipeIngredient,
    foreignKey: 'recipe_id',
    otherKey: 'ingredient_id',
    as: 'ingredients'
});
Ingredient.belongsToMany(Recipe, {
    through: RecipeIngredient,
    foreignKey: 'ingredient_id',
    otherKey: 'recipe_id',
    as: 'recipes'
});

// RecipeIngredient relations directes
RecipeIngredient.belongsTo(Recipe, { foreignKey: 'recipe_id', as: 'recipe' });
RecipeIngredient.belongsTo(Ingredient, { foreignKey: 'ingredient_id', as: 'ingredient' });
Recipe.hasMany(RecipeIngredient, { foreignKey: 'recipe_id', as: 'recipeIngredients' });

// Recipe <-> RecipeStep (1:N)
Recipe.hasMany(RecipeStep, { foreignKey: 'recipe_id', as: 'steps' });
RecipeStep.belongsTo(Recipe, { foreignKey: 'recipe_id', as: 'recipe' });

// Recipe <-> Household (via SharedRecipe, N:M)
Recipe.belongsToMany(Household, {
    through: SharedRecipe,
    foreignKey: 'recipe_id',
    otherKey: 'household_id',
    as: 'sharedWithHouseholds'
});
Household.belongsToMany(Recipe, {
    through: SharedRecipe,
    foreignKey: 'household_id',
    otherKey: 'recipe_id',
    as: 'sharedRecipes'
});

// User <-> Recipe favorites (via Favorite, N:M)
User.belongsToMany(Recipe, {
    through: Favorite,
    foreignKey: 'user_id',
    otherKey: 'recipe_id',
    as: 'favoriteRecipes'
});
Recipe.belongsToMany(User, {
    through: Favorite,
    foreignKey: 'recipe_id',
    otherKey: 'user_id',
    as: 'favoritedBy'
});

// Favorite relations directes (nécessaires pour les includes sur Favorite)
Favorite.belongsTo(Recipe, { foreignKey: 'recipe_id', as: 'recipe' });
Favorite.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Recipe.hasMany(Favorite, { foreignKey: 'recipe_id', as: 'favorites' });
User.hasMany(Favorite, { foreignKey: 'user_id', as: 'userFavorites' });

// Household <-> StockItem (1:N)
Household.hasMany(StockItem, { foreignKey: 'household_id', as: 'stockItems' });
StockItem.belongsTo(Household, { foreignKey: 'household_id', as: 'household' });
StockItem.belongsTo(Ingredient, { foreignKey: 'ingredient_id', as: 'ingredient' });
StockItem.belongsTo(User, { foreignKey: 'added_by', as: 'addedBy' });

// Household <-> MealPlan (1:N)
Household.hasMany(MealPlan, { foreignKey: 'household_id', as: 'mealPlans' });
MealPlan.belongsTo(Household, { foreignKey: 'household_id', as: 'household' });
MealPlan.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// MealPlan <-> MealPlanItem (1:N)
MealPlan.hasMany(MealPlanItem, { foreignKey: 'plan_id', as: 'items' });
MealPlanItem.belongsTo(MealPlan, { foreignKey: 'plan_id', as: 'plan' });
MealPlanItem.belongsTo(Recipe, { foreignKey: 'recipe_id', as: 'recipe' });

// Household <-> Store (1:N)
Household.hasMany(Store, { foreignKey: 'household_id', as: 'stores' });
Store.belongsTo(Household, { foreignKey: 'household_id', as: 'household' });

// Store <-> StoreSection (1:N)
Store.hasMany(StoreSection, { foreignKey: 'store_id', as: 'sections' });
StoreSection.belongsTo(Store, { foreignKey: 'store_id', as: 'store' });

// Household <-> ShoppingList (1:N)
Household.hasMany(ShoppingList, { foreignKey: 'household_id', as: 'shoppingLists' });
ShoppingList.belongsTo(Household, { foreignKey: 'household_id', as: 'household' });
ShoppingList.belongsTo(Store, { foreignKey: 'store_id', as: 'store' });
ShoppingList.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// ShoppingList <-> ShoppingItem (1:N)
ShoppingList.hasMany(ShoppingItem, { foreignKey: 'list_id', as: 'items' });
ShoppingItem.belongsTo(ShoppingList, { foreignKey: 'list_id', as: 'list' });
ShoppingItem.belongsTo(Ingredient, { foreignKey: 'ingredient_id', as: 'ingredient' });
ShoppingItem.belongsTo(User, { foreignKey: 'assigned_to', as: 'assignedTo' });
ShoppingItem.belongsTo(User, { foreignKey: 'purchased_by', as: 'purchasedBy' });
ShoppingItem.belongsTo(StoreSection, { foreignKey: 'section_id', as: 'section' });

// Household <-> ExpenseRecord (1:N)
Household.hasMany(ExpenseRecord, { foreignKey: 'household_id', as: 'expenses' });
ExpenseRecord.belongsTo(Household, { foreignKey: 'household_id', as: 'household' });
ExpenseRecord.belongsTo(ShoppingList, { foreignKey: 'shopping_list_id', as: 'shoppingList' });
ExpenseRecord.belongsTo(User, { foreignKey: 'paid_by', as: 'payer' });

// ExpenseRecord <-> ExpenseShare (1:N)
ExpenseRecord.hasMany(ExpenseShare, { foreignKey: 'expense_id', as: 'shares' });
ExpenseShare.belongsTo(ExpenseRecord, { foreignKey: 'expense_id', as: 'expense' });
ExpenseShare.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// FaqCategory <-> FaqItem (1:N)
FaqCategory.hasMany(FaqItem, { foreignKey: 'category_id', as: 'items' });
FaqItem.belongsTo(FaqCategory, { foreignKey: 'category_id', as: 'category' });

// User <-> ContactMessage (1:N)
User.hasMany(ContactMessage, { foreignKey: 'user_id', as: 'contactMessages' });
ContactMessage.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User <-> RefreshToken (1:N)
User.hasMany(RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User <-> Friendship (amis)
User.hasMany(Friendship, { foreignKey: 'requester_id', as: 'sentFriendRequests' });
User.hasMany(Friendship, { foreignKey: 'receiver_id', as: 'receivedFriendRequests' });
Friendship.belongsTo(User, { foreignKey: 'requester_id', as: 'requester' });
Friendship.belongsTo(User, { foreignKey: 'receiver_id', as: 'receiver' });

// RecipeInvitation associations
RecipeInvitation.belongsTo(Recipe, { foreignKey: 'recipe_id', as: 'recipe' });
RecipeInvitation.belongsTo(User, { foreignKey: 'sender_id', as: 'sender' });
RecipeInvitation.belongsTo(User, { foreignKey: 'receiver_id', as: 'receiver' });

// ========================================
// EXPORTS
// ========================================

module.exports = {
    sequelize,
    User,
    UserProfile,
    Household,
    HouseholdMember,
    Ingredient,
    Recipe,
    RecipeIngredient,
    RecipeStep,
    SharedRecipe,
    Favorite,
    StockItem,
    MealPlan,
    MealPlanItem,
    Store,
    StoreSection,
    ShoppingList,
    ShoppingItem,
    ExpenseRecord,
    ExpenseShare,
    RefreshToken,
    FaqCategory,
    FaqItem,
    ContactMessage,
    Friendship,
    RecipeInvitation
};
