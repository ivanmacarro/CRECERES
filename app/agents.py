import json
import os
from pathlib import Path
from dotenv import load_dotenv
from openai import OpenAI
from .models import Brief, Research, PlanRequest, Plan

load_dotenv()
ROOT = Path(__file__).resolve().parents[1]

def real_agent(prompt, data, schema, search=False):
    model = os.environ.get("OPENAI_MODEL")
    if not model:
        raise ValueError("Configura OPENAI_MODEL")
    options = {"model": model, "instructions": (ROOT / "prompts" / prompt).read_text(encoding="utf-8"),
               "input": data.model_dump_json()}
    if search:
        options["tools"] = [{"type":"web_search"}]
    result = OpenAI().responses.create(**options)
    return schema.model_validate_json(result.output_text)

def research(brief: Brief) -> Research:
    if os.getenv("AGENT_MODE","demo") == "openai":
        return real_agent("consultor.md", brief, Research, True)
    return Research(facts=[], hypotheses=[f"Posibles tareas repetitivas en {brief.sector}; validar en entrevista."],
        questions=[
          {"id":"tasks","text":f"¿Qué tarea diaria de {brief.company} consume más tiempo?"},
          {"id":"tools","text":"¿Qué programas utilizáis para esa tarea?"},
          {"id":"goal","text":"¿Qué resultado concreto os gustaría conseguir?"},
          {"id":"level","text":"¿Qué experiencia tiene el equipo con IA?"},
          {"id":"privacy","text":"¿Qué datos no se pueden compartir con herramientas externas?"}],
        mode="demo")

def plan(request: PlanRequest) -> Plan:
    if os.getenv("AGENT_MODE","demo") == "openai":
        result = real_agent("planificador.md", request, Plan)
    else:
        task = request.answers.get("tasks","Por concretar") or "Por concretar"
        goal = request.answers.get("goal","Por concretar") or "Por concretar"
        tools = request.answers.get("tools","Por concretar") or "Por concretar"
        a = request.minutes // 4
        b = request.minutes // 2
        result = Plan(company=request.company, mode="demo",
            objectives=[f"Explorar una mejora en: {task}", f"Validar el objetivo: {goal}"],
            blocks=[
                {"topic":"Escucha y diagnóstico","minutes":a,"example":task,"question":"¿Cómo lo hacéis hoy?","activity":"Dibujar el proceso actual"},
                {"topic":"Práctica guiada","minutes":b,"example":f"Simular {task} con datos ficticios; herramientas actuales: {tools}","question":"¿Qué resultado sería útil?","activity":"Comparar resultado manual y asistido"},
                {"topic":"Uso responsable y próximos pasos","minutes":request.minutes-a-b,"example":"Revisión humana y protección de datos","question":"¿Qué límites debemos respetar?","activity":"Definir una prueba pequeña"}],
            next_steps=["Validar guion con el cliente","Medir el resultado de una prueba controlada"])
    if sum(b.minutes for b in result.blocks) != request.minutes or result.company != request.company:
        raise ValueError("El plan no cumple duración o empresa")
    return result
