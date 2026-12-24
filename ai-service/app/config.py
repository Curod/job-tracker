from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from environment variables (or a local .env file)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Without a key the service still runs and reports llmEnabled=false; the app works without AI.
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-5-6"
    # Shared secret: only the Node API may call this service.
    ai_service_token: str = ""
    max_output_tokens: int = 4000


@lru_cache
def get_settings() -> Settings:
    return Settings()
