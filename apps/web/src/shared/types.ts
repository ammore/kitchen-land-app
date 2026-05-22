// Kitchen Land — Shared Types
// Used across web and mobile apps

export type PerishabilityTier = 'use_this_week' | 'use_within_two_weeks' | 'pantry_staple';
export type PrepComplexity = 'Easy' | 'Medium' | 'Involved';
export type InventoryCategory = 'Produce' | 'Protein' | 'Dairy' | 'Pantry' | 'Frozen' | 'Other';
export type ShoppingCategory = 'Produce' | 'Protein' | 'Dairy' | 'Pantry' | 'Frozen' | 'Other';
export type MealPlanStatus = 'draft' | 'active' | 'archived';
export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

export interface User {
  user_id: string;
  email: string;
  display_name: string;
  created_at: string;
  preferences?: UserPreferences;
}

export interface UserPreferences {
  default_servings?: number;
  dietary_notes?: string;
}

export interface InventoryItem {
  item_id: string;
  user_id: string;
  name: string;
  quantity: string;
  unit?: string;
  category: InventoryCategory;
  perishability_tier: PerishabilityTier;
  expiration_date?: string;
  source: 'manual' | 'audio' | 'text';
  added_at: string;
  used: boolean;
  notes?: string;
}

export interface RecipeIngredient {
  name: string;
  quantity: string;
  unit?: string;
}

export interface Recipe {
  recipe_id: string;
  user_id: string;
  title: string;
  description?: string;
  ingredients: RecipeIngredient[];
  instructions?: string;
  prep_complexity: PrepComplexity;
  prep_time_minutes?: number;
  tags?: string[];
  source_notes?: string;
  source_file_path?: string;
  source_file_type?: string;
  source_file_name?: string;
  source_url?: string;
  created_at: string;
  times_used: number;
  last_used_at?: string;
}

export interface MealPlan {
  plan_id: string;
  user_id: string;
  week_start_date: string;
  created_at: string;
  status: MealPlanStatus;
  days: MealPlanDay[];
}

export interface MealPlanDay {
  day_id: string;
  plan_id: string;
  day_of_week: DayOfWeek;
  recipe_id?: string;
  recipe?: Recipe;
  custom_meal_name?: string;
  notes?: string;
  position: number;
  from_library: boolean;
  key_inventory_items_used?: string[];
  ai_note?: string;
  cooked_at?: string | null;
}

export interface ShoppingList {
  list_id: string;
  plan_id: string;
  user_id: string;
  created_at: string;
  items: ShoppingListItem[];
}

export interface ShoppingListItem {
  list_item_id: string;
  list_id: string;
  ingredient_name: string;
  quantity: string;
  unit?: string;
  meal_plan_day_ids: string[];
  category: ShoppingCategory;
  checked: boolean;
}

// AI Meal Plan Generation
export interface DayPreference {
  day: DayOfWeek;
  note: string;
}

export interface MealPlanGenerationInput {
  inventory: InventoryItem[];
  recipeLibrary: Recipe[];
  previousMealPlan?: MealPlan | null;
  userInput?: string;
  dayPreferences?: DayPreference[];
  weekStartDate: string;
}

export interface SwapDayInput {
  inventory: InventoryItem[];
  recipeLibrary: Recipe[];
  weekStartDate: string;
  currentPlanDays: Array<{
    day: DayOfWeek;
    meal_name: string;
    from_library: boolean;
    recipe_id: string | null;
  }>;
  targetDay: DayOfWeek;
  preference?: string;
}

export interface MealPlanAIResponse {
  week_start_date: string;
  inventory_coverage_warning: string | null;
  days: MealPlanAIDayOutput[];
  shopping_list_gaps: ShoppingListGap[];
}

export interface MealPlanAIDayOutput {
  day: DayOfWeek;
  meal_name: string;
  recipe_id: string | null;
  from_library: boolean;
  key_inventory_items_used: string[];
  complexity: PrepComplexity;
  note: string;
}

export interface ShoppingListGap {
  ingredient: string;
  needed_for: string[];
  quantity: string;
}
