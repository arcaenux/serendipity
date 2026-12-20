from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Serendipity"
    app_env: str = "development"

    openrouter_api_key: str = ""
    openrouter_model: str = ""
    # A dependable, low-cost default so the app works when only a key is set.
    openrouter_default_model: str = "openai/gpt-4o-mini"
    sentry_dsn: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )

    @property
    def effective_openrouter_model(self) -> str:
        configured = self.openrouter_model.strip()
        # The "openrouter/free" meta-router can select very small models that
        # return empty content for structured research prompts. Fall back to a
        # dependable structured-output model instead of silently failing.
        if configured and configured.lower() != "openrouter/free":
            return configured
        return self.openrouter_default_model

    @property
    def openrouter_configured(self) -> bool:
        return bool(self.openrouter_api_key and self.effective_openrouter_model)


settings = Settings()