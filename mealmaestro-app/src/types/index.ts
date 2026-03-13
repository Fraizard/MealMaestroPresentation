// Types pour les utilisateurs
export interface User {
    id: string;
    email: string;
    name: string;
    avatar_url: string | null;
    created_at: string;
}

export interface UserProfile {
    id: string;
    user_id: string;
    activity_level: 'sedentary' | 'moderate' | 'active' | 'athlete';
    weight_kg: number | null;
    height_cm: number | null;
    birth_date: string | null;
    goal: 'maintain' | 'lose' | 'gain';
    dietary_restrictions: string[];
    allergies: string[];
    daily_calories_target: number | null;
}

// Types pour les foyers
export interface Household {
    id: string;
    name: string;
    invite_code: string;
    created_by: string;
    role?: 'admin' | 'member' | 'child';
    is_active?: boolean;
}

// Types pour les ingrédients
export interface Ingredient {
    id: string;
    name: string;
    category: IngredientCategory;
    default_unit: string;
    nutrition_per_100g: NutritionInfo | null;
    barcode: string | null;
    image_url: string | null;
}

export type IngredientCategory =
    | 'vegetable' | 'fruit' | 'meat' | 'fish'
    | 'dairy' | 'grain' | 'spice' | 'condiment'
    | 'beverage' | 'other';

export interface NutritionInfo {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g?: number;
}

// Types pour les recettes
export interface Recipe {
    id: string;
    author_id: string;
    title: string;
    description: string | null;
    image_url: string | null;
    video_url: string | null;
    category: RecipeCategory;
    cuisine_type: string | null;
    difficulty: 'easy' | 'medium' | 'hard';
    prep_time_min: number;
    cook_time_min: number;
    servings: number;
    nutrition_per_serving: NutritionInfo | null;
    source_type: 'manual' | 'ai_image' | 'ai_video' | 'import' | 'external';
    source_name: string | null;
    copied_from_id: string | null;
    is_public: boolean;
    is_favorite?: boolean;
    favorites_count?: number;
    author?: User;
    ingredients?: RecipeIngredient[];
    steps?: RecipeStep[];
}

export type RecipeCategory =
    | 'plat' | 'entree' | 'dessert'
    | 'breakfast' | 'drink' | 'snack';

export interface RecipeIngredient {
    id: string;
    ingredient_id: string;
    ingredient?: Ingredient;
    quantity: number;
    unit: string;
    is_optional: boolean;
    notes: string | null;
}

export interface RecipeStep {
    id: string;
    step_number: number;
    instruction: string;
    image_url: string | null;
    duration_min: number | null;
}

// Types pour le stock
export interface StockItem {
    id: string;
    household_id: string;
    ingredient_id: string;
    ingredient?: Ingredient;
    quantity: number;
    unit: string;
    expiry_date: string | null;
    location: 'fridge' | 'freezer' | 'pantry' | 'other';
}

// Types pour les réponses API
export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message?: string;
    meta?: {
        total: number;
        limit: number;
        offset: number;
    };
}

export interface ApiError {
    success: false;
    error: {
        code: number;
        message: string;
    };
}

// Types pour l'authentification
export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
}

export interface AuthState {
    user: User | null;
    tokens: AuthTokens | null;
    isAuthenticated: boolean;
    isLoading: boolean;
}
