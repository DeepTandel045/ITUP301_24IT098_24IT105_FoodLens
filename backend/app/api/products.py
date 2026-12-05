from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any

from app.database.connection import get_db
from app.database.models import Product, ProductNutrition, UserProfile, User, IndianFoodItem
from app.schemas.schemas import (
    ProductResponse,
    ProductUpdate,
    AlternativeSuggestion,
    ProductAlternativesResponse,
)
from app.api.auth import get_optional_user
from app.services.scoring_engine import calculate_foodlens_score
from app.services.ai_service import build_alternative_reason, generate_product_suggestions_and_swaps
from app.services.smart_basket_service import seed_indian_food_catalogue

router = APIRouter(prefix="/products", tags=["Products"])


def _nutrition_to_dict(nutr: Optional[ProductNutrition]) -> Dict[str, Any]:
    return {
        "energy_kcal": nutr.energy_kcal if nutr else None,
        "carbohydrates_g": nutr.carbohydrates_g if nutr else None,
        "sugars_g": nutr.sugars_g if nutr else None,
        "fat_g": nutr.fat_g if nutr else None,
        "saturated_fat_g": nutr.saturated_fat_g if nutr else None,
        "trans_fat_g": nutr.trans_fat_g if nutr else None,
        "protein_g": nutr.protein_g if nutr else None,
        "fiber_g": nutr.fiber_g if nutr else None,
        "sodium_mg": nutr.sodium_mg if nutr else None,
        "serving_size": nutr.serving_size if nutr else "100g",
        "serving_unit": nutr.serving_unit if nutr else "g",
    }


def _compute_highlights(target_nutr: Dict[str, Any], cand_nutr: Dict[str, Any]) -> List[str]:
    """Compute real nutritional improvements of candidate over target product."""
    highlights: List[str] = []

    t_sugar, c_sugar = target_nutr.get("sugars_g"), cand_nutr.get("sugars_g")
    if t_sugar is not None and c_sugar is not None and (t_sugar - c_sugar) >= 1.5:
        highlights.append(f"-{round(t_sugar - c_sugar, 1)}g sugar")

    t_prot, c_prot = target_nutr.get("protein_g"), cand_nutr.get("protein_g")
    if c_prot is not None and ((t_prot is not None and (c_prot - t_prot) >= 1.5) or (t_prot is None and c_prot >= 8.0)):
        diff = round(c_prot - (t_prot or 0), 1)
        highlights.append(f"+{diff}g protein" if t_prot is not None else f"{c_prot}g protein")

    t_fib, c_fib = target_nutr.get("fiber_g"), cand_nutr.get("fiber_g")
    if c_fib is not None and ((t_fib is not None and (c_fib - t_fib) >= 1.5) or (t_fib is None and c_fib >= 4.0)):
        diff = round(c_fib - (t_fib or 0), 1)
        highlights.append(f"+{diff}g fiber" if t_fib is not None else f"{c_fib}g fiber")

    t_sod, c_sod = target_nutr.get("sodium_mg"), cand_nutr.get("sodium_mg")
    if t_sod is not None and c_sod is not None and (t_sod - c_sod) >= 40.0:
        highlights.append(f"-{int(round(t_sod - c_sod))}mg sodium")

    t_sat, c_sat = target_nutr.get("saturated_fat_g"), cand_nutr.get("saturated_fat_g")
    if t_sat is not None and c_sat is not None and (t_sat - c_sat) >= 1.5:
        highlights.append(f"-{round(t_sat - c_sat, 1)}g sat fat")

    return highlights[:4]

