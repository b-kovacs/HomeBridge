# Azure Static Web App (Standard) hosting the chat UI. Standard is required for custom
# Entra authentication (the Free tier rejects the `auth` block in staticwebapp.config.json)
# and for linking a bring-your-own Function backend. ~$9/month.

resource "azurerm_static_web_app" "main" {
  name                = "swa-${local.base}"
  resource_group_name = azurerm_resource_group.main.name
  location            = var.swa_location # SWA is only available in a few regions
  sku_tier            = "Standard"
  sku_size            = "Standard"
  tags                = local.tags

  # Entra login provider credentials, referenced by staticwebapp.config.json.
  app_settings = {
    AAD_CLIENT_ID     = azuread_application.func_auth.client_id
    AAD_CLIENT_SECRET = azuread_application_password.func_auth.value
  }
}

# Link the Python Function App as the SWA's backend so /api/* is same-origin and the SWA
# forwards the authenticated user to it. Requires the Standard plan.
resource "azurerm_static_web_app_function_app_registration" "main" {
  static_web_app_id = azurerm_static_web_app.main.id
  function_app_id   = azurerm_function_app_flex_consumption.main.id
}
