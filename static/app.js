// Main application state
let state = {
    isUnlocked: false,
    authHash: null,
    encryptionKey: null,
    salt: null,
    secrets: [],
    updateInterval: null
};

/**
 * Initialize app
 */
document.addEventListener('DOMContentLoaded', () => {
    // Allow Enter key to submit password
    document.getElementById('passwordInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            login();
        }
    });
});

/**
 * Login / Unlock vault
 */
async function login() {
    const password = document.getElementById('passwordInput').value;
    const errorEl = document.getElementById('loginError');
    
    errorEl.classList.add('hidden');
    
    if (!password) {
        showError(errorEl, 'Please enter a password');
        return;
    }
    
    try {
        // Get salt from server
        const saltResponse = await fetch('/api/salt');
        const saltData = await saltResponse.json();
        
        let salt, authHash, encryptionKey;
        
        if (saltData.salt === null) {
            // FIRST TIME - Auto-create vault
            salt = generateSalt();
            authHash = await hashPasswordForAuth(password, salt);
            encryptionKey = await deriveEncryptionKey(password, salt);
            
            // Create empty vault
            const emptySecrets = [];
            const encryptedBlob = await encrypt(emptySecrets, encryptionKey);
            
            // Auto-create vault on server
            const response = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    auth_hash: authHash,
                    salt: salt,
                    encrypted_blob: encryptedBlob
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                state.isUnlocked = true;
                state.authHash = authHash;
                state.encryptionKey = encryptionKey;
                state.salt = salt;
                state.secrets = emptySecrets;
                showDashboard();
            } else {
                showError(errorEl, data.error || 'Failed to create vault');
            }
            
        } else {
            // RETURNING USER - Authenticate
            salt = saltData.salt;
            authHash = await hashPasswordForAuth(password, salt);
            encryptionKey = await deriveEncryptionKey(password, salt);
            
            const response = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    auth_hash: authHash
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Decrypt vault
                try {
                    const secrets = await decrypt(data.encrypted_blob, encryptionKey);
                    state.isUnlocked = true;
                    state.authHash = authHash;
                    state.encryptionKey = encryptionKey;
                    state.salt = salt;
                    state.secrets = secrets;
                    showDashboard();
                } catch (e) {
                    showError(errorEl, 'Wrong password');
                }
            } else {
                showError(errorEl, 'Wrong password');
            }
        }
        
        // Clear password input
        document.getElementById('passwordInput').value = '';
        
    } catch (e) {
        showError(errorEl, 'Error: ' + e.message);
    }
}

/**
 * Show dashboard
 */
function showDashboard() {
    document.getElementById('loginScreen').classList.remove('login-screen');
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('dashboard').classList.add('active');
    
    renderSecrets();
    startAutoUpdate();
}

/**
 * Lock vault
 */
function lock() {
    // Stop updates
    if (state.updateInterval) {
        clearInterval(state.updateInterval);
    }
    
    // Clear state
    state = {
        isUnlocked: false,
        authHash: null,
        encryptionKey: null,
        salt: null,
        secrets: [],
        updateInterval: null
    };
    
    // Show login screen
    document.getElementById('dashboard').classList.remove('active');
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('loginScreen').classList.add('login-screen');
}

/**
 * Render secrets list
 */
async function renderSecrets() {
    const listEl = document.getElementById('secretsList');
    const emptyEl = document.getElementById('emptyState');
    
    if (state.secrets.length === 0) {
        listEl.innerHTML = '';
        emptyEl.classList.remove('hidden');
        return;
    }
    
    emptyEl.classList.add('hidden');
    listEl.innerHTML = '';
    
    for (const secret of state.secrets) {
        const card = await createSecretCard(secret);
        listEl.appendChild(card);
    }
}

/**
 * Create secret card element
 */
async function createSecretCard(secret) {
    const card = document.createElement('div');
    card.className = 'secret-card';
    card.dataset.name = secret.name;
    
    // Generate TOTP code
    const code = await generateTOTP(secret.secret);
    const remaining = getTimeRemaining();
    const progress = getProgressPercentage();
    
    card.innerHTML = `
        <div class="secret-name">
            <span>${escapeHtml(secret.name)}</span>
            <button class="delete-btn" onclick="deleteSecret('${escapeHtml(secret.name)}'); event.stopPropagation();">×</button>
        </div>
        <div class="code-display">
            <div class="code">${code}</div>
            <div class="timer">
                <div class="timer-text">⏱ ${remaining}s</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${progress}%"></div>
                </div>
            </div>
        </div>
    `;
    
    // Click to copy
    card.addEventListener('click', () => {
        copyCode(card, code);
    });
    
    return card;
}

