from __future__ import annotations

from dataclasses import dataclass
from threading import Lock

from app.services.site_builder import GeneratedSite


@dataclass(frozen=True)
class StoredSite:
    site: GeneratedSite
    owner_id: str


class SiteBuilderStore:
    def __init__(self, limit: int = 96) -> None:
        self._items: dict[str, StoredSite] = {}
        self._lock = Lock()
        self._limit = limit

    def add(self, site: GeneratedSite, owner_id: str) -> None:
        with self._lock:
            self._items[site.id] = StoredSite(site=site, owner_id=owner_id)
            if len(self._items) > self._limit:
                oldest = min(self._items.values(), key=lambda item: item.site.created_at)
                self._items.pop(oldest.site.id, None)

    def list_for(self, owner_id: str) -> list[GeneratedSite]:
        with self._lock:
            sites = [
                item.site for item in self._items.values() if item.owner_id == owner_id
            ]
        return sorted(sites, key=lambda site: site.created_at, reverse=True)

    def get(self, site_id: str) -> GeneratedSite | None:
        with self._lock:
            item = self._items.get(site_id)
            return item.site if item else None

    def get_for(self, site_id: str, owner_id: str) -> GeneratedSite | None:
        with self._lock:
            item = self._items.get(site_id)
            if item is None or item.owner_id != owner_id:
                return None
            return item.site

    def delete(self, site_id: str, owner_id: str) -> bool:
        with self._lock:
            item = self._items.get(site_id)
            if item is None or item.owner_id != owner_id:
                return False
            del self._items[site_id]
            return True


site_builder_store = SiteBuilderStore()
