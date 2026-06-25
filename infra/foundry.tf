# Microsoft Foundry: an AI Services account (kind = AIServices) + a Foundry project
# (the agent project that `azure-ai-projects` talks to) + a chat model deployment.
#
# NOTE: the Foundry *project* sub-resource is created with azapi because the azurerm
# provider does not yet expose a stable resource for the new agent-service project that
# exposes the `*.services.ai.azure.com/api/projects/<project>` endpoint. Bump the
# api-version below if Azure deprecates it.

resource "azurerm_cognitive_account" "main" {
  name                  = "ais-${local.base}"
  resource_group_name   = azurerm_resource_group.main.name
  location              = azurerm_resource_group.main.location
  kind                  = "AIServices"
  sku_name              = "S0"
  custom_subdomain_name = "ais-${local.base}" # required for token-based (MI) auth

  # Keyless: disable API-key (local) auth so the only way in is Entra/AAD RBAC. Without this
  # pinned, a later apply would flip it back to the provider default (true = keys enabled).
  local_auth_enabled = false

  # Required to host Foundry projects. (Managed natively by azurerm — do NOT also set this
  # via azapi, or azurerm will see drift and force-replace the account every apply.)
  project_management_enabled = true

  identity {
    type = "SystemAssigned"
  }

  tags = local.tags
}

# Chat model deployment used by every capability agent.
resource "azurerm_cognitive_deployment" "chat" {
  name                 = "chat"
  cognitive_account_id = azurerm_cognitive_account.main.id

  model {
    format  = "OpenAI"
    name    = var.model_name
    version = var.model_version
  }

  sku {
    name     = "GlobalStandard"
    capacity = var.model_capacity
  }
}

# Text-embedding deployment — REQUIRED for File Search: agent vector stores embed the
# uploaded files with this model. Without it, file ingestion fails and file_search returns
# nothing. Serialized after the chat deployment to avoid a 409 on the shared account.
resource "azurerm_cognitive_deployment" "embedding" {
  name                 = "text-embedding-3-small"
  cognitive_account_id = azurerm_cognitive_account.main.id

  model {
    format  = "OpenAI"
    name    = "text-embedding-3-small"
    version = "1"
  }

  sku {
    name     = "GlobalStandard"
    capacity = 50
  }

  depends_on = [azurerm_cognitive_deployment.chat]
}

# Foundry project (agent project) hosted on the AI Services account. Serialized after the
# model deployments to avoid concurrent writes to the parent account (409 RequestConflict).
resource "azapi_resource" "foundry_project" {
  type      = "Microsoft.CognitiveServices/accounts/projects@2025-04-01-preview"
  name      = "relocation"
  parent_id = azurerm_cognitive_account.main.id
  location  = azurerm_resource_group.main.location

  depends_on = [azurerm_cognitive_deployment.chat, azurerm_cognitive_deployment.embedding]

  identity {
    type = "SystemAssigned"
  }

  body = {
    properties = {
      displayName = "Relocation Agent"
      description = "Per-capability relocation/onboarding agents."
    }
  }

  response_export_values = ["properties.endpoints"]
}

locals {
  # The project endpoint consumed by azure-ai-projects (AIProjectClient(endpoint=...)).
  foundry_project_endpoint = "https://${azurerm_cognitive_account.main.custom_subdomain_name}.services.ai.azure.com/api/projects/${azapi_resource.foundry_project.name}"
}
