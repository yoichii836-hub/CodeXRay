def test_public_api_is_stateless(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.post("/api/analysis", json={"code": "print(1)"}).json()["valid"] is True
    assert client.get("/api/history").status_code == 404
    assert client.get("/api/progress").status_code == 404
    assert client.get("/api/settings").status_code == 404


def test_explanations_remain_available(client):
    result = client.post("/api/debugging/explain", json={"type": "ZeroDivisionError"})
    assert result.status_code == 200
    assert "divided" in result.json()["explanation"]
