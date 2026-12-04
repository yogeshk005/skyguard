# User guide

1. Start the backend and frontend as described in [INSTALLATION.md](INSTALLATION.md).
2. Register with an email and a password of at least 10 characters.
3. Create a project. Copy the generated connection command while the one-time token remains visible.
4. Install the agent and run the command against your project root.
5. Refresh the project findings in the dashboard; select a finding to inspect its bounded code context.
6. Change finding status, select **Explain with AI**, or request a suggested unified diff. With no Gemini key, the backend uses Ollama; install its model with `ollama pull qwen2.5-coder:3b` and keep Ollama running.

The current interface does not implement token rotation UI, scan history views, analytics, notifications, or applying fixes. AI suggestions are advisory and are never applied automatically. See [AI_INTEGRATION.md](AI_INTEGRATION.md) for provider setup and fallback behavior.
