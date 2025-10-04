// Cryptography utilities using WebCrypto API

/**
 * Generate random salt (16 bytes)
 */
function generateSalt() {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate random IV for encryption (12 bytes for AES-GCM)
 */
function generateIV() {
    const array = new Uint8Array(12);
    crypto.getRandomValues(array);
    return array;
}

/**
 * Hash password with salt using SHA-256 (for authentication)
 */
async function hashPasswordForAuth(password, salt) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + salt);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Derive encryption key using PBKDF2
 */
async function deriveEncryptionKey(password, salt) {
    const encoder = new TextEncoder();
    const passwordBuffer = encoder.encode(password);
    const saltBuffer = encoder.encode(salt);
    
    // Import password as key material
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        passwordBuffer,
        'PBKDF2',
        false,
        ['deriveBits', 'deriveKey']
    );
    
    // Derive AES-GCM key
    const key = await crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: saltBuffer,
            iterations: 100000,
            hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
    
    return key;
}

/**
 * Encrypt data using AES-GCM
 */
async function encrypt(data, key) {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(JSON.stringify(data));
    const iv = generateIV();
    
    const encryptedBuffer = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv },
        key,
        dataBuffer
    );
    
    // Combine IV and encrypted data
    const encryptedArray = new Uint8Array(encryptedBuffer);
    const combined = new Uint8Array(iv.length + encryptedArray.length);
    combined.set(iv);
    combined.set(encryptedArray, iv.length);
    
    // Convert to base64
    return btoa(String.fromCharCode.apply(null, combined));
}

/**
 * Decrypt data using AES-GCM
 */
async function decrypt(encryptedBlob, key) {
    // Convert from base64
    const combined = Uint8Array.from(atob(encryptedBlob), c => c.charCodeAt(0));
    
    // Extract IV and encrypted data
    const iv = combined.slice(0, 12);
    const encryptedData = combined.slice(12);
    
    try {
        const decryptedBuffer = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            encryptedData
        );
        
        const decoder = new TextDecoder();
        const decryptedText = decoder.decode(decryptedBuffer);
        return JSON.parse(decryptedText);
    } catch (e) {
        throw new Error('Decryption failed: wrong password or corrupted data');
    }
}

/**
 * Test encryption/decryption
 */
async function testCrypto() {
    const password = "test123";
    const salt = generateSalt();
    const key = await deriveEncryptionKey(password, salt);
    
    const data = [{ name: "GitHub", secret: "JBSWY3DPEHPK3PXP" }];
    const encrypted = await encrypt(data, key);
    const decrypted = await decrypt(encrypted, key);
    
    console.log("Original:", data);
    console.log("Encrypted:", encrypted);
    console.log("Decrypted:", decrypted);
    console.log("Match:", JSON.stringify(data) === JSON.stringify(decrypted));
}
