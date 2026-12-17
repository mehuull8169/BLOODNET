import pytest

def test_reject_negative_units_in_post(client, seed_data):
    login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    token = login.json()["access_token"]

    res = client.post(
        "/inventory",
        json={"blood_group": "AB+", "units": -5},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code in (400, 422)

def test_reject_negative_units_in_put(client, seed_data):
    login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    token = login.json()["access_token"]
    item_id = seed_data["inv_a1"].id

    res = client.put(
        f"/inventory/{item_id}",
        json={"units": -10},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code in (400, 422)

def test_reject_invalid_blood_group(client, seed_data):
    login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    token = login.json()["access_token"]

    res = client.post(
        "/inventory",
        json={"blood_group": "INVALID+", "units": 10},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code in (400, 422)

def test_officer_modifies_own_inventory_successfully(client, seed_data):
    login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    token = login.json()["access_token"]
    item_id = seed_data["inv_a1"].id

    res = client.put(
        f"/inventory/{item_id}",
        json={"units": 25},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 200
    assert res.json()["units"] == 25

def test_cross_bank_inventory_tampering_blocked(client, seed_data):
    # Officer B attempts to modify Bank A's inventory item
    login_b = client.post("/auth/login", json={"email": "bank_b@test.com", "password": "demo123"})
    token_b = login_b.json()["access_token"]
    item_a_id = seed_data["inv_a1"].id

    res = client.put(
        f"/inventory/{item_a_id}",
        json={"units": 0},
        headers={"Authorization": f"Bearer {token_b}"}
    )
    assert res.status_code == 403
    assert "cannot modify inventory of another" in res.json()["detail"].lower()

def test_citizen_blocked_from_inventory(client, seed_data):
    login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    token = login.json()["access_token"]

    res = client.get("/inventory", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403
