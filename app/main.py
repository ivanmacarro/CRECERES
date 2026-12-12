from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, Response
from .models import Brief, Research, PlanRequest, Plan, Slot
from .agents import research, plan
from .store import add_slot
from .pdf import render

app = FastAPI(title="CRECERES")
ROOT = Path(__file__).resolve().parents[1]

@app.get("/")
def home():
    return FileResponse(ROOT / "static" / "index.html")

@app.post("/api/research", response_model=Research)
def create_research(brief: Brief):
    try:
        return research(brief)
    except Exception as exc:
        raise HTTPException(502,"No se pudo generar la investigación. Revisa configuración y proveedor.") from exc

@app.post("/api/plan", response_model=Plan)
def create_plan(request: PlanRequest):
    try:
        return plan(request)
    except Exception as exc:
        raise HTTPException(502,"No se pudo generar un guion válido.") from exc

@app.post("/api/schedule")
def schedule(slot: Slot):
    return add_slot(slot)

@app.post("/api/pdf")
def pdf(value: Plan):
    return Response(render(value),media_type="application/pdf",headers={"Content-Disposition":"attachment; filename=creceres.pdf"})
