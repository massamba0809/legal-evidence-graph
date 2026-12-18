import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@pytest.fixture(autouse=True)
def _isolated_security_audit(tmp_path, monkeypatch):
    """Les tests n'écrivent jamais dans le vrai journal de sécurité (data/security/audit.jsonl)."""
    from config import settings

    monkeypatch.setattr(settings, "SECURITY_AUDIT_FILE", tmp_path / "audit.jsonl")
