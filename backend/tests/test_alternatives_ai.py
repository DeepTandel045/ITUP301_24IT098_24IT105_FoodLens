from app.database.connection import SessionLocal, Base, engine
from app.database.models import Product, ProductNutrition, User, UserProfile, UserPreference, Allergy
from app.services.smart_basket_service import seed_indian_food_catalogue
from app.services.ai_service import generate_product_suggestions_and_swaps
from app.api.products import _compute_highlights, get_product_alternatives
from app.services.scoring_engine import calculate_foodlens_score


def _drive_no_io_coro(coro):
    """Execute an async function synchronously when no network I/O await is triggered."""
    try:
        coro.send(None)
    except StopIteration as stop:
        return stop.value
    raise RuntimeError("Unexpected pending await inside offline test")


def test_compute_highlights_real_deltas():
    target = {"sugars_g": 24.0, "protein_g": 3.0, "fiber_g": 1.0, "sodium_mg": 550.0, "saturated_fat_g": 8.0}
    cand = {"sugars_g": 2.0, "protein_g": 12.0, "fiber_g": 8.0, "sodium_mg": 40.0, "saturated_fat_g": 1.0}
    hl = _compute_highlights(target, cand)
    assert "-22.0g sugar" in hl
    assert "+9.0g protein" in hl
    assert "+7.0g fiber" in hl
    assert "-510mg sodium" in hl


def test_ai_suggestions_for_poor_product():
    nutrition = {
        "energy_kcal": 490.0,
        "sugars_g": 26.0,
        "saturated_fat_g": 11.0,
        "trans_fat_g": 0.0,
        "protein_g": 4.0,
        "fiber_g": 1.2,
        "sodium_mg": 620.0,
    }
    score_res = calculate_foodlens_score(
        nutrition=nutrition,
        ingredients=["Refined Wheat Flour (Maida)", "Sugar", "Palm Oil", "Salt"],
        allergens=[],
        user_goal=["diabetes_oriented", "low_sodium"],
    )
    assert score_res["personalized_score"] < 55.0

    alts = [
        {
            "id": 1,
            "source_type": "catalogue",
            "name": "Phool Makhana (Raw Foxnuts)",
            "personalized_score": 88.0,
            "highlights": ["-24.0g sugar", "+5.7g protein"],
        }
    ]
    res = _drive_no_io_coro(
        generate_product_suggestions_and_swaps(
            product_name="Sweet Glazed Cookies",
            nutrition=nutrition,
            ingredients=["Refined Wheat Flour (Maida)", "Sugar", "Palm Oil", "Salt"],
            allergens=[],
            personalized_score=score_res["personalized_score"],
            user_goal=["diabetes_oriented", "low_sodium"],
            user_preferences=["vegetarian"],
            breakdown=score_res["breakdown"],
            top_alternatives=alts,
        )
    )
    assert res["verdict_status"] == "poor_match"
    assert len(res["ai_suggestions"]) >= 3
    joined = " ".join(res["ai_suggestions"]).lower()
    assert "phool makhana" in joined or "swap" in joined
    assert "sugar" in joined or "sodium" in joined


def test_alternatives_endpoint_logic_respects_allergies_and_vegan():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    prod = None
    try:
        seed_indian_food_catalogue(db)

        prod = Product(
            name="Test High Sugar Snack",
            brand="TestBrand",
            category="Snacks",
            ingredients_normalized=["Sugar", "Palm Oil", "Maida"],
            allergens=[],
            data_source="test",
        )
        db.add(prod)
        db.commit()
        db.refresh(prod)

        nutr = ProductNutrition(
            product_id=prod.id,
            energy_kcal=500.0,
            sugars_g=30.0,
            fat_g=22.0,
            saturated_fat_g=10.0,
            protein_g=3.0,
            fiber_g=1.0,
            sodium_mg=600.0,
        )
        db.add(nutr)

        existing = db.query(User).filter(User.email == "alttester_unique@foodlens.com").first()
        if existing:
            test_user = existing
        else:
            test_user = User(name="AltTester", email="alttester_unique@foodlens.com", password_hash="x")
            db.add(test_user)
            db.commit()
            db.refresh(test_user)
            db.add(UserProfile(user_id=test_user.id, dietary_goal="diabetes_oriented,high_protein"))
            db.add(UserPreference(user_id=test_user.id, preference_type="vegan", preference_value="true"))
            db.add(Allergy(user_id=test_user.id, allergen="peanuts"))
            db.commit()
            db.refresh(test_user)

        resp = _drive_no_io_coro(get_product_alternatives(product_id=prod.id, current_user=test_user, db=db))
        assert resp.verdict_status == "poor_match"
        assert len(resp.ai_suggestions) >= 3
        assert len(resp.alternatives) > 0
        for alt in resp.alternatives:
            name_l = alt.name.lower()
            assert "peanut" not in name_l
            assert "milk" not in name_l
            assert "paneer" not in name_l
            assert "curd" not in name_l
            assert "egg" not in name_l
            assert alt.personalized_score > 40.0
    finally:
        if prod and prod.id:
            db.delete(prod)
            db.commit()
        db.close()
