import hmac
import logging
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException

from . import agents
from .config import Settings, get_settings
from .llm import AnthropicClient, LlmClient, LlmError
from .schemas import (
    AgentResponse,
    AnalysisRequest,
    CvRequiredRequest,
    Health,
    ParseJobRequest,
)

logger = logging.getLogger("ai-service")

app = FastAPI(title="Job Tracker AI service", version="1.0.0")

SettingsDep = Annotated[Settings, Depends(get_settings)]


def require_token(settings: SettingsDep, authorization: Annotated[str | None, Header()] = None) -> None:
    """Only the Node API may call this service. compare_digest avoids leaking the token through timing."""
    expected = f"Bearer {settings.ai_service_token}"
    if not settings.ai_service_token or not hmac.compare_digest(authorization or "", expected):
        raise HTTPException(status_code=401, detail="Invalid service token")


_client: AnthropicClient | None = None


def get_llm(settings: SettingsDep) -> LlmClient:
    """One shared client (it keeps a connection pool). 503 when no API key is configured."""
    global _client
    if not settings.anthropic_api_key:
        raise HTTPException(status_code=503, detail="AI features are not configured")
    if _client is None:
        _client = AnthropicClient(settings.anthropic_api_key, settings.anthropic_model, settings.max_output_tokens)
    return _client


Llm = Annotated[LlmClient, Depends(get_llm)]
protected = [Depends(require_token)]


async def run(llm: LlmClient, agent, request) -> AgentResponse:
    try:
        result = await agent(llm, request)
    except LlmError as err:
        logger.warning("Agent %s failed: %s", agent.__name__, err)
        raise HTTPException(status_code=502, detail="The AI model could not complete the request") from err
    return AgentResponse(result=result, model=llm.model)


@app.get("/health", response_model=Health, response_model_by_alias=True)
def health(settings: SettingsDep) -> Health:
    enabled = bool(settings.anthropic_api_key)
    return Health(status="ok", llm_enabled=enabled, model=settings.anthropic_model if enabled else None)


@app.post("/parse-job", dependencies=protected, response_model=AgentResponse, response_model_by_alias=True)
async def parse_job(request: ParseJobRequest, llm: Llm) -> AgentResponse:
    return await run(llm, agents.parse_job, request)


@app.post("/fit-analysis", dependencies=protected, response_model=AgentResponse, response_model_by_alias=True)
async def fit_analysis(request: CvRequiredRequest, llm: Llm) -> AgentResponse:
    return await run(llm, agents.fit_analysis, request)


@app.post("/cv-tailor", dependencies=protected, response_model=AgentResponse, response_model_by_alias=True)
async def cv_tailor(request: CvRequiredRequest, llm: Llm) -> AgentResponse:
    return await run(llm, agents.cv_tailor, request)


@app.post("/interview-prep", dependencies=protected, response_model=AgentResponse, response_model_by_alias=True)
async def interview_prep(request: AnalysisRequest, llm: Llm) -> AgentResponse:
    return await run(llm, agents.interview_prep, request)
