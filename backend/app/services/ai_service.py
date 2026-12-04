import json
from typing import Dict, Any, List, Optional, Union
import httpx
from app.core.config import settings

def format_goals_label(goal: Union[str, List[str]]) -> str:
    """Format single or multiple goals into a natural English title."""
    if isinstance(goal, list):
        items = [str(g).strip().replace("_", " ").title() for g in goal if str(g).strip()]
    elif isinstance(goal, str):
        items = [g.strip().replace("_", " ").title() for g in goal.split(",") if g.strip()]
    else:
        items = ["General Healthy Eating"]
    if not items:
        return "General Healthy Eating"
    if len(items) == 1:
        return items[0]
    return ", ".join(items[:-1]) + " & " + items[-1]

async def generate_score_explanation(
    product_name: str,
    general_score: float,
    personalized_score: float,
    user_goal: Union[str, List[str]],
    breakdown: Dict[str, Any]
) -> str:
    """Generate plain-English, educational score explanation using OpenAI or intelligent offline generator."""
    goal_label = format_goals_label(user_goal)
    if settings.OPENAI_API_KEY:
        try:
            return await _call_openai_score_explanation(product_name, general_score, personalized_score, goal_label, breakdown)
        except Exception:
            pass

    # Offline intelligent fallback generator
    positives = [p["factor"] for p in breakdown.get("positive", [])]
    negatives = [n["factor"] for n in breakdown.get("negative", [])]
    warnings = [w["factor"] for w in breakdown.get("goal_warnings", [])]

    explanation = f"{product_name} received a General FoodLens score of **{general_score}/100**"
    if personalized_score != general_score:
        explanation += f" and a Personalized Suitability score of **{personalized_score}/100** tailored to your **{goal_label}** goal(s)."
    else:
        explanation += f" for your **{goal_label}** profile."

    details = []
    if positives:
        details.append(f"✓ Key Strengths: {', '.join(positives[:3])}.")
    if negatives:
        details.append(f"⚠ Areas of Concern: {', '.join(negatives[:3])}.")
    if warnings:
        details.append(f"🚨 Goal Specific Alerts: {', '.join(warnings[:2])}.")

    summary_note = "\n\n" + " ".join(details)
    disclaimer = "\n\n*Note: FoodLens provides educational decision-support information, not medical advice or clinical diagnosis.*"

    return explanation + summary_note + disclaimer


async def _call_openai_score_explanation(
    product_name: str,
    general_score: float,
    personalized_score: float,
    user_goal: str,
    breakdown: Dict[str, Any]
) -> str:
    """Call OpenAI Chat Completions API with strict educational guardrails."""
    prompt = f"""
    You are FoodLens AI, an educational food intelligence assistant.
    Product: {product_name}
    General Score: {general_score}/100
    Personalized Score: {personalized_score}/100
    User Goal: {user_goal}
    Positives: {breakdown.get('positive')}
    Negatives: {breakdown.get('negative')}
    Warnings: {breakdown.get('goal_warnings')}

    Write a 2-3 paragraph plain-English summary explaining why this product received these scores.
    Rules:
    - Never diagnose, prescribe, or claim to cure diseases (like diabetes).
    - Do not invent nutritional numbers not provided above.
    - Clearly distinguish raw facts from educational suggestions.
    """
    
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "gpt-4o-mini",
        "messages": [
            {"role": "system", "content": "You are a helpful food science and nutrition educational assistant."},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.5,
        "max_tokens": 250
    }
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        res = await client.post(url, headers=headers, json=payload)
        if res.status_code == 200:
            return res.json()["choices"][0]["message"]["content"].strip()
        raise Exception("OpenAI API call failed")


async def generate_healthy_next_step(user_goal: Union[str, List[str]], recent_scores: List[float]) -> str:
    """Generate educational next-step recommendation based on recent intake trends."""
    goal_name = format_goals_label(user_goal)
    avg_score = sum(recent_scores) / len(recent_scores) if recent_scores else 70.0

    if avg_score < 60.0:
        return f"Based on your recent scans, your average product score ({round(avg_score, 1)}/100) is below your **{goal_name}** target. For your next meal, consider choosing fresh whole foods, lower-sodium options, or snacks with at least 3g of dietary fiber."
    else:
        return f"Great job maintaining a solid average score ({round(avg_score, 1)}/100) aligned with your **{goal_name}** goal! To keep up your progress, ensure adequate water intake and balance your next meal with high-quality protein."


def _parse_goal_set(user_goal: Union[str, List[str]]) -> set:
    if isinstance(user_goal, list):
        return {str(g).strip().lower() for g in user_goal if str(g).strip()}
    if isinstance(user_goal, str):
        return {g.strip().lower() for g in user_goal.split(",") if g.strip()}
    return {"general_healthy_eating"}


