# Azure deployment

## Current student deployment

- Frontend: Azure Static Web Apps Free, East Asia: `https://calm-meadow-01eab6b00.8.azurestaticapps.net`
- API: Azure Container Apps Consumption, Central India: `https://skyguard-api.grayisland-7bc4843d.centralindia.azurecontainerapps.io`
- Database: Neon PostgreSQL. The connection string and persistent JWT signing key are stored as Container Apps secrets.
- Image registry: Azure Container Registry Basic, with a user-assigned managed identity granted `AcrPull`.
- Scale: API minimum replicas 0, maximum replicas 1. The first API request after idle time can take longer while a replica starts.
- API docs are disabled in production. The API permits the exact Static Web Apps origin and its own host name.

The Static Web Apps resource uses its Free tier. Azure Container Apps charges for active usage and the deployment also created a Basic Container Registry and a Log Analytics workspace. Check Cost Management for actual usage; Azure credit balances and platform pricing can change. Delete the `skyguard-deployment-rg` resource group when you no longer need this deployment to remove its Azure resources. The Neon project is separate and must be managed in Neon.

## GitHub auto deployment

The workflows in `.github/workflows/` deploy from `main`:

- Changes under `frontend/` or `agent/` rebuild the agent wheel and dashboard, then publish both to Azure Static Web Apps.
- Changes under `backend/` rebuild and push the API image to ACR and update the Container App revision.
- Both workflows also support manual runs from the GitHub Actions page.

GitHub Actions uses the repository secrets `AZURE_CLIENT_SECRET` and `AZURE_STATIC_WEB_APPS_API_TOKEN`. The Azure service principal has `Contributor` only on the SkyGuard resource group and `AcrPush` on the SkyGuard registry. The frontend secret is the deployment token for this Static Web App. Rotate both secrets if they are exposed, and update the GitHub Actions secrets when rotating them.

The non-secret API and agent wheel URLs are saved in `frontend/.env.production`. The dashboard's **Download agent** button downloads the wheel, and its install command uses the same URL. Increment `agent/pyproject.toml`'s version when releasing an updated agent; the workflow builds the matching wheel and uses its versioned URL.

## API deployment

`backend/Dockerfile` defines the API image. The GitHub workflow creates a clean `deploy/backend` build context on its runner because the local backend contains a locked pytest temporary folder.

The current app already has its production settings and secret references. Preserve them when deploying a new image. The database URL and JWT secret must stay in Container Apps secrets, never in source control or frontend variables. The API uses the existing Neon database and runs its schema migrations at startup.

## Important hosted limitations

- Email/password sign-in works. Google sign-in is off until `GOOGLE_CLIENT_ID` is configured and the Static Web Apps origin is authorized in Google Cloud.
- AI explanation and fix requests need a Gemini key or an Ollama URL reachable from Azure. The local Ollama default (`127.0.0.1:11434`) refers to the API container itself and cannot reach a developer's computer.
- Runtime logs require the optional application integration. Scans still run through each developer's local CLI agent.
- The demo is not a managed production service. Set up monitored alerts, database backups/restore checks and an independent security review before storing sensitive code context.
