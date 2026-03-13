const Joi = require('joi');

const mealDataSchema = Joi.object({
  recipe_id: Joi.string().allow(null, ''),
  title: Joi.string().max(255).allow('', null),
  is_new: Joi.boolean().default(false),
  recipe_data: Joi.object({
    title: Joi.string().max(255).required(),
    description: Joi.string().allow('', null),
    category: Joi.string().allow('', null),
    prep_time_min: Joi.number().integer().min(0).allow(null),
    cook_time_min: Joi.number().integer().min(0).allow(null),
    servings: Joi.number().integer().min(1).allow(null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').allow('', null),
    image_url: Joi.string().uri().allow('', null),
    ingredients: Joi.array().items(
      Joi.object({
        ingredient_name: Joi.string().max(255).allow('', null),
        name: Joi.string().max(255).allow('', null),
        quantity: Joi.number().min(0).allow(null),
        unit: Joi.string().max(30).allow('', null)
      })
    ).default([]),
    steps: Joi.array().items(
      Joi.object({
        instruction: Joi.string().allow('', null),
        duration_min: Joi.number().integer().min(0).allow(null)
      })
    ).default([])
  }).allow(null)
});

const dayPlanningSchema = Joi.object({
  day: Joi.number().integer().min(1).max(7).required(),
  day_name: Joi.string().allow('', null),
  meals: Joi.object().pattern(
    Joi.string(),
    mealDataSchema.allow(null)
  ).required()
});

const generateWeekSchema = Joi.object({
  customInstructions: Joi.string().allow('', null),
  useStock: Joi.boolean().default(true),
  canCreateNew: Joi.boolean().default(true)
});

const regenerateDaySchema = Joi.object({
  dayNumber: Joi.number().integer().min(1).max(7).required(),
  currentPlanning: Joi.any().optional(),
  customInstructions: Joi.string().allow('', null)
});

const applyGeneratedSchema = Joi.object({
  planning: Joi.object({
    planning: Joi.array().items(dayPlanningSchema).min(1).required(),
    summary: Joi.object().optional()
  }).required(),
  startDate: Joi.alternatives().try(Joi.date().iso(), Joi.string().allow('', null)).optional()
});

module.exports = {
  generateWeekSchema,
  regenerateDaySchema,
  applyGeneratedSchema
};
