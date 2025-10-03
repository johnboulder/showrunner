#!/bin/bash

# Dev Config Toggle Script
# Toggles between WORK and PERSONAL development configurations
# Manages .npmrc, .aws/credentials, .gitconfig, and .ssh/config files

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to update environment variable in bashrc
update_bashrc_env_var() {
    local new_state="$1"

    # Set the environment variable in the current session immediately
    export DEV_CONFIG_STATE="$new_state"

    if ! grep -q "export DEV_CONFIG_STATE" ~/.bashrc 2>/dev/null; then
        echo "export DEV_CONFIG_STATE=\"$new_state\"" >> ~/.bashrc
        print_status "Added DEV_CONFIG_STATE=\"$new_state\" to ~/.bashrc"
    else
        sed -i.bak "s/export DEV_CONFIG_STATE=.*/export DEV_CONFIG_STATE=\"$new_state\"/" ~/.bashrc
        print_status "Updated DEV_CONFIG_STATE=\"$new_state\" in ~/.bashrc"
    fi

    print_status "Set DEV_CONFIG_STATE=\"$new_state\" in current session"
}

# Function to get current state from bashrc
get_current_state_from_bashrc() {
    if grep -q "export DEV_CONFIG_STATE" ~/.bashrc 2>/dev/null; then
        grep "export DEV_CONFIG_STATE" ~/.bashrc | tail -1 | sed 's/.*DEV_CONFIG_STATE="\([^"]*\)".*/\1/'
    else
        echo ""
    fi
}

# Function to auto-toggle environment state at startup
auto_toggle_env_state() {
    # Read the current state from bashrc instead of environment variable
    local current_state="$(get_current_state_from_bashrc)"

    print_status "Current DEV_CONFIG_STATE from ~/.bashrc: ${current_state:-UNSET}"

    if [[ "$current_state" == "PERSONAL" ]]; then
        print_status "Auto-toggling from PERSONAL to WORK"
        export DEV_CONFIG_STATE="WORK"
        update_bashrc_env_var "WORK"
    elif [[ "$current_state" == "WORK" ]]; then
        print_status "Auto-toggling from WORK to PERSONAL"
        export DEV_CONFIG_STATE="PERSONAL"
        update_bashrc_env_var "PERSONAL"
    else
        # Unset or unknown state - default to WORK
        print_status "DEV_CONFIG_STATE is unset, defaulting to WORK"
        export DEV_CONFIG_STATE="WORK"
        update_bashrc_env_var "WORK"
    fi

    print_status "After auto-toggle: DEV_CONFIG_STATE=${DEV_CONFIG_STATE}"
}

# Function to initialize environment on startup
initialize_environment() {
    print_status "Initializing environment state..."

    # Auto-toggle the environment state first
    auto_toggle_env_state

    print_status "Environment initialized: DEV_CONFIG_STATE=${DEV_CONFIG_STATE}"
}

# Function to safely copy files/directories
safe_copy() {
    local source="$1"
    local dest="$2"
    local type="$3"  # "file" or "directory"

    if [[ "$type" == "directory" ]]; then
        if [[ -d "$source" ]]; then
            if [[ -d "$dest" ]]; then
                print_warning "Destination directory $dest already exists, removing it first"
                rm -rf "$dest"
            fi
            cp -r "$source" "$dest"
            print_status "Copied directory: $source -> $dest"
        else
            print_warning "Source directory $source does not exist"
        fi
    else
        if [[ -f "$source" ]]; then
            if [[ -f "$dest" ]]; then
                print_warning "Destination file $dest already exists, removing it first"
                rm -f "$dest"
            fi
            cp "$source" "$dest"
            print_status "Copied file: $source -> $dest"
        else
            print_warning "Source file $source does not exist"
        fi
    fi
}

