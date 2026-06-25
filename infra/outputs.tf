output "resource_group" {
  value = azurerm_resource_group.main.name
}

output "function_app_name" {
  description = "Use with: func azure functionapp publish <name>"
  value       = azurerm_function_app_flex_consumption.main.name
}

output "function_app_hostname" {
  value = azurerm_function_app_flex_consumption.main.default_hostname
}

output "static_web_app_hostname" {
  value = azurerm_static_web_app.main.default_host_name
}

output "static_web_app_name" {
  value = azurerm_static_web_app.main.name
}

output "function_app_api_base" {
  description = "Absolute API base the frontend uses cross-origin (write into frontend/config.js)."
  value       = "https://${azurerm_function_app_flex_consumption.main.default_hostname}/api"
}

output "auth_client_id" {
  description = "Entra app (client) id backing the Static Web App's login."
  value       = azuread_application.func_auth.client_id
}

output "static_web_app_api_key" {
  description = "Deployment token for: swa deploy ../frontend --deployment-token <key>"
  value       = azurerm_static_web_app.main.api_key
  sensitive   = true
}

output "foundry_project_endpoint" {
  description = "AIProjectClient(endpoint=...) value."
  value       = local.foundry_project_endpoint
}

output "model_deployment_name" {
  value = azurerm_cognitive_deployment.chat.name
}

output "azure_openai_endpoint" {
  description = "Azure OpenAI endpoint for the live (simple chat) backend + live evals."
  value       = azurerm_cognitive_account.main.endpoint
}

# Convenience block for backend/local.settings.json and setup_agents.py — copy into env.
output "local_settings_env" {
  description = "Env values for backend/local.settings.json and the setup scripts."
  value = {
    FOUNDRY_PROJECT_ENDPOINT = local.foundry_project_endpoint
    FOUNDRY_MODEL_DEPLOYMENT = azurerm_cognitive_deployment.chat.name
  }
}
