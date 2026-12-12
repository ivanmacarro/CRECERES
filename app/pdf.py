from io import BytesIO
from xml.sax.saxutils import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet

def render(plan):
    output = BytesIO()
    styles = getSampleStyleSheet()
    story = []
    def add(text, style="BodyText"):
        story.append(Paragraph(escape(str(text)), styles[style]))
        story.append(Spacer(1,8))
    add("CRECERES | Guion de formación", "Title")
    add(plan.company, "Heading1")
    add(f"Modo: {plan.mode} | Borrador pendiente de revisión humana")
    add("Objetivos", "Heading2")
    for item in plan.objectives:
        add(item)
    for block in plan.blocks:
        add(f"{block.topic} · {block.minutes} min", "Heading2")
        add("Ejemplo: " + block.example)
        add("Pregunta: " + block.question)
        add("Práctica: " + block.activity)
    add("Próximos pasos", "Heading2")
    for item in plan.next_steps:
        add(item)
    SimpleDocTemplate(output).build(story)
    return output.getvalue()
