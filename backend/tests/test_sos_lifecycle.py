import pytest

def test_sos_matching_assigns_top_bank(client, seed_data):
    login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    token = login.json()["access_token"]

    # Request 2 units of A+ near Bank A (18.9984, 72.8428)
    res = client.post(
        "/sos",
        json={
            "blood_group": "A+",
            "units_needed": 2,
            "urgency": "high",
            "lat": 18.9984,
            "lng": 72.8428
        },
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 201
    data = res.json()
    assert data["status"] == "matched"
    assert data["matched_bank_id"] == seed_data["bank_a"].id
    assert data["matched_bank"]["name"] == "Bank A Hospital"

def test_sos_insufficient_stock_stays_raised(client, seed_data):
    login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    token = login.json()["access_token"]

    # Request 50 units (neither Bank A nor Bank B has 50 units)
    res = client.post(
        "/sos",
        json={
            "blood_group": "A+",
            "units_needed": 50,
            "urgency": "high",
            "lat": 18.9984,
            "lng": 72.8428
        },
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 201
    data = res.json()
    assert data["status"] == "raised"
    assert data["matched_bank_id"] is None

def test_sos_fulfillment_deducts_inventory_atomically(client, seed_data):
    # 1. Citizen creates SOS for 3 units of A+
    cit_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    cit_token = cit_login.json()["access_token"]

    sos_res = client.post(
        "/sos",
        json={
            "blood_group": "A+",
            "units_needed": 3,
            "urgency": "high",
            "lat": 18.9984,
            "lng": 72.8428
        },
        headers={"Authorization": f"Bearer {cit_token}"}
    )
    assert sos_res.status_code == 201
    sos_id = sos_res.json()["id"]
    assert sos_res.json()["matched_bank_id"] == seed_data["bank_a"].id

    # Check Bank A's initial inventory (10 units)
    bank_a_login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    bank_a_token = bank_a_login.json()["access_token"]
    inv_before = client.get("/inventory", headers={"Authorization": f"Bearer {bank_a_token}"}).json()
    a_plus_before = next(i for i in inv_before if i["blood_group"] == "A+")["units"]
    assert a_plus_before == 10

    # 2. Bank A fulfills request
    fulfill_res = client.patch(
        f"/sos/{sos_id}/status",
        json={"status": "fulfilled"},
        headers={"Authorization": f"Bearer {bank_a_token}"}
    )
    assert fulfill_res.status_code == 200
    assert fulfill_res.json()["status"] == "fulfilled"

    # 3. Verify exactly 3 units were deducted from Bank A's stock (10 - 3 = 7 units)
    inv_after = client.get("/inventory", headers={"Authorization": f"Bearer {bank_a_token}"}).json()
    a_plus_after = next(i for i in inv_after if i["blood_group"] == "A+")["units"]
    assert a_plus_after == 7

def test_repeated_fulfillment_rejected(client, seed_data):
    # Create and fulfill request
    cit_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    cit_token = cit_login.json()["access_token"]

    sos_res = client.post(
        "/sos",
        json={"blood_group": "A+", "units_needed": 1, "urgency": "medium", "lat": 18.9984, "lng": 72.8428},
        headers={"Authorization": f"Bearer {cit_token}"}
    )
    sos_id = sos_res.json()["id"]

    bank_a_login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    bank_a_token = bank_a_login.json()["access_token"]

    # First fulfillment succeeds
    res1 = client.patch(f"/sos/{sos_id}/status", json={"status": "fulfilled"}, headers={"Authorization": f"Bearer {bank_a_token}"})
    assert res1.status_code == 200

    # Second fulfillment attempt must fail with 400
    res2 = client.patch(f"/sos/{sos_id}/status", json={"status": "fulfilled"}, headers={"Authorization": f"Bearer {bank_a_token}"})
    assert res2.status_code == 400
    assert "already been fulfilled" in res2.json()["detail"].lower()

def test_cross_bank_fulfillment_blocked(client, seed_data):
    # Citizen creates request matched to Bank A
    cit_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    cit_token = cit_login.json()["access_token"]

    sos_res = client.post(
        "/sos",
        json={"blood_group": "A+", "units_needed": 1, "urgency": "medium", "lat": 18.9984, "lng": 72.8428},
        headers={"Authorization": f"Bearer {cit_token}"}
    )
    sos_id = sos_res.json()["id"]

    # Bank B tries to fulfill Bank A's request
    bank_b_login = client.post("/auth/login", json={"email": "bank_b@test.com", "password": "demo123"})
    bank_b_token = bank_b_login.json()["access_token"]

    res = client.patch(
        f"/sos/{sos_id}/status",
        json={"status": "fulfilled"},
        headers={"Authorization": f"Bearer {bank_b_token}"}
    )
    assert res.status_code == 403
    assert "only fulfill sos requests matched to your own bank" in res.json()["detail"].lower()

def test_cannot_revert_fulfilled_request(client, seed_data):
    # Fulfill a request, then try to change status back to 'raised'
    cit_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    cit_token = cit_login.json()["access_token"]

    sos_res = client.post(
        "/sos",
        json={"blood_group": "A+", "units_needed": 1, "urgency": "medium", "lat": 18.9984, "lng": 72.8428},
        headers={"Authorization": f"Bearer {cit_token}"}
    )
    sos_id = sos_res.json()["id"]

    bank_a_login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    bank_a_token = bank_a_login.json()["access_token"]

    client.patch(f"/sos/{sos_id}/status", json={"status": "fulfilled"}, headers={"Authorization": f"Bearer {bank_a_token}"})

    revert_res = client.patch(f"/sos/{sos_id}/status", json={"status": "raised"}, headers={"Authorization": f"Bearer {bank_a_token}"})
    assert revert_res.status_code == 400
    assert "cannot revert" in revert_res.json()["detail"].lower()


def test_unified_critical_care_sos_matching_and_atomic_deduction(client, seed_data):
    cit_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    cit_token = cit_login.json()["access_token"]

    bank_a_login = client.post("/auth/login", json={"email": "bank_a@test.com", "password": "demo123"})
    bank_a_token = bank_a_login.json()["access_token"]

    # Bank A has default 5 ICU beds, 15 oxygen cylinders, 4 ventilators, 2 ambulances.
    # Deplete Bank A ICU beds to 0 so matching skips Bank A and routes to Bank B.
    client.put(
        "/inventory/resources",
        json={"icu_beds_available": 0},
        headers={"Authorization": f"Bearer {bank_a_token}"}
    )

    sos_res = client.post(
        "/sos",
        json={
            "blood_group": "A+",
            "units_needed": 2,
            "urgency": "high",
            "lat": 18.9984,
            "lng": 72.8428,
            "icu_beds_needed": 1,
            "oxygen_cylinders_needed": 3,
            "ventilator_needed": True,
            "ambulance_needed": True,
        },
        headers={"Authorization": f"Bearer {cit_token}"}
    )
    assert sos_res.status_code == 201
    sos_data = sos_res.json()
    assert sos_data["status"] == "matched"
    assert sos_data["matched_bank_id"] == seed_data["bank_b"].id
    assert sos_data["icu_beds_needed"] == 1
    assert sos_data["oxygen_cylinders_needed"] == 3
    assert sos_data["ventilator_needed"] is True
    assert sos_data["ambulance_needed"] is True

    # Verify Bank B E-Pass includes critical-care resources
    bank_b_login = client.post("/auth/login", json={"email": "bank_b@test.com", "password": "demo123"})
    bank_b_token = bank_b_login.json()["access_token"]

    pass_res = client.get(
        f"/sos/verify-pass/EMG-2026-MUM-00{sos_data['id']}",
        headers={"Authorization": f"Bearer {bank_b_token}"}
    )
    assert pass_res.status_code == 200
    assert pass_res.json()["icu_beds_needed"] == 1
    assert pass_res.json()["ambulance_needed"] is True

    # Fulfill via Bank B and confirm blood + ICU + O2 + ventilator + ambulance all deduct atomically
    res_before = client.get("/inventory/resources", headers={"Authorization": f"Bearer {bank_b_token}"}).json()
    fulfill = client.patch(
        f"/sos/{sos_data['id']}/status",
        json={"status": "fulfilled"},
        headers={"Authorization": f"Bearer {bank_b_token}"}
    )
    assert fulfill.status_code == 200
    assert fulfill.json()["status"] == "fulfilled"

    res_after = client.get("/inventory/resources", headers={"Authorization": f"Bearer {bank_b_token}"}).json()
    assert res_after["icu_beds_available"] == res_before["icu_beds_available"] - 1
    assert res_after["oxygen_cylinders"] == res_before["oxygen_cylinders"] - 3
    assert res_after["ventilators_available"] == res_before["ventilators_available"] - 1
    assert res_after["ambulances_available"] == res_before["ambulances_available"] - 1
