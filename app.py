from flask import Flask, request, jsonify, render_template, send_from_directory
import hashlib
import json
import os
from datetime import datetime

app = Flask(__name__)
VAULT_FILE = "data/vault.json"

# Ensure data directory exists
os.makedirs("data", exist_ok=True)

def sha256_hash(text):
    """Generate SHA-256 hash"""
    return hashlib.sha256(text.encode()).hexdigest()

def load_vault():
    """Load vault from file"""
    if not os.path.exists(VAULT_FILE):
        return None
    try:
        with open(VAULT_FILE, 'r') as f:
            return json.load(f)
    except:
        return None

def save_vault(vault):
    """Save vault to file"""
    with open(VAULT_FILE, 'w') as f:
        json.dump(vault, f, indent=2)

@app.route('/')
def index():
    """Serve main page"""
    return render_template('index.html')

@app.route('/api/salt', methods=['GET'])
def get_salt():
    """Get salt (returns null if vault doesn't exist)"""
    vault = load_vault()
    if vault is None:
        return jsonify({"salt": None})
    return jsonify({"salt": vault.get("salt")})

@app.route('/api/auth', methods=['POST'])
def authenticate():
    """Authenticate and return encrypted blob (auto-creates if doesn't exist)"""
    data = request.json
    auth_hash = data.get('auth_hash')
    
    if not auth_hash:
        return jsonify({"success": False, "error": "Missing auth_hash"}), 400
    
    vault = load_vault()
    
    # Auto-create vault if doesn't exist
    if vault is None:
        salt = data.get('salt')
        encrypted_blob = data.get('encrypted_blob')
        
        if not salt or not encrypted_blob:
            return jsonify({
                "success": False, 
                "error": "Missing salt or encrypted_blob for vault creation"
            }), 400
        
        # Create new vault
        vault = {
            "auth_hash_hash": sha256_hash(auth_hash),
            "salt": salt,
            "encrypted_blob": encrypted_blob,
            "created_at": datetime.utcnow().isoformat(),
            "updated_at": datetime.utcnow().isoformat()
        }
        save_vault(vault)
        
        return jsonify({
            "success": True,
            "encrypted_blob": encrypted_blob,
            "is_new": True
        })
    
    # Verify existing vault
    if sha256_hash(auth_hash) != vault.get("auth_hash_hash"):
        return jsonify({"success": False, "error": "Wrong password"}), 401
    
    return jsonify({
        "success": True,
        "encrypted_blob": vault.get("encrypted_blob"),
        "is_new": False
    })

@app.route('/api/save', methods=['POST'])
def save_secrets():
    """Save updated encrypted blob"""
    data = request.json
    auth_hash = data.get('auth_hash')
    encrypted_blob = data.get('encrypted_blob')
    
    if not auth_hash or not encrypted_blob:
        return jsonify({"success": False, "error": "Missing data"}), 400
    
    vault = load_vault()
    
    if vault is None:
        return jsonify({"success": False, "error": "Vault not found"}), 404
    
    # Verify auth
    if sha256_hash(auth_hash) != vault.get("auth_hash_hash"):
        return jsonify({"success": False, "error": "Unauthorized"}), 401
    
    # Update vault
    vault["encrypted_blob"] = encrypted_blob
    vault["updated_at"] = datetime.utcnow().isoformat()
    save_vault(vault)
    
    return jsonify({"success": True})

@app.route('/health')
def health():
    """Health check endpoint"""
    return jsonify({"status": "ok", "vault_exists": os.path.exists(VAULT_FILE)})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8080, debug=True)
