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
    """Generate concise, pin-pointed plain-text score summary using OpenAI or offline generator."""
    goal_label = format_goals_label(user_goal)
    if settings.OPENAI_API_KEY:
        try:
            return await _call_openai_score_explanation(product_name, general_score, personalized_score, goal_label, breakdown)
        except Exception:
            pass

    positives = [p["factor"] for p in breakdown.get("positive", [])][:3]
    negatives = [n["factor"] for n in breakdown.get("negative", [])][:3]
    warnings = [w["factor"] for w in breakdown.get("goal_warnings", [])][:2]

    headline = (
        f"Suitability {personalized_score}/100 (General {general_score}/100)."
        if personalized_score != general_score
        else f"Score {general_score}/100."
    )

    parts = []
    if positives:
        parts.append(f"Pros: {', '.join(positives)}")
    concerns = warnings + negatives
    if concerns:
        parts.append(f"Watch: {', '.join(concerns[:3])}")

    return headline + ("\n" + " • ".join(parts) + "." if parts else "")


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
    """Generate short, pin-pointed next-step tip based on recent scores."""
    avg_score = round(sum(recent_scores) / len(recent_scores), 1) if recent_scores else 70.0

    if avg_score < 60.0:
        return f"Recent avg {avg_score}/100 is low — prioritize whole foods, low sodium, and 3g+ fiber next meal."
    if avg_score < 75.0:
        return f"Moderate avg {avg_score}/100 — pair snacks with extra protein or fiber to stay on target."
    return f"Strong avg {avg_score}/100 — keep it steady with hydration and lean protein."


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
        verdict_headline = "Poor Fit — Better Swaps Available"
    elif personalized_score < 75.0:
        verdict_status = "moderate_match"
        verdict_headline = "Moderate Fit — Quick Tips & Swaps"
    else:
        verdict_status = "good_match"
        verdict_headline = "Strong Match for Your Goals"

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
                    "ai_suggestions": ai_res["ai_suggestions"][:3],
                    "alt_reasons": ai_res.get("alt_reasons", {}),
                }
        except Exception:
            pass

    # --- Pin-Pointed Offline Suggestion Generator (max 3 short bullets) ---
    suggestions: List[str] = []
    sugars = nutrition.get("sugars_g")
    sodium = nutrition.get("sodium_mg")
    sat_fat = nutrition.get("saturated_fat_g")
    trans_fat = nutrition.get("trans_fat_g")
    protein = nutrition.get("protein_g")
    fiber = nutrition.get("fiber_g")
    energy = nutrition.get("energy_kcal")
    ing_joined = " ".join(ingredients).lower()

    # 1. Direct Alternative Swap Suggestion
    if top_alternatives:
        best_alt = top_alternatives[0]
        if personalized_score < 75.0:
            suggestions.append(
                f"Smart Swap: Replace with {best_alt['name']} (Score {best_alt['personalized_score']}/100)."
            )
        else:
            suggestions.append(
                f"Alternate Pick: Rotate with {best_alt['name']} ({best_alt['personalized_score']}/100) for variety."
            )

    # 2. Top Nutritional / Ingredient Action Point
    if sugars is not None and sugars > 12.0:
        if "diabetes_oriented" in active_goals or "low_sugar" in active_goals:
            suggestions.append(
                f"Sugar Alert ({sugars}g/100g): Have half a serving with unsweetened curd or nuts."
            )
        else:
            suggestions.append(
                f"Sugar Watch ({sugars}g/100g): Keep portion small; avoid pairing with sweet drinks."
            )
    elif (trans_fat is not None and trans_fat > 0.1) or "hydrogenated" in ing_joined:
        suggestions.append(
            "Fat Alert: Contains trans/hydrogenated fat — pick cold-pressed or nut-only options."
        )
    elif (sat_fat is not None and sat_fat > 5.0) or "palm" in ing_joined:
        suggestions.append(
            f"Fat Watch ({sat_fat or 'High'}g sat fat): Prefer dry-roasted or palm-oil-free swaps."
        )

    if sodium is not None and sodium > 500.0:
        suggestions.append(
            f"Sodium ({sodium}mg/100g): Keep your next meal low-salt and drink extra water."
        )

    if "maida" in ing_joined or "refined wheat flour" in ing_joined:
        suggestions.append(
            "Refined Flour: Choose whole-grain oats, millet, or multigrain alternatives."
        )

    if (protein is not None and protein < 6.0) and ("high_protein" in active_goals or "weight_management" in active_goals):
        protein_pair = "tofu or roasted chana" if "vegan" in prefs else "Greek yogurt, paneer, or roasted chana"
        suggestions.append(
            f"Low Protein ({protein}g): Pair with {protein_pair} for better satiety."
        )
    elif fiber is not None and fiber < 3.0:
        suggestions.append(
            f"Low Fiber ({fiber}g): Add chia/flax seeds or salad alongside."
        )

    if energy is not None and energy > 420.0:
        suggestions.append(
            f"Calorie Dense ({int(round(energy))} kcal/100g): Pre-portion a 25–30g serving."
        )

    if len(suggestions) < 3:
        suggestions.append(
            "Serving Check: Label numbers are per 100g — check actual packet serving weight."
        )
    if len(suggestions) < 3:
        suggestions.append(
            "Balance Rule: Pair packaged items with fresh whole foods or plain protein."
        )

    deduped = list(dict.fromkeys(suggestions))[:3]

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