# Function to validate configuration state
validate_config_state() {
    local errors=()
    local warnings=()

    # Check for mixed states that could cause problems
    local has_npmrc_personal=$([ -f "$HOME/.npmrc.personal" ] && echo "true" || echo "false")
    local has_npmrc_work=$([ -f "$HOME/.npmrc.work" ] && echo "true" || echo "false")
    local has_aws_personal=$([ -f "$HOME/.aws/credentials_personal" ] && echo "true" || echo "false")
    local has_aws_work=$([ -f "$HOME/.aws/credentials_work" ] && echo "true" || echo "false")
    local has_git_personal=$([ -f "$HOME/.gitconfig.personal" ] && echo "true" || echo "false")
    local has_git_work=$([ -f "$HOME/.gitconfig.work" ] && echo "true" || echo "false")
    local has_ssh_personal=$([ -f "$HOME/.ssh/config_personal" ] && echo "true" || echo "false")
    local has_ssh_work=$([ -f "$HOME/.ssh/config_work" ] && echo "true" || echo "false")

    # Check for partial backup states (some personal files exist but not others)
    local personal_count=0
    local work_count=0

    [[ "$has_npmrc_personal" == "true" ]] && ((personal_count++))
    [[ "$has_aws_personal" == "true" ]] && ((personal_count++))
    [[ "$has_git_personal" == "true" ]] && ((personal_count++))
    [[ "$has_ssh_personal" == "true" ]] && ((personal_count++))

    [[ "$has_npmrc_work" == "true" ]] && ((work_count++))
    [[ "$has_aws_work" == "true" ]] && ((work_count++))
    [[ "$has_git_work" == "true" ]] && ((work_count++))
    [[ "$has_ssh_work" == "true" ]] && ((work_count++))

    # Mixed personal state check
    if [[ $personal_count -gt 0 && $personal_count -lt 4 ]]; then
        errors+=("MIXED PERSONAL STATE: Only some personal backup files exist.")
        [[ "$has_npmrc_personal" == "false" ]] && errors+=("  Missing: ~/.npmrc.personal")
        [[ "$has_aws_personal" == "false" ]] && errors+=("  Missing: ~/.aws/credentials_personal")
        [[ "$has_git_personal" == "false" ]] && errors+=("  Missing: ~/.gitconfig.personal")
        [[ "$has_ssh_personal" == "false" ]] && errors+=("  Missing: ~/.ssh/config_personal")
    fi

    # Mixed work state check
    if [[ $work_count -gt 0 && $work_count -lt 4 ]]; then
        errors+=("MIXED WORK STATE: Only some work backup files exist.")
        [[ "$has_npmrc_work" == "false" ]] && errors+=("  Missing: ~/.npmrc.work")
        [[ "$has_aws_work" == "false" ]] && errors+=("  Missing: ~/.aws/credentials_work")
        [[ "$has_git_work" == "false" ]] && errors+=("  Missing: ~/.gitconfig.work")
        [[ "$has_ssh_work" == "false" ]] && errors+=("  Missing: ~/.ssh/config_work")
    fi

    # Check for missing active config files
    local missing_active=()
    [[ ! -f "$HOME/.npmrc" ]] && missing_active+=("~/.npmrc")
    [[ ! -f "$HOME/.aws/credentials" ]] && missing_active+=("~/.aws/credentials")
    [[ ! -f "$HOME/.gitconfig" ]] && missing_active+=("~/.gitconfig")
    [[ ! -f "$HOME/.ssh/config" ]] && missing_active+=("~/.ssh/config")

    if [[ ${#missing_active[@]} -gt 0 ]]; then
        warnings+=("Missing active configuration files: ${missing_active[*]}")
    fi

    # Check if we're in an uninitialized state (no backups exist)
    if [[ $personal_count -eq 0 && $work_count -eq 0 ]]; then
        warnings+=("No backup configuration files found. This appears to be the first run.")
    fi

    # Report results
    if [[ ${#errors[@]} -gt 0 ]]; then
        print_error "Configuration validation failed! Found ${#errors[@]} error(s):"
        for error in "${errors[@]}"; do
            echo -e "${RED}  ✗${NC} $error"
        done
        echo ""
        print_error "Please resolve these issues before proceeding:"
        echo "  1. Remove incomplete backup files, or"
        echo "  2. Manually create missing backup files from existing configs, or"
        echo "  3. Run the script with 'reset' command to start fresh"
        echo ""
        return 1
    fi

    if [[ ${#warnings[@]} -gt 0 ]]; then
        print_warning "Configuration warnings:"
        for warning in "${warnings[@]}"; do
            echo -e "${YELLOW}  ⚠${NC} $warning"
        done
        echo ""
    fi

    return 0
}

# Function to reset configuration (emergency cleanup)
reset_config() {
    print_warning "RESET MODE: This will remove all backup configuration files!"
    echo "This will delete:"
    echo "  - ~/.npmrc.personal"
    echo "  - ~/.npmrc.work"
    echo "  - ~/.aws/credentials_personal"
    echo "  - ~/.aws/credentials_work"
    echo "  - ~/.gitconfig.personal"
    echo "  - ~/.gitconfig.work"
    echo "  - ~/.ssh/config_personal"
    echo "  - ~/.ssh/config_work"
    echo ""
    echo "Your active configuration files will be preserved."
    echo ""
    read -p "Are you sure you want to continue? (type 'yes' to confirm): " confirm

    if [[ "$confirm" != "yes" ]]; then
        print_status "Reset cancelled."
        return 0
    fi

    print_status "Removing backup configuration files..."

    [[ -f "$HOME/.npmrc.personal" ]] && rm -f "$HOME/.npmrc.personal" && print_status "Removed ~/.npmrc.personal"
    [[ -f "$HOME/.npmrc.work" ]] && rm -f "$HOME/.npmrc.work" && print_status "Removed ~/.npmrc.work"
    [[ -f "$HOME/.aws/credentials_personal" ]] && rm -f "$HOME/.aws/credentials_personal" && print_status "Removed ~/.aws/credentials_personal"
    [[ -f "$HOME/.aws/credentials_work" ]] && rm -f "$HOME/.aws/credentials_work" && print_status "Removed ~/.aws/credentials_work"
    [[ -f "$HOME/.gitconfig.personal" ]] && rm -f "$HOME/.gitconfig.personal" && print_status "Removed ~/.gitconfig.personal"
    [[ -f "$HOME/.gitconfig.work" ]] && rm -f "$HOME/.gitconfig.work" && print_status "Removed ~/.gitconfig.work"
    [[ -f "$HOME/.ssh/config_personal" ]] && rm -f "$HOME/.ssh/config_personal" && print_status "Removed ~/.ssh/config_personal"
    [[ -f "$HOME/.ssh/config_work" ]] && rm -f "$HOME/.ssh/config_work" && print_status "Removed ~/.ssh/config_work"

    # Reset environment variable to PERSONAL as default
    export DEV_CONFIG_STATE="PERSONAL"
    if grep -q "export DEV_CONFIG_STATE" ~/.bashrc 2>/dev/null; then
        sed -i.bak '/export DEV_CONFIG_STATE/d' ~/.bashrc
        print_status "Removed DEV_CONFIG_STATE from ~/.bashrc"
    fi
    update_bashrc_env_var "PERSONAL"

    print_success "Configuration reset complete! DEV_CONFIG_STATE set to PERSONAL."
}

# Function to apply configuration based on current DEV_CONFIG_STATE
apply_configuration() {
    local current_state="${DEV_CONFIG_STATE:-PERSONAL}"

    print_status "Applying $current_state configuration..."

    if [[ "$current_state" == "WORK" ]]; then
        # Apply work configurations
        if [[ -f "$HOME/.npmrc.work" ]]; then
            safe_copy "$HOME/.npmrc.work" "$HOME/.npmrc" "file"
        else
            print_warning "No .npmrc.work file found"
        fi

        if [[ -f "$HOME/.aws/credentials_work" ]]; then
            safe_copy "$HOME/.aws/credentials_work" "$HOME/.aws/credentials" "file"
        else
            print_warning "No .aws/credentials_work file found"
        fi

        if [[ -f "$HOME/.gitconfig.work" ]]; then
            safe_copy "$HOME/.gitconfig.work" "$HOME/.gitconfig" "file"
        else
            print_warning "No .gitconfig.work file found"
        fi

        if [[ -f "$HOME/.ssh/config_work" ]]; then
            safe_copy "$HOME/.ssh/config_work" "$HOME/.ssh/config" "file"
        else
            print_warning "No .ssh/config_work file found"
        fi

        # Manage SSH agent for work configuration
        manage_ssh_agent "WORK"

        print_success "Applied WORK configuration successfully!"

    elif [[ "$current_state" == "PERSONAL" ]]; then
        # Apply personal configurations
        if [[ -f "$HOME/.npmrc.personal" ]]; then
            safe_copy "$HOME/.npmrc.personal" "$HOME/.npmrc" "file"
        else
            print_warning "No .npmrc.personal file found"
        fi

        if [[ -f "$HOME/.aws/credentials_personal" ]]; then
            safe_copy "$HOME/.aws/credentials_personal" "$HOME/.aws/credentials" "file"
        else
            print_warning "No .aws/credentials_personal file found"
        fi

        if [[ -f "$HOME/.gitconfig.personal" ]]; then
            safe_copy "$HOME/.gitconfig.personal" "$HOME/.gitconfig" "file"
        else
            print_warning "No .gitconfig.personal file found"
        fi

        if [[ -f "$HOME/.ssh/config_personal" ]]; then
            safe_copy "$HOME/.ssh/config_personal" "$HOME/.ssh/config" "file"
        else
            print_warning "No .ssh/config_personal file found"
        fi

        # Manage SSH agent for personal configuration
        manage_ssh_agent "PERSONAL"

        print_success "Applied PERSONAL configuration successfully!"
    else
        print_error "Unknown DEV_CONFIG_STATE: $current_state"
        return 1
    fi
}

# Function to manage SSH agent keys
manage_ssh_agent() {
    local config_state="$1"

    print_status "Managing SSH agent for $config_state configuration..."

    # Start SSH agent if not running
    if [ -z "$SSH_AUTH_SOCK" ] || [ ! -S "$SSH_AUTH_SOCK" ]; then
        print_status "Starting SSH agent..."
        eval "$(ssh-agent -s)"
        export SSH_AGENT_STARTED=true
    fi

    # Clear existing keys from agent
    print_status "Clearing existing SSH keys from agent..."
    ssh-add -D 2>/dev/null || print_warning "Could not clear SSH agent (might be empty)"

    # Add appropriate keys based on configuration state
    if [[ "$config_state" == "WORK" ]]; then
        # Load work-specific SSH keys
        local work_keys=(
            "$HOME/.ssh/id_ed25519_work"
            "$HOME/.ssh/id_rsa_work"
            "$HOME/.ssh/id_ed25519"
            "$HOME/.ssh/id_rsa"
        )

        for key in "${work_keys[@]}"; do
            if [[ -f "$key" ]]; then
                print_status "Adding work SSH key: $key"
                if ssh-add "$key" 2>/dev/null; then
                    print_success "Successfully added $key to SSH agent"
                else
                    print_warning "Failed to add $key to SSH agent (might require passphrase)"
                fi
            fi
        done

    elif [[ "$config_state" == "PERSONAL" ]]; then
        # Load personal-specific SSH keys
        local personal_keys=(
            "$HOME/.ssh/id_ed25519_personal"
            "$HOME/.ssh/id_rsa_personal"
        )

        for key in "${personal_keys[@]}"; do
            if [[ -f "$key" ]]; then
                print_status "Adding personal SSH key: $key"
                if ssh-add "$key" 2>/dev/null; then
                    print_success "Successfully added $key to SSH agent"
                else
                    print_warning "Failed to add $key to SSH agent (might require passphrase)"
                fi
            fi
        done
    fi

    # Display loaded keys
    print_status "Currently loaded SSH keys:"
    if ssh-add -l 2>/dev/null; then
        print_success "SSH agent keys loaded successfully"
    else
        print_warning "No SSH keys currently loaded in agent"
    fi
}

# Function to show current status
show_status() {
    print_status "Current configuration status:"

    local current_state="${DEV_CONFIG_STATE:-UNKNOWN}"
    echo "  Current DEV_CONFIG_STATE: $current_state"

    echo ""
    echo "File status:"
    echo "  ~/.npmrc: $([ -f "$HOME/.npmrc" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.npmrc.personal: $([ -f "$HOME/.npmrc.personal" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.npmrc.work: $([ -f "$HOME/.npmrc.work" ] && echo "EXISTS" || echo "MISSING")"
    echo ""
    echo "  ~/.aws/credentials: $([ -f "$HOME/.aws/credentials" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.aws/credentials_personal: $([ -f "$HOME/.aws/credentials_personal" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.aws/credentials_work: $([ -f "$HOME/.aws/credentials_work" ] && echo "EXISTS" || echo "MISSING")"
    echo ""
    echo "  ~/.gitconfig: $([ -f "$HOME/.gitconfig" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.gitconfig.personal: $([ -f "$HOME/.gitconfig.personal" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.gitconfig.work: $([ -f "$HOME/.gitconfig.work" ] && echo "EXISTS" || echo "MISSING")"
    echo ""
    echo "  ~/.ssh/config: $([ -f "$HOME/.ssh/config" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.ssh/config_personal: $([ -f "$HOME/.ssh/config_personal" ] && echo "EXISTS" || echo "MISSING")"
    echo "  ~/.ssh/config_work: $([ -f "$HOME/.ssh/config_work" ] && echo "EXISTS" || echo "MISSING")"

    echo ""
    print_status "Running validation check..."
    validate_config_state
}

# Initialize environment state before any operations
initialize_environment

# Apply the configuration based on the current state
apply_configuration

# Main script logic
case "${1:-}" in
    "work"|"WORK")
        # Force set to WORK mode
        export DEV_CONFIG_STATE="WORK"
        update_bashrc_env_var "WORK"
        apply_configuration
        ;;
    "personal"|"PERSONAL")
        # Force set to PERSONAL mode
        export DEV_CONFIG_STATE="PERSONAL"
        update_bashrc_env_var "PERSONAL"
        apply_configuration
        ;;
    "status"|"STATUS")
        show_status
        ;;
    "reset"|"RESET")
        reset_config
        ;;
    "validate"|"VALIDATE")
        print_status "Running configuration validation..."
        if validate_config_state; then
            print_success "Configuration validation passed!"
        fi
        ;;
    "toggle"|"TOGGLE"|"")
        # For toggle, we've already toggled at startup, just apply the configuration
        print_status "Configuration already toggled and applied during initialization"
        ;;
    "help"|"--help"|"-h")
        echo "Dev Config Toggle Script"
        echo ""
        echo "Usage: $0 [command]"
        echo ""
        echo "Commands:"
        echo "  work, WORK       - Force switch to work configuration"
        echo "  personal, PERSONAL - Force switch to personal configuration"
        echo "  toggle, TOGGLE   - Auto-toggle between configurations (default)"
        echo "  status, STATUS   - Show current configuration status"
        echo "  validate, VALIDATE - Check configuration file consistency"
        echo "  reset, RESET     - Remove all backup files (emergency cleanup)"
        echo "  help, --help, -h - Show this help message"
        echo ""
        echo "If no command is provided, the script will auto-toggle."
        echo ""
        echo "This script manages .npmrc, .aws/credentials, .gitconfig, and .ssh/config files"
        echo "by switching between work and personal versions."
        echo ""
        echo "The script automatically toggles DEV_CONFIG_STATE on every run"
        echo "and applies the corresponding configuration files."
        ;;
    *)
        print_error "Unknown command: $1"
        echo "Use '$0 help' for usage information."
        exit 1
        ;;
esac

print_status "Current DEV_CONFIG_STATE: ${DEV_CONFIG_STATE}"
print_status "Remember to source your ~/.bashrc or start a new terminal session to pick up environment variable changes."
