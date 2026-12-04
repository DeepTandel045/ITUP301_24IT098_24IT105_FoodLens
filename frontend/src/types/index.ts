export interface NutritionData {
  energy_kcal?: number | null;
  carbohydrates_g?: number | null;
  sugars_g?: number | null;
  fat_g?: number | null;
  saturated_fat_g?: number | null;
  trans_fat_g?: number | null;
  protein_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
  serving_size?: string;
  serving_unit?: string;
}

export interface Product {
  id: number;
  barcode?: string | null;
  name: string;
  brand: string;
  category: string;
  image_url?: string | null;
  ingredients_raw?: string | null;
  ingredients_normalized: string[];
  allergens: string[];
  data_source: string;
  nutrition?: NutritionData | null;
}

export interface ScoreFactor {
  factor: string;
  detail: string;
  impact: number;
}

export interface ScoreFactorBreakdown {
  positive: ScoreFactor[];
  negative: ScoreFactor[];
  goal_warnings: ScoreFactor[];
}

export interface Score {
  general_score: number;
  personalized_score: number;
  goal_type: string;
  confidence_level: string;
  breakdown: ScoreFactorBreakdown;
  ai_explanation?: string | null;
  healthy_next_step?: string | null;
}

export interface ScanResult {
  scan_id: number;
  scanned_at: string;
  scan_method: string;
  product: Product;
  score: Score;
}

export interface AlternativeSuggestion {
  id: number;
  source_type: 'product' | 'catalogue' | string;
  name: string;
  brand: string;
  category: string;
  image_url?: string | null;
  general_score: number;
  personalized_score: number;
  score_gain: number;
  highlights: string[];
  ai_reason: string;
  estimated_price_inr?: number | null;
  pack_size?: string | null;
  nutrition?: NutritionData | null;
}

export interface ProductAlternativesResponse {
  product_id: number;
  verdict_status: 'poor_match' | 'moderate_match' | 'good_match' | string;
  verdict_headline: string;
  ai_suggestions: string[];
  alternatives: AlternativeSuggestion[];
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  age_range: string;
  dietary_goal: string;
  health_goals?: string[];
  dietary_preferences?: string[];
  preferences: string[];
  allergies: string[];
}

export interface BasketItem {
  id: number;
  product: Product;
  quantity: number;
}

export interface BasketAnalysis {
  basket_id: number;
  name: string;
  item_count: number;
  aggregated_nutrition: NutritionData;
  average_general_score: number;
  average_personalized_score: number;
  items: BasketItem[];
  basket_warnings: string[];
  ai_basket_recommendation: string;
}

export interface DashboardProfileNeeds {
  goal_key: string;
  goal_title: string;
  active_goals?: string[];
  dietary_preferences?: string[];
  primary_metric: string;
  metric_unit: string;
  target_guideline: string;
  allergies: string[];
  preferences: string[];
  weekly_total_scans: number;
  weekly_avg_score?: number | null;
  total_scans_all_time: number;
}

export interface DashboardData {
  user_name: string;
  dietary_goal: string;
  today_scans_count: number;
  average_today_score: number;
  score_change_from_yesterday?: number | null;
  timeframe_label?: string;
  profile_needs?: DashboardProfileNeeds;
  recent_scans: ScanResult[];
  weekly_score_trends: { 
    day: string; 
    date?: string; 
    general_score: number | null; 
    personalized_score: number | null;
    scans_count?: number;
  }[];
  nutrient_trends: { 
    day: string; 
    date?: string; 
    sugar: number; 
    sodium: number; 
    protein: number;
    scans_count?: number;
  }[];
  healthy_next_step_insight: string;
}

// --- Smart Basket & Indian Food Catalogue Types ---

export interface IndianFoodItem {
  id: number;
  name: string;
  hindi_name?: string | null;
  category: string;
  is_staple: boolean;
  brand: string;
  pack_size: string;
  serving_size: string;
  estimated_price_inr: number;
  price_provenance: string;
  energy_kcal: number;
  protein_g: number;
  fiber_g: number;
  sugars_g: number;
  saturated_fat_g: number;
  sodium_mg: number;
  allergens: string[];
  dietary_tags: string[];
  description?: string | null;
  key_benefit?: string | null;
  data_source: string;
}

export interface SmartBasketPlanRequest {
  budget_inr: number;
  primary_goal: string;
  secondary_goals?: string[];
  dietary_preference: string;
  avoided_ingredients?: string[];
  allergies?: string[];
  household_size: number;
  shopping_duration: string;
}

export interface ProposedBasketItem {
  food_item_id?: number | null;
  name: string;
  hindi_name?: string | null;
  brand?: string | null;
  category: string;
  pack_size: string;
  quantity: number;
  estimated_price_inr: number;
  price_provenance: string;
  is_purchased: boolean;
  notes?: string;
  rationale: string;
  budget_suggestion?: string | null;
  nutrition_snapshot: {
    energy_kcal?: number;
    protein_g?: number;
    fiber_g?: number;
    sugars_g?: number;
    sodium_mg?: number;
  };
}

export interface SmartBasketRecommendationResponse {
  budget_inr: number;
  total_estimated_cost_inr: number;
  remaining_budget_inr: number;
  item_count: number;
  proposed_items: ProposedBasketItem[];
  available_candidates_count: number;
  excluded_candidates_count: number;
  primary_goal: string;
  dietary_preference: string;
  budget_suggestions?: string[];
  disclaimer: string;
}

export interface ShoppingListItem {
  id?: number;
  list_id?: number;
  food_item_id?: number | null;
  product_id?: number | null;
  name: string;
  hindi_name?: string | null;
  category: string;
  pack_size: string;
  quantity: number;
  estimated_price_inr: number;
  price_provenance: string;
  is_purchased: boolean;
  notes?: string | null;
  rationale?: string | null;
  nutrition_snapshot?: {
    energy_kcal?: number;
    protein_g?: number;
    fiber_g?: number;
    sugars_g?: number;
    sodium_mg?: number;
  };
  created_at?: string;
  updated_at?: string;
}

export interface ShoppingList {
  id: number;
  user_id?: number | null;
  title: string;
  budget_inr: number;
  total_estimated_cost_inr: number;
  shopping_duration: string;
  household_size: number;
  primary_nutrition_goal: string;
  secondary_nutrition_goals: string[];
  dietary_preference: string;
  status: string;
  notes?: string | null;
  items: ShoppingListItem[];
  created_at: string;
  updated_at: string;
}
