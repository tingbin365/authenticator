import pytest
import json
import os
import hashlib
from app import app, VAULT_FILE, sha256_hash

@pytest.fixture
def client():
    """Create test client"""
    app.config['TESTING'] = True
    with app.test_client() as client:
        yield client
    # Cleanup after tests
    if os.path.exists(VAULT_FILE):
        os.remove(VAULT_FILE)

@pytest.fixture
def sample_vault_data():
    """Sample vault data for testing"""
    password = "test_password_123"
    salt = "abc123def456"
    auth_hash = sha256_hash(password + salt)
    auth_hash_hash = sha256_hash(auth_hash)
    encrypted_blob = "base64_encrypted_data_here"
    
    return {
        "password": password,
        "salt": salt,
        "auth_hash": auth_hash,
        "auth_hash_hash": auth_hash_hash,
        "encrypted_blob": encrypted_blob
    }

class TestHealthEndpoint:
    """Test health check endpoint"""
    
    def test_health_no_vault(self, client):
        """Health check when no vault exists"""
        response = client.get('/health')
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['status'] == 'ok'
        assert data['vault_exists'] == False
    
    def test_health_with_vault(self, client, sample_vault_data):
        """Health check when vault exists"""
        # Create vault
        os.makedirs("data", exist_ok=True)
        with open(VAULT_FILE, 'w') as f:
            json.dump({
                "auth_hash_hash": sample_vault_data['auth_hash_hash'],
                "salt": sample_vault_data['salt'],
                "encrypted_blob": sample_vault_data['encrypted_blob']
            }, f)
        
        response = client.get('/health')
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['status'] == 'ok'
        assert data['vault_exists'] == True

class TestSaltEndpoint:
    """Test GET /api/salt endpoint"""
    
    def test_salt_no_vault(self, client):
        """Get salt when no vault exists"""
        response = client.get('/api/salt')
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['salt'] is None
    
    def test_salt_with_vault(self, client, sample_vault_data):
        """Get salt when vault exists"""
        # Create vault
        os.makedirs("data", exist_ok=True)
        with open(VAULT_FILE, 'w') as f:
            json.dump({
                "auth_hash_hash": sample_vault_data['auth_hash_hash'],
                "salt": sample_vault_data['salt'],
                "encrypted_blob": sample_vault_data['encrypted_blob']
            }, f)
        
        response = client.get('/api/salt')
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['salt'] == sample_vault_data['salt']

class TestAuthEndpoint:
    """Test POST /api/auth endpoint"""
    
    def test_auth_create_new_vault(self, client, sample_vault_data):
        """Create new vault on first authentication"""
        response = client.post('/api/auth', 
            json={
                'auth_hash': sample_vault_data['auth_hash'],
                'salt': sample_vault_data['salt'],
                'encrypted_blob': sample_vault_data['encrypted_blob']
            },
            content_type='application/json'
        )
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] == True
        assert data['is_new'] == True
        assert data['encrypted_blob'] == sample_vault_data['encrypted_blob']
        
        # Verify vault file created
        assert os.path.exists(VAULT_FILE)
        with open(VAULT_FILE, 'r') as f:
            vault = json.load(f)
            assert vault['auth_hash_hash'] == sample_vault_data['auth_hash_hash']
            assert vault['salt'] == sample_vault_data['salt']
            assert vault['encrypted_blob'] == sample_vault_data['encrypted_blob']
    
    def test_auth_correct_password(self, client, sample_vault_data):
        """Authentication succeeds with correct password"""
        # Create vault first
        os.makedirs("data", exist_ok=True)
        with open(VAULT_FILE, 'w') as f:
            json.dump({
                "auth_hash_hash": sample_vault_data['auth_hash_hash'],
                "salt": sample_vault_data['salt'],
                "encrypted_blob": sample_vault_data['encrypted_blob']
            }, f)
        
        response = client.post('/api/auth', 
            json={
                'auth_hash': sample_vault_data['auth_hash']
            },
            content_type='application/json'
        )
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] == True
        assert data['is_new'] == False
        assert data['encrypted_blob'] == sample_vault_data['encrypted_blob']
    
    def test_auth_wrong_password(self, client, sample_vault_data):
        """Authentication fails with wrong password"""
        # Create vault first
        os.makedirs("data", exist_ok=True)
        with open(VAULT_FILE, 'w') as f:
            json.dump({
                "auth_hash_hash": sample_vault_data['auth_hash_hash'],
                "salt": sample_vault_data['salt'],
                "encrypted_blob": sample_vault_data['encrypted_blob']
            }, f)
        
        wrong_auth_hash = sha256_hash("wrong_password" + sample_vault_data['salt'])
        
        response = client.post('/api/auth', 
            json={
                'auth_hash': wrong_auth_hash
            },
            content_type='application/json'
        )
        
        assert response.status_code == 401
        data = json.loads(response.data)
        assert data['success'] == False

class TestSaveEndpoint:
    """Test POST /api/save endpoint"""
    
    def test_save_success(self, client, sample_vault_data):
        """Save encrypted blob successfully"""
        # Create vault first
        os.makedirs("data", exist_ok=True)
        with open(VAULT_FILE, 'w') as f:
            json.dump({
                "auth_hash_hash": sample_vault_data['auth_hash_hash'],
                "salt": sample_vault_data['salt'],
                "encrypted_blob": sample_vault_data['encrypted_blob']
            }, f)
        
        new_blob = "new_encrypted_data_here"
        
        response = client.post('/api/save', 
            json={
                'auth_hash': sample_vault_data['auth_hash'],
                'encrypted_blob': new_blob
            },
            content_type='application/json'
        )
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] == True
        
        # Verify blob updated
        with open(VAULT_FILE, 'r') as f:
            vault = json.load(f)
            assert vault['encrypted_blob'] == new_blob

if __name__ == '__main__':
    pytest.main([__file__, '-v'])