def build_alternative_reason(
    target_nutrition: Dict[str, Any],
    cand_nutrition: Dict[str, Any],
    cand_name: str,
    score_gain: float,
    user_goal: Union[str, List[str]],
    highlights: List[str],
) -> str:
    """Build a concise plain-language rationale explaining why an alternative fits the user's goal better."""
    goal_label = format_goals_label(user_goal)
    if highlights:
        top_wins = ", ".join(highlights[:3])
        if score_gain > 0:
            return f"Scores +{round(score_gain, 1)} pts higher for {goal_label} with {top_wins}."
        return f"Strong match for {goal_label} offering {top_wins}."

    cand_protein = cand_nutrition.get("protein_g")
    cand_fiber = cand_nutrition.get("fiber_g")
    cand_sugar = cand_nutrition.get("sugars_g")
    parts = []
    if cand_protein is not None and cand_protein >= 8:
        parts.append(f"{cand_protein}g protein")
    if cand_fiber is not None and cand_fiber >= 4:
        parts.append(f"{cand_fiber}g fiber")
    if cand_sugar is not None and cand_sugar <= 3:
        parts.append(f"only {cand_sugar}g sugar")
    summary = ", ".join(parts) if parts else "cleaner whole-food nutrition"
    return f"{cand_name} provides {summary}, making it a better everyday fit for {goal_label}."


