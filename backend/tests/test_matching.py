import sys
from pathlib import Path

# Ensure backend root is in sys.path
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

import pytest
from app.matching import calculate_score, haversine_distance, WEIGHTS

def test_compatibility_scoring():
    """
    Test 1: Exact group (compatibility=1.0) scores higher than compatible alternative (compatibility=0.7),
    while an incompatible blood group yields a score of 0.0.
    """
    # For A+ recipient:
    # Exact A+ available
    exact_score = calculate_score(
        requested_group="A+",
        available_group="A+",
        distance_km=5.0,
        radius_km=25.0,
        hours_since_update=2.0,
        units=10
    )

    # Compatible alternative O+ available with exact same distance and units
    compatible_score = calculate_score(
        requested_group="A+",
        available_group="O+",
        distance_km=5.0,
        radius_km=25.0,
        hours_since_update=2.0,
        units=10
    )

    # Incompatible B+ available
    incompatible_score = calculate_score(
        requested_group="A+",
        available_group="B+",
        distance_km=5.0,
        radius_km=25.0,
        hours_since_update=2.0,
        units=10
    )

    # Exact must score higher than compatible by exactly 0.40 * (1.0 - 0.7) = 0.12
    assert exact_score > compatible_score
    assert round(exact_score - compatible_score, 2) == 0.12
    # Incompatible must be 0.0
    assert incompatible_score == 0.0


def test_proximity_calculation():
    """
    Test 2: Proximity score decays linearly with distance from 1.0 (at 0 km) down to 0.0 (at radius boundary).
    """
    # At 0 km distance: proximity = 1.0 -> proximity contribution = 0.30 * 1.0 = 0.30
    score_close = calculate_score(
        requested_group="O+",
        available_group="O+",
        distance_km=0.0,
        radius_km=20.0,
        hours_since_update=0.0,
        units=10
    )

    # At 10 km distance (half radius): proximity = 0.5
    score_mid = calculate_score(
        requested_group="O+",
        available_group="O+",
        distance_km=10.0,
        radius_km=20.0,
        hours_since_update=0.0,
        units=10
    )

    # At 20 km distance (exact boundary): proximity = 0.0
    score_far = calculate_score(
        requested_group="O+",
        available_group="O+",
        distance_km=20.0,
        radius_km=20.0,
        hours_since_update=0.0,
        units=10
    )

    assert score_close > score_mid > score_far
    # Difference between 0km and 20km should be 0.30 (proximity weight)
    assert round(score_close - score_far, 2) == 0.30


def test_freshness_and_stock_decay():
    """
    Test 3: Fresh updates and high stock levels properly reward scores over stale or low-stock entries.
    """
    # Updated 2 hours ago with full 10 units
    fresh_score = calculate_score(
        requested_group="B+",
        available_group="B+",
        distance_km=5.0,
        radius_km=25.0,
        hours_since_update=2.0,
        units=10
    )

    # Updated 46 hours ago with low 2 units
    stale_score = calculate_score(
        requested_group="B+",
        available_group="B+",
        distance_km=5.0,
        radius_km=25.0,
        hours_since_update=46.0,
        units=2
    )

    assert fresh_score > stale_score
    # Verify weights sum to 1.0 (using round to handle float representation)
    assert round(sum(WEIGHTS.values()), 4) == 1.0
