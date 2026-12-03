from __future__ import annotations


async def test_generate_preview_list_and_delete(client, user):
    created = await client.post(
        "/api/v1/site-builder/generate",
        headers=user.headers,
        json={"prompt": "Сделай сайт кофейни в Токио с сезонным меню"},
    )
    assert created.status_code == 201, created.text
    site = created.json()
    assert site["industry"] == "cafe"
    assert site["language"] == "ru"
    assert site["preview_url"].startswith("/generated/")
    assert len(site["events"]) == 10
    assert len(site["files"]) == 3

    preview = await client.get(site["preview_url"])
    assert preview.status_code == 200
    assert "window.__SITE_BUILD__" in preview.text
    assert preview.headers["x-frame-options"] == "SAMEORIGIN"

    styles = await client.get(f"{site['preview_url']}styles.css")
    assert styles.status_code == 200

    manifest = await client.get(site["manifest_url"])
    assert manifest.status_code == 200
    assert manifest.json()["prompt"] == site["prompt"]

    listed = await client.get("/api/v1/site-builder/sites", headers=user.headers)
    assert listed.status_code == 200, listed.text
    assert [item["id"] for item in listed.json()] == [site["id"]]

    deleted = await client.delete(
        f"/api/v1/site-builder/sites/{site['id']}", headers=user.headers
    )
    assert deleted.status_code == 204

    missing = await client.get(site["preview_url"])
    assert missing.status_code == 404


async def test_site_builder_rejects_short_prompt(client, user):
    response = await client.post(
        "/api/v1/site-builder/generate",
        headers=user.headers,
        json={"prompt": "tea"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
