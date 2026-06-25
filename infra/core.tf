# Storage (Functions backing + deployment container), Log Analytics, Application Insights.

# Deployer needs data-plane access to create the blob container and for the provider's
# post-create blob poll, since shared-key auth is disabled by tenant policy. Assigned at
# RG scope so it exists before the storage account is created.
resource "azurerm_role_assignment" "deployer_storage" {
  scope                = azurerm_resource_group.main.id
  role_definition_name = "Storage Blob Data Owner"
  principal_id         = data.azurerm_client_config.current.object_id
}

# Allow RBAC to propagate before the storage account's data-plane is touched.
resource "time_sleep" "rbac_propagation" {
  depends_on      = [azurerm_role_assignment.deployer_storage]
  create_duration = "90s"
}

resource "azurerm_storage_account" "main" {
  name                            = substr("st${local.base}", 0, 24)
  resource_group_name             = azurerm_resource_group.main.name
  location                        = azurerm_resource_group.main.location
  account_tier                    = "Standard"
  account_replication_type        = "LRS"
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  shared_access_key_enabled       = false # tenant policy: keyless only
  tags                            = local.tags

  depends_on = [time_sleep.rbac_propagation]
}

# Deployment container (management plane via azapi — no data-plane key needed).
resource "azapi_resource" "deploy_container" {
  type      = "Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01"
  name      = "deploy"
  parent_id = "${azurerm_storage_account.main.id}/blobServices/default"

  body = {
    properties = {
      publicAccess = "None"
    }
  }
}

resource "azurerm_log_analytics_workspace" "main" {
  name                = "log-${local.base}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "PerGB2018"
  retention_in_days   = 30
  tags                = local.tags
}

resource "azurerm_application_insights" "main" {
  name                = "appi-${local.base}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  workspace_id        = azurerm_log_analytics_workspace.main.id
  application_type    = "web"
  tags                = local.tags
}