@router.patch("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    product_in: ProductUpdate,
    db: Session = Depends(get_db)
):
    """Update or accept product name, brand, or category."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if product_in.name and product_in.name.strip():
        product.name = product_in.name.strip()
    if product_in.brand is not None:
        product.brand = product_in.brand.strip()
    if product_in.category is not None:
        product.category = product_in.category.strip()

    db.commit()
    db.refresh(product)

    nutr = db.query(ProductNutrition).filter(ProductNutrition.product_id == product.id).first()
    nutr_data = {
        "energy_kcal": nutr.energy_kcal if nutr else None,
        "carbohydrates_g": nutr.carbohydrates_g if nutr else None,
        "sugars_g": nutr.sugars_g if nutr else None,
        "fat_g": nutr.fat_g if nutr else None,
        "saturated_fat_g": nutr.saturated_fat_g if nutr else None,
        "trans_fat_g": nutr.trans_fat_g if nutr else None,
        "protein_g": nutr.protein_g if nutr else None,
        "fiber_g": nutr.fiber_g if nutr else None,
        "sodium_mg": nutr.sodium_mg if nutr else None,
        "serving_size": nutr.serving_size if nutr else "100g",
        "serving_unit": nutr.serving_unit if nutr else "g",
    }

    return ProductResponse(
        id=product.id,
        barcode=product.barcode,
        name=product.name,
        brand=product.brand,
        category=product.category,
        image_url=product.image_url,
        ingredients_raw=product.ingredients_raw,
        ingredients_normalized=product.ingredients_normalized or [],
        allergens=product.allergens or [],
        data_source=product.data_source,
        nutrition=nutr_data
    )

@router.get("/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    nutr = db.query(ProductNutrition).filter(ProductNutrition.product_id == product.id).first()
    nutr_data = {
        "energy_kcal": nutr.energy_kcal if nutr else None,
        "carbohydrates_g": nutr.carbohydrates_g if nutr else None,
        "sugars_g": nutr.sugars_g if nutr else None,
        "fat_g": nutr.fat_g if nutr else None,
        "saturated_fat_g": nutr.saturated_fat_g if nutr else None,
        "trans_fat_g": nutr.trans_fat_g if nutr else None,
        "protein_g": nutr.protein_g if nutr else None,
        "fiber_g": nutr.fiber_g if nutr else None,
        "sodium_mg": nutr.sodium_mg if nutr else None,
        "serving_size": nutr.serving_size if nutr else "100g",
        "serving_unit": nutr.serving_unit if nutr else "g",
    }

    return ProductResponse(
        id=product.id,
        barcode=product.barcode,
        name=product.name,
        brand=product.brand,
        category=product.category,
        image_url=product.image_url,
        ingredients_raw=product.ingredients_raw,
        ingredients_normalized=product.ingredients_normalized or [],
        allergens=product.allergens or [],
        data_source=product.data_source,
        nutrition=nutr_data
    )

@router.get("/{product_id}/alternatives", response_model=ProductAlternativesResponse)
async def get_product_alternatives(
    product_id: int,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db)
):
    """Find healthier alternative choices and generate AI suggestions tailored to the user's needs."""
    target = db.query(Product).filter(Product.id == product_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Target product not found")

    if current_user:
        profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
        dietary_goal = profile.dietary_goal if profile else "general_healthy_eating"
        user_prefs = [p.preference_type.lower() for p in current_user.preferences]
        user_allergies = [a.allergen.lower() for a in current_user.allergies]
    else:
        dietary_goal = "general_healthy_eating"
        user_prefs = []
        user_allergies = []

    target_nutr = db.query(ProductNutrition).filter(ProductNutrition.product_id == target.id).first()
    target_nutr_dict = _nutrition_to_dict(target_nutr)

    target_score_res = calculate_foodlens_score(
        nutrition=target_nutr_dict,
        ingredients=target.ingredients_normalized or [],
        allergens=target.allergens or [],
        user_goal=dietary_goal,
        user_preferences=user_prefs,
        user_allergies=user_allergies,
    )
    target_personalized = target_score_res["personalized_score"]

    candidates_scored: List[Dict[str, Any]] = []
    seen_names = {target.name.strip().lower()}

    # 1. Evaluate other scanned/catalog Products in DB
    db_products = db.query(Product).filter(Product.id != product_id).order_by(Product.id.desc()).limit(25).all()
    for cand in db_products:
        name_key = cand.name.strip().lower()
        if name_key in seen_names:
            continue
        nutr = db.query(ProductNutrition).filter(ProductNutrition.product_id == cand.id).first()
        nutr_dict = _nutrition_to_dict(nutr)
        score_res = calculate_foodlens_score(
            nutrition=nutr_dict,
            ingredients=cand.ingredients_normalized or [],
            allergens=cand.allergens or [],
            user_goal=dietary_goal,
            user_preferences=user_prefs,
            user_allergies=user_allergies,
        )
        # Skip candidates that trigger allergen collisions or are worse than target when target is poor/moderate
        if any("CRITICAL ALLERGEN" in w.get("factor", "") for w in score_res["breakdown"].get("goal_warnings", [])):
            continue
        if score_res["personalized_score"] <= target_personalized and target_personalized < 80:
            continue
        if score_res["personalized_score"] < 65:
            continue

        seen_names.add(name_key)
        highlights = _compute_highlights(target_nutr_dict, nutr_dict)
        gain = round(score_res["personalized_score"] - target_personalized, 1)
        candidates_scored.append({
            "id": cand.id,
            "source_type": "product",
            "name": cand.name,
            "brand": cand.brand or "Packaged Food",
            "category": cand.category or "Packaged Food",
            "image_url": cand.image_url,
            "general_score": score_res["general_score"],
            "personalized_score": score_res["personalized_score"],
            "score_gain": max(gain, 0.0),
            "highlights": highlights,
            "ai_reason": build_alternative_reason(target_nutr_dict, nutr_dict, cand.name, gain, dietary_goal, highlights),
            "estimated_price_inr": None,
            "pack_size": None,
            "nutrition": nutr_dict,
        })

    # 2. Evaluate Indian Food Catalogue items (always gives clean, whole-food & healthy snack swaps)
    indian_items = db.query(IndianFoodItem).all()
    if not indian_items:
        seed_indian_food_catalogue(db)
        indian_items = db.query(IndianFoodItem).all()

    for item in indian_items:
        name_key = item.name.strip().lower()
        if name_key in seen_names:
            continue

        item_allergens = [a.lower() for a in (item.allergens or [])]
        item_tags = [t.lower() for t in (item.dietary_tags or [])]
        if any(alg in item_allergens or alg in name_key for alg in user_allergies):
            continue
        if "vegan" in user_prefs and "vegan" not in item_tags:
            continue
        if "vegetarian" in user_prefs and "vegetarian" not in item_tags:
            continue
        if "dairy_free" in user_prefs and any(w in name_key for w in ["milk", "curd", "dahi", "paneer"]):
            continue
        if "gluten_free" in user_prefs and "gluten_free" not in item_tags and any(w in name_key for w in ["wheat", "atta"]):
            continue
        if "jain" in user_prefs and any(w in name_key for w in ["onion", "garlic", "potato"]):
            continue

        nutr_dict = {
            "energy_kcal": item.energy_kcal,
            "carbohydrates_g": None,
            "sugars_g": item.sugars_g,
            "fat_g": None,
            "saturated_fat_g": item.saturated_fat_g,
            "trans_fat_g": 0.0,
            "protein_g": item.protein_g,
            "fiber_g": item.fiber_g,
            "sodium_mg": item.sodium_mg,
            "serving_size": item.serving_size or "100g",
            "serving_unit": "g",
        }
        score_res = calculate_foodlens_score(
            nutrition=nutr_dict,
            ingredients=[item.name],
            allergens=item.allergens or [],
            user_goal=dietary_goal,
            user_preferences=user_prefs,
            user_allergies=user_allergies,
        )
        if score_res["personalized_score"] <= target_personalized and target_personalized < 80:
            continue

        seen_names.add(name_key)
        target_ctx = f"{target.name} {target.category}".lower()
        is_target_staple_grain = any(k in target_ctx for k in ["atta", "flour", "dal", "lentil", "rice", "pasta", "noodle"])

        # Exclude raw cooking flours / dry lentils when scanning snacks, spreads, cookies, drinks, etc.
        if not is_target_staple_grain and item.category == "pulses_lentils":
            continue
        if not is_target_staple_grain and any(w in name_key for w in ["atta", "flour", "besan"]):
            continue

        # Context-aware swap bonus so spreads suggest spreads/snacks, drinks suggest drinks, etc.
        swap_bonus = 0.0
        if item.category in ("healthy_snacks", "nuts_seeds", "dairy_alternatives"):
            swap_bonus += 8.0
        if any(k in target_ctx for k in ["butter", "spread", "chocolate"]) and any(w in name_key for w in ["peanut butter", "hummus", "almond", "dark chocolate", "greek yogurt"]):
            swap_bonus += 14.0
        elif any(k in target_ctx for k in ["drink", "juice", "soda", "cola", "tea", "coffee", "milk"]) and any(w in name_key for w in ["kombucha", "electrolyte", "oat milk", "almond milk", "matcha", "shake"]):
            swap_bonus += 14.0
        elif any(k in target_ctx for k in ["chip", "cookie", "biscuit", "snack", "namkeen"]) and any(w in name_key for w in ["makhana", "chana", "multigrain", "rice cake", "protein bar", "trail mix"]):
            swap_bonus += 12.0

        highlights = _compute_highlights(target_nutr_dict, nutr_dict)
        gain = round(score_res["personalized_score"] - target_personalized, 1)
        candidates_scored.append({
            "id": item.id,
            "source_type": "catalogue",
            "name": item.name,
            "brand": item.brand or "Healthy Indian Staple",
            "category": item.category.replace("_", " ").title(),
            "image_url": None,
            "general_score": score_res["general_score"],
            "personalized_score": score_res["personalized_score"],
            "score_gain": max(gain, 0.0),
            "highlights": highlights,
            "ai_reason": build_alternative_reason(target_nutr_dict, nutr_dict, item.name, gain, dietary_goal, highlights),
            "estimated_price_inr": item.estimated_price_inr,
            "pack_size": item.pack_size,
            "nutrition": nutr_dict,
            "_rank_score": score_res["personalized_score"] + swap_bonus,
        })

    # Sort best matches first (using _rank_score if present else personalized_score)
    candidates_scored.sort(key=lambda x: x.get("_rank_score", x["personalized_score"]), reverse=True)
    top_alts = candidates_scored[:4]

    ai_pack = await generate_product_suggestions_and_swaps(
        product_name=target.name,
        nutrition=target_nutr_dict,
        ingredients=target.ingredients_normalized or [],
        allergens=target.allergens or [],
        personalized_score=target_personalized,
        user_goal=dietary_goal,
        user_preferences=user_prefs,
        breakdown=target_score_res["breakdown"],
        top_alternatives=top_alts,
    )

    alt_reasons_map = ai_pack.get("alt_reasons", {}) or {}
    final_alternatives = []
    for alt in top_alts:
        key = f"{alt['source_type']}:{alt['id']}"
        reason = alt_reasons_map.get(key) or alt["ai_reason"]
        final_alternatives.append(
            AlternativeSuggestion(
                id=alt["id"],
                source_type=alt["source_type"],
                name=alt["name"],
                brand=alt["brand"],
                category=alt["category"],
                image_url=alt["image_url"],
                general_score=alt["general_score"],
                personalized_score=alt["personalized_score"],
                score_gain=alt["score_gain"],
                highlights=alt["highlights"],
                ai_reason=reason,
                estimated_price_inr=alt["estimated_price_inr"],
                pack_size=alt["pack_size"],
                nutrition=alt["nutrition"],
            )
        )

    return ProductAlternativesResponse(
        product_id=target.id,
        verdict_status=ai_pack["verdict_status"],
        verdict_headline=ai_pack["verdict_headline"],
        ai_suggestions=ai_pack["ai_suggestions"],
        alternatives=final_alternatives,
    )
