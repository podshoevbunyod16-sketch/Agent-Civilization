from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Response, status
from pydantic import BaseModel, Field

from app.api.deps import CurrentUser
from app.core.errors import NotFoundError, ValidationError
from app.services.site_builder import GeneratedSite, generate_site
from app.services.site_builder_store import site_builder_store

router = APIRouter(prefix="/site-builder", tags=["site-builder"])
generated_router = APIRouter(tags=["site-builder"])

_CONTENT_TYPES = {
    "index.html": "text/html; charset=utf-8",
    "styles.css": "text/css; charset=utf-8",
    "build.json": "application/json",
}


class GenerateSiteRequest(BaseModel):
    prompt: str = Field(default="", max_length=2000)


def _public(site: GeneratedSite) -> dict[str, Any]:
    return site.public()


def _file_response(site: GeneratedSite, filename: str) -> Response:
    content = site.files.get(filename)
    if content is None:
        raise NotFoundError("Generated file not found")
    return Response(
        content=content,
        media_type=_CONTENT_TYPES.get(filename, "text/plain; charset=utf-8"),
        headers={
            "Cache-Control": "no-store",
            "X-Frame-Options": "SAMEORIGIN",
        },
    )


@router.post("/generate", status_code=status.HTTP_201_CREATED)
async def generate(payload: GenerateSiteRequest, user: CurrentUser) -> dict[str, Any]:
    try:
        site = generate_site(payload.prompt)
    except ValueError as exc:
        raise ValidationError(str(exc)) from exc
    site_builder_store.add(site, str(user.id))
    return _public(site)


@router.get("/sites")
async def list_sites(user: CurrentUser) -> list[dict[str, Any]]:
    return [_public(site) for site in site_builder_store.list_for(str(user.id))]


@router.get("/sites/{site_id}")
async def get_site(site_id: str, user: CurrentUser) -> dict[str, Any]:
    site = site_builder_store.get_for(site_id, str(user.id))
    if site is None:
        raise NotFoundError("Generated site not found")
    return _public(site)


@router.delete("/sites/{site_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_site(site_id: str, user: CurrentUser) -> Response:
    if not site_builder_store.delete(site_id, str(user.id)):
        raise NotFoundError("Generated site not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@generated_router.get("/generated/{site_id}/", include_in_schema=False)
async def generated_index(site_id: str) -> Response:
    site = site_builder_store.get(site_id)
    if site is None:
        raise NotFoundError("Generated site not found")
    return _file_response(site, "index.html")


@generated_router.get("/generated/{site_id}/{filename}", include_in_schema=False)
async def generated_asset(site_id: str, filename: str) -> Response:
    site = site_builder_store.get(site_id)
    if site is None:
        raise NotFoundError("Generated site not found")
    return _file_response(site, filename)
