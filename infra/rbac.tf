# Keyless access: grant the Function App's managed identity the roles it needs on the
# Foundry account. No keys/connection strings for the AI services.

locals {
  func_principal_id = azurerm_function_app_flex_consumption.main.identity[0].principal_id
}

# --- Foundry / AI Services ---
# "Azure AI Developer" lets the identity create/run agents, vector stores (file search),
# and threads on the project.
resource "azurerm_role_assignment" "func_ai_developer" {
  scope                = azurerm_cognitive_account.main.id
  role_definition_name = "Azure AI Developer"
  principal_id         = local.func_principal_id
}

# "Cognitive Services OpenAI User" lets the identity call the model deployment.
resource "azurerm_role_assignment" "func_openai_user" {
  scope                = azurerm_cognitive_account.main.id
  role_definition_name = "Cognitive Services OpenAI User"
  principal_id         = local.func_principal_id
}

# "Cognitive Services User" grants the Microsoft.CognitiveServices/* DATA actions, including
# the Foundry agent data plane (AIServices/agents read+run, threads, runs, messages). REQUIRED
# for the agent backend — "Azure AI Developer" does NOT include the agent data actions, so
# without this the function MI gets PermissionDenied on POST .../threads.
resource "azurerm_role_assignment" "func_cognitive_user" {
  scope                = azurerm_cognitive_account.main.id
  role_definition_name = "Cognitive Services User"
  principal_id         = local.func_principal_id
}

# --- Storage (keyless deployment storage for Flex Consumption) ---
# The function's identity reads/writes its deployment package in the storage container.
resource "azurerm_role_assignment" "func_storage_blob_owner" {
  scope                = azurerm_storage_account.main.id
  role_definition_name = "Storage Blob Data Owner"
  principal_id         = local.func_principal_id
}

# --- Deployer (you) needs data-plane rights to run setup_agents.py (vector stores + agents) ---
resource "azurerm_role_assignment" "deployer_ai_developer" {
  scope                = azurerm_cognitive_account.main.id
  role_definition_name = "Azure AI Developer"
  principal_id         = data.azurerm_client_config.current.object_id
}

# Lets YOU call the model deployment directly (in-process) for `pytest -m live` agent evals.
resource "azurerm_role_assignment" "deployer_openai_user" {
  scope                = azurerm_cognitive_account.main.id
  role_definition_name = "Cognitive Services OpenAI User"
  principal_id         = data.azurerm_client_config.current.object_id
}

# Lets YOU run scripts/setup_agents.py (create vector stores + agents) — agent data plane.
resource "azurerm_role_assignment" "deployer_cognitive_user" {
  scope                = azurerm_cognitive_account.main.id
  role_definition_name = "Cognitive Services User"
  principal_id         = data.azurerm_client_config.current.object_id
}
