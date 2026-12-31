def test_server_never_executes(client, tmp_path):
    marker = tmp_path / "pwned"
    code = f"open({str(marker)!r}, 'w').write('x')"
    client.post("/api/analysis", json={"code": code})
    client.post("/api/analysis/format", json={"code": code})
    assert not marker.exists()
    assert client.get("/api/execution/policy").json()["server_execution"] is False


def test_code_size_limit(client):
    assert client.post("/api/analysis", json={"code": "x" * 20001}).status_code == 422


def test_foreign_origin_rejected(client):
    r = client.delete("/api/history", headers={"Origin": "http://evil.example"})
    assert r.status_code == 403


def test_foreign_host_rejected(client):
    assert client.get("/api/health", headers={"Host": "evil.example"}).status_code == 400


def test_public_server_does_not_accept_or_store_history(client):
    r = client.post("/api/history", json={"code": "private", "steps": [{}] * 601})
    assert r.status_code == 405
    assert client.get("/api/history").status_code == 404
