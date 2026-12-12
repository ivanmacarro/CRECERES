from fastapi.testclient import TestClient
from app.main import app
from app.models import Slot
from app.store import add_slot

def test_flow(monkeypatch):
    monkeypatch.setenv("AGENT_MODE","demo")
    c=TestClient(app)
    brief={"company":"Demo","sector":"Comercio","minutes":45}
    r=c.post("/api/research",json=brief)
    assert r.status_code==200
    research=r.json()
    answers={q["id"]:"Ejemplo ficticio" for q in research["questions"]}
    p=c.post("/api/plan",json={**brief,"research":research,"answers":answers})
    assert p.status_code==200
    assert sum(b["minutes"] for b in p.json()["blocks"])==45
    pdf=c.post("/api/pdf",json=p.json())
    assert pdf.content.startswith(b"%PDF")

def test_conflict(tmp_path):
    db=tmp_path/"test.db"
    s=Slot(company="Demo",topic="IA",speaker="Ana",start="2026-12-12T10:00:00+01:00",end="2026-12-12T11:00:00+01:00")
    assert add_slot(s,db)["saved"]
    assert add_slot(s,db)["conflict"]
    next_slot=Slot(company="Demo",topic="IA",speaker="Ana",start="2026-12-12T11:00:00+01:00",end="2026-12-12T12:00:00+01:00")
    assert add_slot(next_slot,db)["repeated_topic"]
