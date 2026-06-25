# Shared locals, naming, and the resource group.
# Per-service resources live in their own files: core.tf, functions.tf, foundry.tf,
# swa.tf, rbac.tf.

data "azurerm_client_config" "current" {}

resource "random_string" "suffix" {
  length  = 5
  upper   = false
  special = false
}

locals {
  # Globally-unique-ish base name, e.g. "relocdemo3x9k2"
  base = "${var.prefix}${var.environment}${random_string.suffix.result}"

  tags = merge(var.tags, {
    environment = var.environment
    managed_by  = "terraform"
  })

  # The four agentic-workflow capabilities. Each gets its own Foundry agent + file-search
  # vector store (created by scripts/setup_agents.py).
  capabilities = ["qa", "checklist", "process", "escalation"]
}

resource "azurerm_resource_group" "main" {
  name     = "rg-${local.base}"
  location = var.location
  tags     = local.tags
}
