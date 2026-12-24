"""Request and response shapes. JSON uses camelCase to match the Node API and the frontend."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# ---- Requests -------------------------------------------------------------------------------------

MAX_TEXT = 50_000


class ParseJobRequest(CamelModel):
    text: str = Field(min_length=20, max_length=MAX_TEXT)


class AnalysisRequest(CamelModel):
    job_description: str = Field(min_length=1, max_length=MAX_TEXT)
    role_title: str = Field(min_length=1, max_length=200)
    company_name: str = Field(min_length=1, max_length=200)
    cv_text: str | None = Field(default=None, max_length=MAX_TEXT)


class CvRequiredRequest(AnalysisRequest):
    cv_text: str = Field(min_length=1, max_length=MAX_TEXT)


# ---- Agent outputs ---------------------------------------------------------------------------------
# These models are also sent to the LLM as the JSON schema its answer must follow (structured output),
# so the descriptions are instructions to the model as much as documentation.


JobType = Literal["software_engineering", "product_management", "data", "design", "devops", "qa", "other"]


class ParsedJob(CamelModel):
    role_title: str | None = Field(description="The job title as written in the ad")
    job_type: JobType = Field(
        description="The kind of role: software_engineering for developers and programmers, product_management "
        "for product managers and owners, data for data analysts, scientists and engineers, design for UX/UI and "
        "product designers, devops for DevOps, SRE, cloud and IT, qa for testers and QA engineers, otherwise other"
    )
    company_name: str | None = Field(description="The hiring company, or null if the ad doesn't say")
    location: str | None = Field(description="City or remote/hybrid, or null")
    seniority: str | None = Field(description="e.g. junior, mid, senior, or null if unclear")
    skills: list[str] = Field(description="Technologies and skills the ad asks for, most important first")
    summary: str = Field(description="Two sentences on what the job is")


class Match(CamelModel):
    requirement: str
    evidence: str = Field(description="What in the CV shows this, quoting or naming the specific experience")


class Gap(CamelModel):
    requirement: str
    suggestion: str = Field(description="A concrete, honest way to address the gap in the CV or interview")


class FitAnalysis(CamelModel):
    score: int = Field(ge=0, le=100, description="How well the CV matches the job's real requirements")
    summary: str = Field(description="Two or three sentences: overall fit and the deciding factors")
    matches: list[Match]
    gaps: list[Gap]


class BulletSuggestion(CamelModel):
    suggested: str = Field(description="A CV bullet point rewritten for this job, using only facts from the CV")
    reason: str = Field(description="Which requirement in the ad it speaks to")


class CvTailor(CamelModel):
    summary: str = Field(description="A 2-3 sentence CV summary aimed at this job, using only facts from the CV")
    bullet_suggestions: list[BulletSuggestion]
    keywords: list[str] = Field(description="Terms from the ad worth using where they are true for the candidate")


class InterviewQuestion(CamelModel):
    question: str
    why: str = Field(description="Why this company would ask it, based on the ad")
    tips: str = Field(description="How to answer well, drawing on the candidate's experience when known")


class InterviewPrep(CamelModel):
    technical_questions: list[InterviewQuestion]
    behavioral_questions: list[InterviewQuestion]
    questions_to_ask: list[str] = Field(description="Good questions the candidate can ask the interviewer")


class AgentResponse(CamelModel):
    result: ParsedJob | FitAnalysis | CvTailor | InterviewPrep
    model: str


class Health(CamelModel):
    status: str
    llm_enabled: bool
    model: str | None
