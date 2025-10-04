# Google Authenticator Web Service

A minimalist, self-hosted Google Authenticator compatible web service.

## Quick Start

```bash
docker-compose up -d
# Open http://localhost:8080
```

## Features

- ✅ Google Authenticator Compatible (RFC 6238)
- ✅ Zero-Knowledge Architecture - Server cannot decrypt secrets
- ✅ Master Password Protected - No recovery by design
- ✅ Auto-Initialize - No setup wizard needed
- ✅ Docker Ready
- ✅ Minimal Code - ~700 lines total

## Security

- **Client-side encryption**: AES-256-GCM
- **Two-layer hashing**: Auth (SHA-256) + Encryption (PBKDF2)
- **Zero-knowledge**: Master password never sent to server
- **TOTP generation**: Client-side only

## Installation

### Docker (Recommended)

```bash
git clone <your-repo>
cd google-auth-web
docker-compose up -d
```

### Local Development

```bash
pip install -r requirements.txt
python app.py
```

## Usage

1. Open http://localhost:8080
2. Enter master password (creates vault automatically)
3. Click [+] to add secrets
4. Paste `otpauth://` URI or enter manually

## Testing

```bash
pytest test_app.py -v
```

## Backup

```bash
cp data/vault.json backup-$(date +%Y%m%d).json
```

## Documentation

- **README.md** - This file
- **SETUP.md** - Detailed setup guide
- **QUICKREF.md** - Quick reference

## Warning

⚠️ **NO PASSWORD RECOVERY!** If you forget your password, data is permanently lost. Backup `data/vault.json` regularly!

## License

MIT License
