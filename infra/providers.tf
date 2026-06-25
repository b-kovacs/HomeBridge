terraform {
  required_version = ">= 1.6.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.20"
    }
    azapi = {
      source  = "azure/azapi"
      version = "~> 2.2"
    }
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 3.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.12"
    }
  }

  # Immutable infra: pin a remote state backend so the environment is reproducible
  # and shared. Uncomment and fill in after creating the state storage account.
  #
  # backend "azurerm" {
  #   resource_group_name  = "rg-tfstate"
  #   storage_account_name = "<tfstate-storage>"
  #   container_name       = "tfstate"
  #   key                  = "relocation-agent.tfstate"
  # }
}

provider "azurerm" {
  subscription_id = var.subscription_id
  # Tenant policy forbids shared-key storage auth — use Entra ID for data-plane ops.
  storage_use_azuread = true
  features {}
}

provider "azapi" {
  subscription_id = var.subscription_id
}

provider "azuread" {}
