"""Compatibility shim for the canonical backend site generator.

The implementation lives in ``backend/app/services/site_builder.py`` so the
same dependency-free generator is available to the Termux demo and the
FastAPI/Docker deployment.
"""

from __future__ import annotations

import sys
from pathlib import Path

_BACKEND = Path(__file__).resolve().parents[1] / "backend"
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

from app.services.site_builder import GeneratedSite, generate_site  # noqa: E402,F401

__all__ = ["GeneratedSite", "generate_site"]
