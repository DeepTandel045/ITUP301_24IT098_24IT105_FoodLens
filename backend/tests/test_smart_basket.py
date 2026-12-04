import pytest
from app.database.connection import SessionLocal
from app.services.smart_basket_service import seed_indian_food_catalogue, rank_and_recommend_smart_basket

@pytest.fixture(scope="module")
def db_session():
    db = SessionLocal()
    seed_indian_food_catalogue(db)
    yield db
    db.close()

def test_smart_basket_budget_constraint(db_session):
    """Verify that proposed basket does not exceed the specified budget."""
    budget = 500.0
    result = rank_and_recommend_smart_basket(
        db=db_session,
        budget_inr=budget,
        primary_goal="high_protein",
        dietary_preference="vegetarian"
    )
    assert result["total_estimated_cost_inr"] <= budget
    assert result["remaining_budget_inr"] >= 0.0
    assert result["item_count"] > 0
    assert len(result["proposed_items"]) == result["item_count"]

def test_smart_basket_allergen_hard_exclusion(db_session):
    """Verify that peanut allergy strictly excludes peanut items even if they are high protein."""
    result = rank_and_recommend_smart_basket(
        db=db_session,
        budget_inr=1000.0,
        primary_goal="high_protein",
        dietary_preference="vegetarian",
        allergies=["peanuts"]
    )
    for item in result["proposed_items"]:
        assert "peanut" not in item["name"].lower()
        assert "mungfali" not in (item["hindi_name"] or "").lower()

def test_smart_basket_vegan_hard_exclusion(db_session):
    """Verify that vegan preference strictly excludes dairy (milk, paneer, curd, dahi)."""
    result = rank_and_recommend_smart_basket(
        db=db_session,
        budget_inr=1000.0,
        primary_goal="high_protein",
        dietary_preference="vegan"
    )
    for item in result["proposed_items"]:
        name_lower = item["name"].lower()
        assert "milk" not in name_lower
        assert "paneer" not in name_lower
        assert "curd" not in name_lower
        assert "dahi" not in name_lower
        assert "egg" not in name_lower

def test_smart_basket_rationales_provided(db_session):
    """Verify that every recommended food item carries an understandable plain-language rationale."""
    result = rank_and_recommend_smart_basket(
        db=db_session,
        budget_inr=800.0,
        primary_goal="high_fiber"
    )
    for item in result["proposed_items"]:
        assert item["rationale"] is not None
        assert len(item["rationale"]) > 5


def test_genz_and_global_packaged_items_seeded(db_session):
    """Verify that global / Gen-Z packaged items available in India are seeded in catalogue."""
    from app.database.models import IndianFoodItem
    all_items = db_session.query(IndianFoodItem).all()
    names = {item.name for item in all_items}
    assert "Plain Greek Yogurt (Unsweetened High-Protein)" in names
    assert "Unsweetened Oat Milk (Barista / Plant Milk)" in names
    assert "White Quinoa (Whole Grain Superfood)" in names
    assert "Raw Chia Seeds (Omega-3 Superfood)" in names
    assert "Kombucha Probiotic Sparkling Drink (Low Sugar)" in names
    assert "Clean Protein Bar (No Added Sugar, Choco Almond)" in names


def test_smart_basket_brand_and_budget_suggestions(db_session):
    """Verify proposed items carry brand options and budget_suggestions are generated."""
    result = rank_and_recommend_smart_basket(
        db=db_session,
        budget_inr=1200.0,
        primary_goal="high_protein",
        dietary_preference="vegetarian"
    )
    assert len(result["budget_suggestions"]) > 0
    for item in result["proposed_items"]:
        assert item["brand"] is not None
        assert item["budget_suggestion"] is not None
        assert "budget" in item["budget_suggestion"].lower()


def test_shopping_lists_strictly_isolated_across_users():
    """Verify User A's saved shopping lists are never returned or accessible to User B."""
    from fastapi import HTTPException
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from app.database.connection import Base
    from app.database.models import User
    from app.api.smart_basket import create_shopping_list, get_user_shopping_lists, get_shopping_list_by_id
    from app.schemas.schemas import ShoppingListCreate, ShoppingListItemCreate

    test_engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    db = TestingSession()
    try:
        user_a = User(name="User A", email="user_a_list@foodlens.com", password_hash="x")
        user_b = User(name="User B", email="user_b_list@foodlens.com", password_hash="x")
        db.add_all([user_a, user_b])
        db.commit()
        db.refresh(user_a)
        db.refresh(user_b)

        list_a = create_shopping_list(
            payload=ShoppingListCreate(
                title="User A Private List",
                budget_inr=1000.0,
                items=[
                    ShoppingListItemCreate(
                        name="Rolled Oats",
                        category="whole_grains",
                        pack_size="1 kg",
                        quantity=1,
                        estimated_price_inr=140.0,
                        price_provenance="verified_retail_price",
                    )
                ],
            ),
            current_user=user_a,
            db=db,
        )

        # User A sees their list; User B sees empty list
        assert len(get_user_shopping_lists(current_user=user_a, db=db)) == 1
        assert get_user_shopping_lists(current_user=user_b, db=db) == []

        # Direct access by ID from User B must raise 403
        try:
            get_shopping_list_by_id(list_id=list_a.id, current_user=user_b, db=db)
            assert False, "Expected HTTPException 403 for cross-user access"
        except HTTPException as exc:
            assert exc.status_code == 403
    finally:
        db.close()
