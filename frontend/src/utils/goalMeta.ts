export interface GoalMetaItem {
  id: string;
  shortLabel: string;
  title: string;
  desc: string;
  guideline: string;
}

export interface DietMetaItem {
  id: string;
  shortLabel: string;
  title: string;
  desc: string;
}

export interface FlipTargetItem {
  key: string;
  kind: 'goal' | 'diet' | 'allergy';
  badgeText: string;
  shortLabel: string;
  fullTitle: string;
  desc: string;
}

export const HEALTH_GOALS_LIST: GoalMetaItem[] = [
  {
    id: 'general_healthy_eating',
    shortLabel: 'Balanced',
    title: 'General Healthy Eating',
    desc: 'Balanced whole-food nutrition, low additives & optimal nourishment.',
    guideline: 'Keep whole nutrients high and minimize ultra-processed additives.',
  },
  {
    id: 'diabetes_oriented',
    shortLabel: 'Diabetes',
    title: 'Diabetes-Oriented',
    desc: 'Strict low-sugar & glycemic control with blood-sugar stabilizing fiber.',
    guideline: 'Target <25g sugar / day with low glycemic index choices.',
  },
  {
    id: 'weight_management',
    shortLabel: 'Weight',
    title: 'Weight Management',
    desc: 'Calorie-conscious limits, reduced excess sugar & enhanced satiety.',
    guideline: 'Prioritize nutrient density and satiety with dietary fiber >25g.',
  },
  {
    id: 'high_protein',
    shortLabel: 'Protein',
    title: 'High Protein / Fitness',
    desc: 'Maximizes protein density for muscle repair, strength & active lifestyle.',
    guideline: 'Target 50g–75g+ daily lean protein for muscle repair.',
  },
  {
    id: 'low_sodium',
    shortLabel: 'Low Salt',
    title: 'Low Sodium',
    desc: 'Hypertension support: strictly limits salt & sodium density.',
    guideline: 'Strict limit: Keep daily sodium intake under 1,500mg.',
  },
  {
    id: 'low_sugar',
    shortLabel: 'Low Sugar',
    title: 'Low Sugar',
    desc: 'Focus on minimal refined sugars, avoiding spikes and artificial sweeteners.',
    guideline: 'Minimize added refined sugars and high-glycemic syrups.',
  },
  {
    id: 'heart_conscious',
    shortLabel: 'Heart',
    title: 'Heart Conscious',
    desc: 'Low saturated & zero trans fats combined with healthy cardiac limits.',
    guideline: 'Limit saturated fats and keep sodium <2,000mg daily.',
  },
];

export const PRIMARY_DIETARY_LIST: DietMetaItem[] = [
  { id: 'vegetarian', shortLabel: 'Vegetarian', title: 'Vegetarian', desc: 'No meat, poultry, or fish (dairy included).' },
  { id: 'vegan', shortLabel: 'Vegan', title: 'Vegan', desc: '100% plant-based: no animal flesh, eggs, dairy, or honey.' },
  { id: 'eggetarian', shortLabel: 'Eggetarian', title: 'Eggetarian', desc: 'Vegetarian plus eggs.' },
  { id: 'non_vegetarian', shortLabel: 'Non-Veg', title: 'Non-Vegetarian', desc: 'All poultry, fish, and meat allowed.' },
  { id: 'pescatarian', shortLabel: 'Pescatarian', title: 'Pescatarian', desc: 'Plant-based diet including fish and seafood.' },
  { id: 'keto', shortLabel: 'Keto', title: 'Keto / Low-Carb', desc: 'High healthy fats, moderate protein, very low carbohydrates.' },
  { id: 'dairy_free', shortLabel: 'Dairy-Free', title: 'Dairy-Free', desc: 'Avoids milk, butter, whey, cheese, paneer, and lactose.' },
  { id: 'gluten_free', shortLabel: 'Gluten-Free', title: 'Gluten-Free', desc: 'Avoids wheat, barley, rye, maida, and gluten derivatives.' },
  { id: 'halal', shortLabel: 'Halal', title: 'Halal', desc: 'Follows Halal dietary compliance guidelines.' },
  { id: 'jain', shortLabel: 'Jain', title: 'Jain Diet', desc: 'Vegetarian excluding root vegetables (onion, garlic, potato).' },
];

export const COMMON_ALLERGIES = ['Peanuts', 'Gluten', 'Milk', 'Soy', 'Eggs', 'Tree Nuts', 'Shellfish', 'Sesame', 'Fish'];

export function buildFlipTargetItems(
  goals: string[],
  dietary: string[],
  allergies: string[],
  useGuidelineOnGoal = false
): FlipTargetItem[] {
  const goalItems: FlipTargetItem[] = goals.map(gId => {
    const clean = gId.trim().toLowerCase();
    const found = HEALTH_GOALS_LIST.find(g => g.id === clean);
    if (found) {
      return {
        key: `goal-${found.id}`,
        kind: 'goal',
        badgeText: 'Goal',
        shortLabel: found.shortLabel,
        fullTitle: found.title,
        desc: useGuidelineOnGoal ? `${found.guideline} ${found.desc}` : found.desc,
      };
    }
    const label = clean.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return {
      key: `goal-${clean}`,
      kind: 'goal',
      badgeText: 'Goal',
      shortLabel: label.split(' ')[0] || 'Goal',
      fullTitle: label,
      desc: 'Personalized nutrition scoring target active for your scans.',
    };
  });

  const dietItems: FlipTargetItem[] = dietary.map(dId => {
    const clean = dId.trim().toLowerCase();
    const found = PRIMARY_DIETARY_LIST.find(d => d.id === clean);
    if (found) {
      return {
        key: `diet-${found.id}`,
        kind: 'diet',
        badgeText: 'Diet',
        shortLabel: found.shortLabel,
        fullTitle: found.title,
        desc: found.desc,
      };
    }
    const label = clean.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return {
      key: `diet-${clean}`,
      kind: 'diet',
      badgeText: 'Diet',
      shortLabel: label,
      fullTitle: label,
      desc: 'Active dietary preference filter applied to product scoring and Smart Basket.',
    };
  });

  const allergyItems: FlipTargetItem[] = allergies.map(alg => {
    const cap = alg.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return {
      key: `alg-${alg}`,
      kind: 'allergy',
      badgeText: 'Allergy',
      shortLabel: cap,
      fullTitle: `Exclude ${cap}`,
      desc: `Triggers strict red allergen warnings and safety penalties whenever ${cap} appears on a label.`,
    };
  });

  return [...goalItems, ...dietItems, ...allergyItems];
}
