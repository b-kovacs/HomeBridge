# Microsoft Entra ID lockdown — NOTHING reachable to the public.
#  * Static Web App: gated by Entra login (frontend/staticwebapp.config.json requires an
#    authenticated user), restricted to a single assigned user (you).
#  * Function App: linked as the SWA backend (swa.tf). Linking automatically adds an
#    "Azure Static Web Apps" identity provider to the Function, so ONLY the SWA can call it
#    — the Function's own URL returns 401 to the public. We therefore do NOT configure any
#    Easy Auth on the Function ourselves (doing so fights that built-in lock).

data "azuread_client_config" "current" {}

locals {
  demo_role_id = "7f3b1d2e-4a5c-4e6f-8b9a-0c1d2e3f4a5b"
}

# App registration backing the SWA's Entra login (single tenant).
resource "azuread_application" "func_auth" {
  display_name     = "func-${local.base}-auth"
  owners           = [data.azuread_client_config.current.object_id]
  sign_in_audience = "AzureADMyOrg" # this Entra tenant only

  app_role {
    allowed_member_types = ["User"]
    description          = "Can access the Relocation Agent demo."
    display_name         = "Demo Access"
    enabled              = true
    id                   = local.demo_role_id
    value                = "Demo.Access"
  }

  # Basic sign-in scopes (Microsoft Graph) the SWA login requests.
  required_resource_access {
    resource_app_id = "00000003-0000-0000-c000-000000000000" # Microsoft Graph
    resource_access {
      id   = "37f7f235-527c-4136-accd-4a02d197296e" # openid
      type = "Scope"
    }
    resource_access {
      id   = "14dad69e-099b-42c9-810b-d002981feec1" # profile
      type = "Scope"
    }
    resource_access {
      id   = "64a6cdd6-aab1-4aaf-94b8-3cc8405e90d0" # email
      type = "Scope"
    }
    resource_access {
      id   = "7427e0e9-2fba-42fe-b0c0-848c9e6a8182" # offline_access
      type = "Scope"
    }
    resource_access {
      id   = "e1fe6dd8-ba31-4d61-89e7-88639da4683d" # User.Read
      type = "Scope"
    }
  }

  # SWA login uses the OIDC id_token flow, so the app must issue ID tokens
  # (otherwise: AADSTS700054 response_type 'id_token' is not enabled).
  web {
    implicit_grant {
      id_token_issuance_enabled = true
    }
  }

  # Redirect URIs are managed by azuread_application_redirect_uris.swa_login (separate, to
  # avoid a SWA <-> app-registration dependency cycle) — ignore them in the web block here.
  lifecycle {
    ignore_changes = [web[0].redirect_uris]
  }
}

# Client secret used by the Static Web App's server-side Entra login (aad provider).
resource "azuread_application_password" "func_auth" {
  application_id = azuread_application.func_auth.id
  display_name   = "swa-login"
}

# SWA login callback redirect URI (separate resource breaks the SWA <-> app-reg cycle).
resource "azuread_application_redirect_uris" "swa_login" {
  application_id = azuread_application.func_auth.id
  type           = "Web"
  redirect_uris  = ["https://${azurerm_static_web_app.main.default_host_name}/.auth/login/aad/callback"]
}

# Enterprise app: require an explicit app-role assignment to sign in.
resource "azuread_service_principal" "func_auth" {
  client_id                    = azuread_application.func_auth.client_id
  owners                       = [data.azuread_client_config.current.object_id]
  app_role_assignment_required = true
}

# Assign YOU the demo role — the only principal allowed to log in.
resource "azuread_app_role_assignment" "demo_user" {
  app_role_id         = local.demo_role_id
  principal_object_id = data.azuread_client_config.current.object_id
  resource_object_id  = azuread_service_principal.func_auth.object_id
}

# Pre-grant admin consent for the sign-in scopes, so no one is prompted to consent.
data "azuread_service_principal" "msgraph" {
  client_id = "00000003-0000-0000-c000-000000000000" # Microsoft Graph
}

resource "azuread_service_principal_delegated_permission_grant" "consent" {
  service_principal_object_id          = azuread_service_principal.func_auth.object_id
  resource_service_principal_object_id = data.azuread_service_principal.msgraph.object_id
  claim_values                         = ["openid", "profile", "email", "offline_access", "User.Read"]
}
