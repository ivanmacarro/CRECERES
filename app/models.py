from datetime import datetime
from pydantic import BaseModel, Field, model_validator

class Brief(BaseModel):
    company: str = Field(min_length=1,max_length=150)
    sector: str = Field(min_length=1,max_length=150)
    website: str = ""
    need: str = ""
    minutes: int = Field(default=60,ge=15,le=480)

class Fact(BaseModel):
    text: str
    source: str

class Question(BaseModel):
    id: str
    text: str

class Research(BaseModel):
    facts: list[Fact]
    hypotheses: list[str]
    questions: list[Question] = Field(min_length=1,max_length=20)
    mode: str
    @model_validator(mode="after")
    def unique_ids(self):
        if len({q.id for q in self.questions}) != len(self.questions):
            raise ValueError("IDs duplicados")
        return self

class PlanRequest(Brief):
    research: Research
    answers: dict[str,str]
    @model_validator(mode="after")
    def complete(self):
        if set(self.answers) != {q.id for q in self.research.questions}:
            raise ValueError("Las respuestas deben coincidir con las preguntas")
        return self

class Block(BaseModel):
    topic: str
    minutes: int = Field(gt=0)
    example: str
    question: str
    activity: str

class Plan(BaseModel):
    company: str
    objectives: list[str]
    blocks: list[Block] = Field(min_length=1)
    next_steps: list[str]
    mode: str

class Slot(BaseModel):
    company: str = Field(min_length=1)
    topic: str = Field(min_length=1)
    speaker: str = Field(min_length=1)
    start: datetime
    end: datetime
    @model_validator(mode="after")
    def valid_interval(self):
        if self.start.utcoffset() is None or self.end.utcoffset() is None or self.start >= self.end:
            raise ValueError("Intervalo inválido: requiere zona horaria y fin posterior")
        return self