/**
 * Copy code to clipboard
 */
async function copyCode(card, code) {
    try {
        await navigator.clipboard.writeText(code);
        
        // Visual feedback
        card.classList.add('copied');
        setTimeout(() => {
            card.classList.remove('copied');
        }, 1000);
    } catch (e) {
        console.error('Failed to copy:', e);
    }
}

/**
 * Start auto-update timer
 */
function startAutoUpdate() {
    // Update every second
    state.updateInterval = setInterval(async () => {
        const cards = document.querySelectorAll('.secret-card');
        
        for (const card of cards) {
            const name = card.dataset.name;
            const secret = state.secrets.find(s => s.name === name);
            
            if (!secret) continue;
            
            // Update code
            const code = await generateTOTP(secret.secret);
            const codeEl = card.querySelector('.code');
            if (codeEl && codeEl.textContent !== code) {
                codeEl.textContent = code;
            }
            
            // Update timer
            const remaining = getTimeRemaining();
            const progress = getProgressPercentage();
            const timerEl = card.querySelector('.timer-text');
            const progressEl = card.querySelector('.progress-fill');
            
            if (timerEl) timerEl.textContent = `⏱ ${remaining}s`;
            if (progressEl) progressEl.style.width = `${progress}%`;
        }
    }, 1000);
}

/**
 * Show add secret modal
 */
function showAddModal() {
    document.getElementById('addModal').classList.add('active');
    document.getElementById('secretInput').value = '';
    document.getElementById('addError').classList.add('hidden');
    document.getElementById('secretInput').focus();
}

/**
 * Close add secret modal
 */
function closeAddModal() {
    document.getElementById('addModal').classList.remove('active');
}

/**
 * Add new secret
 */
async function addSecret() {
    const input = document.getElementById('secretInput').value.trim();
    const errorEl = document.getElementById('addError');
    
    errorEl.classList.add('hidden');
    
    if (!input) {
        showError(errorEl, 'Please enter a secret');
        return;
    }
    
    try {
        let newSecret;
        
        // Try parsing as otpauth:// URI
        if (input.toLowerCase().startsWith('otpauth://')) {
            newSecret = parseOTPAuthURI(input);
        } else {
            // Try parsing as manual input
            newSecret = parseManualInput(input);
        }
        
        // Validate secret
        if (!isValidBase32(newSecret.secret)) {
            showError(errorEl, 'Invalid base32 secret');
            return;
        }
        
        // Check for duplicate name
        if (state.secrets.some(s => s.name === newSecret.name)) {
            showError(errorEl, 'Secret with this name already exists');
            return;
        }
        
        // Test TOTP generation
        await generateTOTP(newSecret.secret);
        
        // Add to state
        state.secrets.push(newSecret);
        
        // Save to server
        await saveSecrets();
        
        // Re-render
        await renderSecrets();
        
        // Close modal
        closeAddModal();
        
    } catch (e) {
        showError(errorEl, e.message);
    }
}

/**
 * Delete secret
 */
async function deleteSecret(name) {
    if (!confirm(`Delete "${name}"?`)) {
        return;
    }
    
    // Remove from state
    state.secrets = state.secrets.filter(s => s.name !== name);
    
    // Save to server
    await saveSecrets();
    
    // Re-render
    await renderSecrets();
}

/**
 * Save secrets to server
 */
async function saveSecrets() {
    try {
        const encryptedBlob = await encrypt(state.secrets, state.encryptionKey);
        
        const response = await fetch('/api/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                auth_hash: state.authHash,
                encrypted_blob: encryptedBlob
            })
        });
        
        const data = await response.json();
        
        if (!data.success) {
            throw new Error(data.error || 'Failed to save');
        }
    } catch (e) {
        alert('Error saving: ' + e.message);
    }
}

/**
 * Show error message
 */
function showError(element, message) {
    element.textContent = message;
    element.classList.remove('hidden');
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
