from datetime import datetime, timedelta


def _login(client, email, password="demo123"):
    res = client.post("/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_blood_bank_resource_persistence(client, seed_data):
    token = _login(client, "bank_a@test.com")
    headers = {"Authorization": f"Bearer {token}"}

    get_res = client.get("/inventory/resources", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["name"] == "Bank A Hospital"

    put_res = client.put(
        "/inventory/resources",
        json={
            "icu_beds_available": 9,
            "oxygen_cylinders": 28,
            "ventilators_available": 6,
            "ambulances_available": 4,
        },
        headers=headers,
    )
    assert put_res.status_code == 200
    body = put_res.json()
    assert body["icu_beds_available"] == 9
    assert body["oxygen_cylinders"] == 28
    assert body["ventilators_available"] == 6
    assert body["ambulances_available"] == 4


def test_citizen_cannot_update_bank_resources(client, seed_data):
    token = _login(client, "citizen@test.com")
    res = client.put(
        "/inventory/resources",
        json={"icu_beds_available": 99},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 403


def test_admin_analytics_banks_and_csv_export(client, seed_data):
    token = _login(client, "admin@test.com")
    headers = {"Authorization": f"Bearer {token}"}

    stats_res = client.get("/admin/analytics", headers=headers)
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_blood_banks"] == 3
    assert stats["total_blood_units"] == 32
    assert "total_icu_beds_capacity" in stats

    banks_res = client.get("/admin/banks", headers=headers)
    assert banks_res.status_code == 200
    assert len(banks_res.json()) == 3

    csv_res = client.get("/admin/export-csv", headers=headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Bank A Hospital" in csv_res.text
    assert "18.9984" in csv_res.text


def test_non_admin_blocked_from_admin_endpoints(client, seed_data):
    token = _login(client, "citizen@test.com")
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/admin/analytics", headers=headers).status_code == 403
    assert client.get("/admin/banks", headers=headers).status_code == 403
    assert client.get("/admin/export-csv", headers=headers).status_code == 403


def test_donor_profile_cooldown_and_camps(client, seed_data):
    token = _login(client, "citizen@test.com")
    headers = {"Authorization": f"Bearer {token}"}

    recent_date = (datetime.utcnow() - timedelta(days=10)).isoformat()
    upd = client.put(
        "/donors/me",
        json={
            "is_donor": True,
            "blood_group": "O-",
            "phone": "+91-99999-00000",
            "city": "Mumbai",
            "last_donation_date": recent_date,
        },
        headers=headers,
    )
    assert upd.status_code == 200

    profile = client.get("/donors/me", headers=headers).json()
    assert profile["is_donor"] is True
    assert profile["is_eligible"] is False
    assert profile["days_remaining_cooldown"] >= 79

    camps = client.get("/camps").json()
    assert len(camps) >= 1
    camp_id = camps[0]["id"]
    initial_count = camps[0]["registered_donors_count"]

    reg = client.post(f"/camps/{camp_id}/register", headers=headers)
    assert reg.status_code == 200
    assert reg.json()["registered_count"] == initial_count + 1


def test_live_notifications_and_compatibility_matrix(client, seed_data):
    token = _login(client, "citizen@test.com")
    headers = {"Authorization": f"Bearer {token}"}

    notif = client.get("/notifications/live", headers=headers)
    assert notif.status_code == 200
    assert len(notif.json()) >= 1

    matrix = client.get("/search/compatibility-matrix")
    assert matrix.status_code == 200
    assert "O-" in matrix.json()
    assert "AB+" in matrix.json()


def test_epass_verification_retry_match_and_cancel_sos(client, seed_data):
    citizen_headers = {"Authorization": f"Bearer {_login(client, 'citizen@test.com')}"}
    bank_a_headers = {"Authorization": f"Bearer {_login(client, 'bank_a@test.com')}"}

    # 1. Raise an SOS requesting 20 units of O- (initially insufficient stock -> status='raised')
    sos_res = client.post(
        "/sos",
        json={"blood_group": "O-", "units_needed": 20, "lat": 19.0, "lng": 72.85, "urgency": "high"},
        headers=citizen_headers,
    )
    assert sos_res.status_code == 201
    sos_id = sos_res.json()["id"]
    assert sos_res.json()["status"] == "raised"

    # 2. Restock O- at Bank A, then retry smart match
    restock = client.put(
        f"/inventory/{seed_data['inv_a2'].id}",
        json={"units": 25},
        headers=bank_a_headers,
    )
    assert restock.status_code == 200

    retry_res = client.post(f"/sos/{sos_id}/retry-match", headers=citizen_headers)
    assert retry_res.status_code == 200
    assert retry_res.json()["status"] == "matched"
    assert retry_res.json()["matched_bank_id"] == seed_data["bank_a"].id

    # 3. Verify E-Pass token at Bank A counter
    pass_token = f"EMG-2026-MUM-00{sos_id}"
    verify_res = client.get(f"/sos/verify-pass/{pass_token}", headers=bank_a_headers)
    assert verify_res.status_code == 200
    vbody = verify_res.json()
    assert vbody["valid"] is True
    assert vbody["assigned_to_this_bank"] is True
    assert vbody["sos_id"] == sos_id

    # 4. Citizen cancels unfulfilled SOS
    del_res = client.delete(f"/sos/{sos_id}", headers=citizen_headers)
    assert del_res.status_code == 200


def test_create_camp_and_admin_bank_and_sos_feed(client, seed_data):
    admin_headers = {"Authorization": f"Bearer {_login(client, 'admin@test.com')}"}
    citizen_headers = {"Authorization": f"Bearer {_login(client, 'citizen@test.com')}"}

    # Citizen cannot publish a camp
    forbidden_camp = client.post(
        "/camps",
        json={
            "title": "Unauthorized Camp",
            "organizer": "Self",
            "venue": "Park",
            "city": "Mumbai",
            "date_str": "Dec 30",
            "time_str": "10am-4pm",
            "contact_phone": "+91-9999999999",
            "target_units": 50,
        },
        headers=citizen_headers,
    )
    assert forbidden_camp.status_code == 403

    # Admin publishes a new blood donation camp
    camp_res = client.post(
        "/camps",
        json={
            "title": "Vile Parle Mega Blood Drive",
            "organizer": "DJSCE NSS",
            "venue": "SVKM Ground",
            "city": "Mumbai",
            "date_str": "Dec 28, 2026",
            "time_str": "9:00 AM - 5:00 PM",
            "contact_phone": "+91-22-4233-5000",
            "target_units": 200,
        },
        headers=admin_headers,
    )
    assert camp_res.status_code == 201
    assert camp_res.json()["title"] == "Vile Parle Mega Blood Drive"

    # Admin onboards a new Blood Bank facility
    bank_res = client.post(
        "/admin/banks",
        json={
            "name": "Nair Hospital Blood Bank",
            "city": "Mumbai",
            "lat": 18.9746,
            "lng": 72.8226,
            "phone": "+91-22-2302-7643",
            "icu_beds_available": 8,
            "icu_beds_total": 25,
            "oxygen_cylinders": 30,
            "ventilators_available": 5,
            "ambulances_available": 3,
        },
        headers=admin_headers,
    )
    assert bank_res.status_code == 201
    assert bank_res.json()["name"] == "Nair Hospital Blood Bank"

    # Admin checks citywide SOS dispatch feed
    sos_feed = client.get("/admin/sos", headers=admin_headers)
    assert sos_feed.status_code == 200
    assert isinstance(sos_feed.json(), list)
