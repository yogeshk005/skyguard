# Finding explanations and patch suggestions

SkyGuard sends the selected finding, its reported source snippet, and relevant files retrieved from the project's uploaded source index to an assistant. The context is bounded and `.env` files are excluded by the local agent. Source content is treated as untrusted input. Assistant responses are stored with the finding and shown in the dashboard.

## Local Ollama (default when Gemini is not configured)

Install and start Ollama on the same computer that runs the SkyGuard backend, then download a code model:

```powershell
ollama pull qwen2.5-coder:3b
ollama list
```

The backend calls Ollama's local chat endpoint at `http://127.0.0.1:11434/api/chat`. Configure `OLLAMA_BASE_URL` and `OLLAMA_MODEL` in `backend/.env` if the Ollama server or model uses a different value. These defaults are in `backend/.env.example`. Ollama does not need an API key. The first request may take longer while the model loads.

If Gemini is configured, SkyGuard tries Gemini first. A successful Gemini request is used; if Gemini is missing or errors, SkyGuard tries Ollama automatically. If neither provider responds, the dashboard displays an actionable error. For Ollama to be the only provider, leave `GEMINI_API_KEY` empty.

## Suggested fixes

The Suggested fix action requests a minimal unified diff for the finding's relative file path and available project context. The result is displayed for review and stored with the finding. SkyGuard does not apply the patch to the user's project; review and apply it manually. Assistant-generated code may be incorrect and should be validated with the project's normal checks.

The backend must be able to reach Ollama. If SkyGuard is hosted on a different computer, `127.0.0.1` refers to that backend host, so configure `OLLAMA_BASE_URL` to an Ollama service reachable from the backend instead.
