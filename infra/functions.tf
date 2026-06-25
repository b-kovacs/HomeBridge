# Python Azure Functions on the Flex Consumption plan.
# Flex Consumption is the recommended host for HTTP response streaming (SSE).

resource "azurerm_service_plan" "functions" {
  name                = "asp-${local.base}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  os_type             = "Linux"
  sku_name            = "FC1" # Flex Consumption
  tags                = local.tags
}

resource "azurerm_function_app_flex_consumption" "main" {
  name                = "func-${local.base}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.functions.id

  storage_container_type      = "blobContainer"
  storage_container_endpoint  = "${azurerm_storage_account.main.primary_blob_endpoint}${azapi_resource.deploy_container.name}"
  storage_authentication_type = "SystemAssignedIdentity" # keyless (tenant policy)

  runtime_name    = "python"
  runtime_version = "3.11"

  maximum_instance_count = 40
  instance_memory_in_mb  = 2048

  # Keyless access to the Foundry project via the function's managed identity.
  identity {
    type = "SystemAssigned"
  }

  site_config {
    application_insights_connection_string = azurerm_application_insights.main.connection_string
  }

  app_settings = {
    # --- Foundry / model ---
    FOUNDRY_PROJECT_ENDPOINT = local.foundry_project_endpoint
    FOUNDRY_MODEL_DEPLOYMENT = azurerm_cognitive_deployment.chat.name
    AZURE_OPENAI_ENDPOINT    = azurerm_cognitive_account.main.endpoint

    # Backend mode: "0" = live, "1" = mock (toggle at runtime via POST /api/mode).
    MOCK_AGENTS = "0"
    # Live mode runs the per-capability File-Search agents.
    USE_FOUNDRY_AGENTS = "1"

    PYTHON_ENABLE_INIT_INDEXING = "1"
  }

  # Ignore out-of-band changes so a later `terraform apply` never reverts them:
  #  - app_settings: deploy.ps1 adds AGENT_ID_* (from setup_agents.py) + the Core Tools' keys.
  #  - auth_settings_v2: the SWA linked-backend applies Easy Auth here (the function's lock);
  #    if Terraform "removed" it, the function would be exposed. The SWA registration owns it.
  # Clean destroy + apply still works: the baseline above is set on create, then deploy.ps1
  # links the SWA (auth) and layers the agent ids on.
  lifecycle {
    ignore_changes = [app_settings, auth_settings_v2]
  }

  tags = local.tags
}

# No CORS needed: the SWA links the Function as its backend, so /api/* is same-origin.
