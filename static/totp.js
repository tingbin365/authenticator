// TOTP (Time-based One-Time Password) implementation
// Compatible with Google Authenticator (RFC 6238)

/**
 * Base32 decode
 */
function base32Decode(base32) {
    const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const bits = base32.toUpperCase().replace(/=+$/, '').split('').map(char => {
        const val = base32Chars.indexOf(char);
        if (val === -1) throw new Error('Invalid base32 character');
        return val.toString(2).padStart(5, '0');
    }).join('');
    
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
        bytes.push(parseInt(bits.substr(i, 8), 2));
    }
    return new Uint8Array(bytes);
}

/**
 * HMAC-SHA1 implementation
 */
async function hmacSHA1(key, message) {
    const cryptoKey = await crypto.subtle.importKey(
        'raw',
        key,
        { name: 'HMAC', hash: 'SHA-1' },
        false,
        ['sign']
    );
    
    const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
    return new Uint8Array(signature);
}

/**
 * Generate TOTP code
 */
async function generateTOTP(secret, timestamp = Date.now()) {
    // Decode base32 secret
    const key = base32Decode(secret);
    
    // Calculate time counter (30-second intervals)
    const timeCounter = Math.floor(timestamp / 1000 / 30);
    
    // Convert counter to 8-byte buffer
    const buffer = new ArrayBuffer(8);
    const view = new DataView(buffer);
    view.setBigUint64(0, BigInt(timeCounter), false);
    const message = new Uint8Array(buffer);
    
    // Generate HMAC
    const hash = await hmacSHA1(key, message);
    
    // Dynamic truncation
    const offset = hash[hash.length - 1] & 0x0f;
    const binary = ((hash[offset] & 0x7f) << 24) |
                   ((hash[offset + 1] & 0xff) << 16) |
                   ((hash[offset + 2] & 0xff) << 8) |
                   (hash[offset + 3] & 0xff);
    
    // Generate 6-digit code
    const code = binary % 1000000;
    return code.toString().padStart(6, '0');
}

/**
 * Parse otpauth:// URI
 * Format: otpauth://totp/Label?secret=BASE32SECRET&issuer=Issuer
 */
function parseOTPAuthURI(uri) {
    const otpauthRegex = /^otpauth:\/\/totp\/([^?]+)\?(.+)$/;
    const match = uri.match(otpauthRegex);
    
    if (!match) {
        throw new Error('Invalid otpauth:// URI format');
    }
    
    const label = decodeURIComponent(match[1]);
    const params = new URLSearchParams(match[2]);
    const secret = params.get('secret');
    const issuer = params.get('issuer') || label.split(':')[0];
    
    if (!secret) {
        throw new Error('Missing secret in otpauth:// URI');
    }
    
    return {
        name: issuer || label,
        secret: secret.replace(/\s/g, '').toUpperCase(),
        label: label
    };
}

/**
 * Parse manual input (name and secret)
 */
function parseManualInput(input) {
    const lines = input.trim().split('\n');
    let name = '';
    let secret = '';
    
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.toLowerCase().startsWith('name:')) {
            name = trimmed.substring(5).trim();
        } else if (trimmed.toLowerCase().startsWith('secret:')) {
            secret = trimmed.substring(7).trim();
        }
    }
    
    if (!name || !secret) {
        throw new Error('Both name and secret are required');
    }
    
    return {
        name: name,
        secret: secret.replace(/\s/g, '').toUpperCase()
    };
}

/**
 * Get remaining seconds until next TOTP code
 */
function getTimeRemaining() {
    const now = Math.floor(Date.now() / 1000);
    const remaining = 30 - (now % 30);
    return remaining;
}

/**
 * Get progress percentage (0-100)
 */
function getProgressPercentage() {
    const remaining = getTimeRemaining();
    return (remaining / 30) * 100;
}

/**
 * Validate base32 secret
 */
function isValidBase32(secret) {
    const base32Regex = /^[A-Z2-7]+=*$/;
    return base32Regex.test(secret.replace(/\s/g, '').toUpperCase());
}

/**
 * Test TOTP generation
 */
async function testTOTP() {
    // Test secret from RFC 6238
    const secret = 'JBSWY3DPEHPK3PXP';
    const code = await generateTOTP(secret);
    console.log('TOTP Code:', code);
    console.log('Time Remaining:', getTimeRemaining(), 'seconds');
    console.log('Progress:', getProgressPercentage().toFixed(1), '%');
}