async def generate_product_suggestions_and_swaps(
    product_name: str,
    nutrition: Dict[str, Any],
    ingredients: List[str],
    allergens: List[str],
    personalized_score: float,
    user_goal: Union[str, List[str]],
    user_preferences: Optional[List[str]],
    breakdown: Dict[str, Any],
    top_alternatives: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Generate AI-powered suggestions, verdict status, and swap advice tailored to the user's goals.
    Uses OpenAI when configured and falls back cleanly to an offline rule-based intelligence engine.
    """
    goal_label = format_goals_label(user_goal)
    active_goals = _parse_goal_set(user_goal)
    prefs = [p.lower() for p in (user_preferences or [])]

    if personalized_score < 55.0:
        verdict_status = "poor_match"
        verdict_headline = f"Poor Fit for {goal_label} — Healthier Swaps Recommended"
    elif personalized_score < 75.0:
        verdict_status = "moderate_match"
        verdict_headline = f"Moderate Fit for {goal_label} — Ways to Improve or Swap"
    else:
        verdict_status = "good_match"
        verdict_headline = f"Strong Match for {goal_label} — Smart Pairing & Usage Tips"

    # Try OpenAI first if API key is present
    if settings.OPENAI_API_KEY:
        try:
            ai_res = await _call_openai_suggestions(
                product_name=product_name,
                nutrition=nutrition,
                ingredients=ingredients,
                personalized_score=personalized_score,
                goal_label=goal_label,
                verdict_status=verdict_status,
                top_alternatives=top_alternatives,
            )
            if ai_res and ai_res.get("ai_suggestions"):
                return {
                    "verdict_status": verdict_status,
                    "verdict_headline": verdict_headline,
                    "ai_suggestions": ai_res["ai_suggestions"][:5],
                    "alt_reasons": ai_res.get("alt_reasons", {}),
                }
        except Exception:
            pass

    # --- Intelligent Offline Personalized Suggestions Engine ---
    suggestions: List[str] = []
    sugars = nutrition.get("sugars_g")
    sodium = nutrition.get("sodium_mg")
    sat_fat = nutrition.get("saturated_fat_g")
    trans_fat = nutrition.get("trans_fat_g")
    protein = nutrition.get("protein_g")
    fiber = nutrition.get("fiber_g")
    energy = nutrition.get("energy_kcal")
    ing_joined = " ".join(ingredients).lower()

    # 1. Direct Alternative Swap Suggestion if product is poor/moderate and alternatives exist
    if top_alternatives:
        best_alt = top_alternatives[0]
        second_alt = top_alternatives[1] if len(top_alternatives) > 1 else None
        if personalized_score < 75.0:
            swap_names = f"{best_alt['name']}" + (f" or {second_alt['name']}" if second_alt else "")
            suggestions.append(
                f"Smart Swap: Because {product_name} scored {personalized_score}/100 for {goal_label}, replace it with {swap_names} (scores {best_alt['personalized_score']}/100) for better alignment."
            )
        else:
            suggestions.append(
                f"Variety Option: You can also rotate {product_name} with {best_alt['name']} ({best_alt['personalized_score']}/100) to keep your micronutrient intake balanced."
            )

    # 2. Sugar / Diabetes / Weight Management suggestions
    if sugars is not None and sugars > 12.0:
        if "diabetes_oriented" in active_goals or "low_sugar" in active_goals:
            suggestions.append(
                f"Blood Sugar Protection: At {sugars}g sugar/100g, avoid eating this on an empty stomach. Pair a half-portion with unsweetened curd, soaked nuts, or roasted chana to slow glucose absorption."
            )
        else:
            suggestions.append(
                f"Sugar Watch ({sugars}g/100g): Keep portions small and avoid pairing with sweet beverages; opt for whole fruit or unsweetened snacks when cravings hit."
            )
    elif sugars is not None and sugars <= 3.0 and ("diabetes_oriented" in active_goals or "low_sugar" in active_goals):
        suggestions.append(
            f"Low-Sugar Win ({sugars}g/100g): This stays within low-glycemic sugar limits—combine with fiber-rich vegetables or pulses for sustained energy."
        )

    # 3. Sodium / Heart Conscious suggestions
    if sodium is not None and sodium > 500.0:
        suggestions.append(
            f"Sodium Balance ({sodium}mg/100g): Balance this salty item by keeping your next meal low-salt (fresh dal, home-cooked sabzi, cucumber/lemon) and drinking extra water."
        )

    # 4. Saturated / Trans Fat & Palm Oil / Maida label advice
    if (trans_fat is not None and trans_fat > 0.1) or "hydrogenated" in ing_joined:
        suggestions.append(
            "Ingredient Alert (Trans/Hydrogenated Fats): Limit frequency and look for labels made with cold-pressed mustard, groundnut, or olive oil instead of hydrogenated oils."
        )
    elif (sat_fat is not None and sat_fat > 5.0) or "palm" in ing_joined:
        suggestions.append(
            f"Fat Quality Tip: Contains elevated saturated fat ({sat_fat or 'high'}g) or palm oil—prefer dry-roasted, baked, or nut/seed-based snacks over fried packaged foods."
        )

    if "maida" in ing_joined or "refined wheat flour" in ing_joined:
        suggestions.append(
            "Upgrade Refined Flour (Maida): Swap refined-flour snacks for whole-grain alternatives made with oats, ragi, jowar, bajra, or whole wheat chakki atta."
        )

    # 5. Protein & Fiber enrichment suggestion
    if (protein is not None and protein < 6.0) and ("high_protein" in active_goals or "weight_management" in active_goals):
        protein_pair = "tofu, roasted chana, moong sprouts, or soya chunks" if "vegan" in prefs else "plain dahi, paneer, roasted chana, or boiled eggs"
        suggestions.append(
            f"Protein Boost Needed ({protein}g/100g): Pair or replace with {protein_pair} to hit your daily protein and satiety targets."
        )
    elif fiber is not None and fiber < 3.0:
        suggestions.append(
            f"Add Missing Fiber ({fiber}g/100g): This item is low in fiber—add a handful of flax/chia seeds, salad greens, or whole pulses alongside it for better digestion."
        )

    # 6. Portion / Caloric density / Lifestyle tip
    if energy is not None and energy > 420.0:
        suggestions.append(
            f"Portion Control ({energy} kcal/100g): Pre-portion a small 25–30g serving into a bowl instead of eating directly from the pack to avoid accidental calorie overload."
        )

    # Ensure at least 3 helpful suggestions even for minimal labels
    if len(suggestions) < 3:
        suggestions.append(
            f"Check Serving Size vs. 100g: Nutrition panels list values per 100g—verify the actual pack weight and serving count before finishing the whole packet."
        )
    if len(suggestions) < 3:
        suggestions.append(
            "Whole-Food Rule: Aim for 80% minimally processed staples (dal, millets, curd, fruits, nuts) and keep packaged foods under 20% of daily intake."
        )

    # Deduplicate while preserving order, max 5
    deduped = list(dict.fromkeys(suggestions))[:5]

    return {
        "verdict_status": verdict_status,
        "verdict_headline": verdict_headline,
        "ai_suggestions": deduped,
        "alt_reasons": {},
    }


async def _call_openai_suggestions(
    product_name: str,
    nutrition: Dict[str, Any],
    ingredients: List[str],
    personalized_score: float,
    goal_label: str,
    verdict_status: str,
    top_alternatives: List[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    """Call OpenAI to produce structured JSON suggestions and per-alternative swap rationales."""
    alt_brief = [
        {
            "id": a["id"],
            "source_type": a["source_type"],
            "name": a["name"],
            "personalized_score": a["personalized_score"],
            "highlights": a["highlights"],
        }
        for a in top_alternatives
    ]
    prompt = (
        f"Product scanned: {product_name}\n"
        f"Personalized Score: {personalized_score}/100 ({verdict_status}) for Goal: {goal_label}\n"
        f"Nutrition (per 100g): {json.dumps(nutrition)}\n"
        f"Key Ingredients: {', '.join(ingredients[:12])}\n"
        f"Candidate Healthier Alternatives: {json.dumps(alt_brief)}\n\n"
        "Return strict JSON with keys:\n"
        '1. "ai_suggestions": array of 4-5 concise, practical, non-medical educational suggestions (why to swap if score is low, portion/pairing tips, ingredient watch-outs, goal actions).\n'
        '2. "alt_reasons": object mapping "<source_type>:<id>" to a 1-sentence reason why that alternative is better for the user\'s goal.\n'
        "Rules: Educational only, never diagnose or claim to cure diseases, never invent nutrition numbers."
    )

    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": "gpt-4o-mini",
        "messages": [
            {"role": "system", "content": "You are FoodLens AI, a concise educational nutrition coach. Output valid JSON only."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.4,
        "max_tokens": 450,
        "response_format": {"type": "json_object"},
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        res = await client.post(url, headers=headers, json=payload)
        if res.status_code == 200:
            raw = res.json()["choices"][0]["message"]["content"]
            return json.loads(raw)
    return None
