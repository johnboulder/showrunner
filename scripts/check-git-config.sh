#!/bin/bash

# Git Configuration Diagnostic Script
# Checks git configuration, SSH keys, and repository access

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[⚠]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

print_header() {
    echo -e "${CYAN}================================${NC}"
    echo -e "${CYAN}$1${NC}"
    echo -e "${CYAN}================================${NC}"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to test SSH connection
test_ssh_connection() {
    local host="$1"
    local identity_file="$2"

    if [ -n "$identity_file" ] && [ -f "$identity_file" ]; then
        print_status "Testing SSH connection to $host with key $identity_file..."
        if ssh -T -i "$identity_file" -o ConnectTimeout=10 -o BatchMode=yes "$host" 2>&1 | grep -q "successfully authenticated"; then
            print_success "SSH connection to $host successful with $identity_file"
            return 0
        else
            print_error "SSH connection to $host failed with $identity_file"
            return 1
        fi
    else
        print_status "Testing SSH connection to $host..."
        if ssh -T -o ConnectTimeout=10 -o BatchMode=yes "$host" 2>&1 | grep -q "successfully authenticated"; then
            print_success "SSH connection to $host successful"
            return 0
        else
            print_error "SSH connection to $host failed"
            return 1
        fi
    fi
}

# Function to check git remote access
test_git_remote_access() {
    local remote_url="$1"
    print_status "Testing git remote access to $remote_url..."

    if git ls-remote "$remote_url" >/dev/null 2>&1; then
        print_success "Git remote access successful"
        return 0
    else
        print_error "Git remote access failed"
        return 1
    fi
}

# Main diagnostic function
run_diagnostics() {
    print_header "GIT CONFIGURATION DIAGNOSTICS"

    # Check current environment state
    print_header "ENVIRONMENT STATE"
    echo "Current DEV_CONFIG_STATE: ${DEV_CONFIG_STATE:-UNSET}"
    echo "Current working directory: $(pwd)"
    echo "Current user: $(whoami)"
    echo "Shell: $SHELL"
    echo ""

    # Check basic tools
    print_header "BASIC TOOLS CHECK"
    if command_exists git; then
        print_success "Git is installed: $(git --version)"
    else
        print_error "Git is not installed"
        return 1
    fi

    if command_exists ssh; then
        print_success "SSH is available: $(ssh -V 2>&1 | head -1)"
    else
        print_error "SSH is not available"
        return 1
    fi
    echo ""

    # Check git configuration
    print_header "GIT CONFIGURATION"
    if git config user.name >/dev/null 2>&1; then
        print_success "Git user.name: $(git config user.name)"
    else
        print_error "Git user.name is not set"
    fi

    if git config user.email >/dev/null 2>&1; then
        print_success "Git user.email: $(git config user.email)"
    else
        print_error "Git user.email is not set"
    fi

    echo ""
    print_status "All git configuration:"
    git config --list | grep -E "(user\.|core\.)" || echo "No user/core config found"
    echo ""

    # Check SSH configuration
    print_header "SSH CONFIGURATION"
    if [ -f ~/.ssh/config ]; then
        print_success "SSH config file exists"
        echo ""
        print_status "SSH config contents:"
        cat ~/.ssh/config
        echo ""
    else
        print_warning "No SSH config file found"
    fi

    # Check SSH keys
    print_header "SSH KEYS"
    ssh_keys_found=false

    for key_type in rsa ed25519 ecdsa; do
        private_key="$HOME/.ssh/id_$key_type"
        public_key="$HOME/.ssh/id_$key_type.pub"

        if [ -f "$private_key" ]; then
            print_success "Private key found: $private_key"
            ssh_keys_found=true

            # Check key permissions
            key_perms=$(stat -f "%OLp" "$private_key" 2>/dev/null || stat -c "%a" "$private_key" 2>/dev/null)
            if [ "$key_perms" = "600" ]; then
                print_success "Key permissions are correct (600)"
            else
                print_warning "Key permissions are $key_perms (should be 600)"
            fi
        fi

        if [ -f "$public_key" ]; then
            print_success "Public key found: $public_key"
            echo "  Key fingerprint: $(ssh-keygen -lf "$public_key" 2>/dev/null || echo 'Unable to get fingerprint')"
        fi
    done

    # Check for personal/work specific keys
    for suffix in personal work; do
        for key_type in rsa ed25519 ecdsa; do
            private_key="$HOME/.ssh/id_${key_type}_${suffix}"
            public_key="$HOME/.ssh/id_${key_type}_${suffix}.pub"

            if [ -f "$private_key" ]; then
                print_success "Found ${suffix} private key: $private_key"
                ssh_keys_found=true
            fi

            if [ -f "$public_key" ]; then
                print_success "Found ${suffix} public key: $public_key"
            fi
        done
    done

    if [ "$ssh_keys_found" = false ]; then
        print_error "No SSH keys found"
    fi
    echo ""

    # Check SSH agent
    print_header "SSH AGENT"
    if [ -n "$SSH_AUTH_SOCK" ] && [ -S "$SSH_AUTH_SOCK" ]; then
        print_success "SSH agent is running"
        print_status "Loaded SSH keys:"
        ssh-add -l 2>/dev/null || print_warning "No keys loaded in SSH agent"
    else
        print_warning "SSH agent is not running or not accessible"
    fi
    echo ""

    # Test SSH connections
    print_header "SSH CONNECTION TESTS"

    # Test GitHub
    test_ssh_connection "git@github.com"

    # Test with specific keys if they exist
    if [ -f ~/.ssh/id_ed25519_personal ]; then
        test_ssh_connection "git@github.com" ~/.ssh/id_ed25519_personal
    fi

    if [ -f ~/.ssh/id_ed25519_work ]; then
        test_ssh_connection "git@github.com" ~/.ssh/id_ed25519_work
    fi
    echo ""

    # Check current repository
    print_header "CURRENT REPOSITORY"
    if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
        print_success "Currently in a git repository"

        # Get repository info
        repo_root=$(git rev-parse --show-toplevel)
        current_branch=$(git branch --show-current 2>/dev/null || echo "detached HEAD")
        print_status "Repository root: $repo_root"
        print_status "Current branch: $current_branch"

        # Check remotes
        print_status "Remote repositories:"
        git remote -v || print_warning "No remotes configured"

        # Test remote access
        if git remote get-url origin >/dev/null 2>&1; then
            origin_url=$(git remote get-url origin)
            print_status "Testing access to origin: $origin_url"
            test_git_remote_access "$origin_url"
        else
            print_warning "No origin remote configured"
        fi

        # Check current status
        print_status "Repository status:"
        git status --porcelain | head -10 || echo "Clean working directory"

    else
        print_warning "Not currently in a git repository"
    fi
    echo ""

    # Check for common issues
    print_header "COMMON ISSUES CHECK"

    # Check if using HTTPS instead of SSH
    if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
        if git remote get-url origin 2>/dev/null | grep -q "https://"; then
            print_warning "Remote origin is using HTTPS instead of SSH"
            print_status "Consider changing to SSH: git remote set-url origin git@github.com:username/repo.git"
        fi
    fi

    # Check git credential helper
    credential_helper=$(git config credential.helper 2>/dev/null || echo "none")
    if [ "$credential_helper" != "none" ]; then
        print_status "Git credential helper: $credential_helper"
    else
        print_status "No git credential helper configured"
    fi

    print_header "DIAGNOSTICS COMPLETE"
}

# Function to fix common issues
fix_common_issues() {
    print_header "ATTEMPTING TO FIX COMMON ISSUES"

    # Start SSH agent if not running
    if [ -z "$SSH_AUTH_SOCK" ] || [ ! -S "$SSH_AUTH_SOCK" ]; then
        print_status "Starting SSH agent..."
        eval "$(ssh-agent -s)"
    fi

    # Add SSH keys to agent
    for key_file in ~/.ssh/id_rsa ~/.ssh/id_ed25519 ~/.ssh/id_ed25519_personal ~/.ssh/id_ed25519_work; do
        if [ -f "$key_file" ]; then
            print_status "Adding $key_file to SSH agent..."
            ssh-add "$key_file" 2>/dev/null && print_success "Added $key_file" || print_warning "Failed to add $key_file"
        fi
    done

    # Fix SSH key permissions
    for key_file in ~/.ssh/id_*; do
        if [ -f "$key_file" ] && [[ ! "$key_file" == *.pub ]]; then
            chmod 600 "$key_file"
            print_status "Fixed permissions for $key_file"
        fi
    done

    print_header "FIX ATTEMPTS COMPLETE"
}

# Function to show help
show_help() {
    echo "Git Configuration Diagnostic Script"
    echo ""
    echo "Usage: $0 [command]"
    echo ""
    echo "Commands:"
    echo "  check, diagnose  - Run full diagnostics (default)"
    echo "  fix             - Attempt to fix common issues"
    echo "  ssh-test        - Test SSH connections only"
    echo "  git-test        - Test git repository access only"
    echo "  help, --help    - Show this help message"
    echo ""
}

# Main script logic
case "${1:-check}" in
    "check"|"diagnose"|"")
        run_diagnostics
        ;;
    "fix")
        fix_common_issues
        echo ""
        print_status "Re-running diagnostics after fixes..."
        echo ""
        run_diagnostics
        ;;
    "ssh-test")
        print_header "SSH CONNECTION TESTS ONLY"
        test_ssh_connection "git@github.com"
        if [ -f ~/.ssh/id_ed25519_personal ]; then
            test_ssh_connection "git@github.com" ~/.ssh/id_ed25519_personal
        fi
        if [ -f ~/.ssh/id_ed25519_work ]; then
            test_ssh_connection "git@github.com" ~/.ssh/id_ed25519_work
        fi
        ;;
    "git-test")
        print_header "GIT REPOSITORY ACCESS TESTS ONLY"
        if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
            if git remote get-url origin >/dev/null 2>&1; then
                origin_url=$(git remote get-url origin)
                test_git_remote_access "$origin_url"
            else
                print_error "No origin remote configured"
            fi
        else
            print_error "Not in a git repository"
        fi
        ;;
    "help"|"--help"|"-h")
        show_help
        ;;
    *)
        print_error "Unknown command: $1"
        show_help
        exit 1
        ;;
esac
