variable "subscription_id" {
  type        = string
  description = "Azure subscription ID to deploy into."
}

variable "location" {
  type        = string
  description = "Azure region. Use a region where the chosen Foundry model is available."
  default     = "swedencentral"
}

variable "swa_location" {
  type        = string
  description = "Static Web Apps region (limited set). Independent of `location`."
  default     = "westeurope"

  validation {
    condition     = contains(["centralus", "eastus2", "westus2", "westeurope", "eastasia"], var.swa_location)
    error_message = "swa_location must be one of: centralus, eastus2, westus2, westeurope, eastasia."
  }
}

variable "prefix" {
  type        = string
  description = "Short name prefix for all resources (lowercase, no spaces)."
  default     = "reloc"

  validation {
    condition     = can(regex("^[a-z][a-z0-9]{1,10}$", var.prefix))
    error_message = "prefix must be 2-11 chars, lowercase letters/digits, starting with a letter."
  }
}

variable "environment" {
  type        = string
  description = "Environment tag (e.g. dev, demo, prod)."
  default     = "demo"
}

variable "model_name" {
  type        = string
  description = "Foundry/Azure OpenAI model to deploy for the agents."
  default     = "gpt-5-mini"
}

variable "model_version" {
  type        = string
  description = "Model version for the deployment."
  default     = "2025-08-07"
}

variable "model_capacity" {
  type        = number
  description = "Deployment capacity in thousands of TPM."
  default     = 50
}

variable "tags" {
  type        = map(string)
  description = "Common tags applied to all resources."
  default = {
    project = "relocation-agent"
  }
}
