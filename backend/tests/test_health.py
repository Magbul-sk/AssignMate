def test_health_ok(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["email_configured"] is True


def test_security_headers_present(client):
    response = client.get("/api/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"


def test_public_config_exposes_no_secrets(client):
    response = client.get("/api/config")
    assert response.status_code == 200
    body = response.json()
    assert "additional_amount" not in body
    assert body["currency_code"] == "GBP"
    assert body["currency_confirmed"] is True
    assert body["allowed_file_types"] == [".doc", ".docx", ".pdf"]
    text = response.text
    assert "app-password" not in text
    assert "sender@example.com" not in text
    assert "admin@example.com" not in text


def test_config_reports_unconfirmed_currency(make_client):
    client = make_client(currency_code="", currency_symbol="")
    body = client.get("/api/config").json()
    assert body["currency_confirmed"] is False
    assert body["currency_symbol"] is None


def test_cors_allows_frontend_origin_only(client):
    ok = client.options(
        "/api/requests",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    blocked = client.options(
        "/api/requests",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in blocked.headers
