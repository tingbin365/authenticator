# QUICKSTART GUIDE

## Installation (Windows)

### Option 1: Docker (Recommended)

1. **Install Docker Desktop**
   - Download from: https://www.docker.com/products/docker-desktop
   - Install and start Docker Desktop

2. **Open PowerShell/CMD in this directory**
   ```cmd
   cd D:\claude\authenticator
   ```

3. **Start the service**
   ```cmd
   docker-compose up -d
   ```

4. **Access the web interface**
   - Open browser: http://localhost:8080

### Option 2: Python (Development)

1. **Install Python 3.11+**
   - Download from: https://www.python.org/downloads/

2. **Open PowerShell/CMD in this directory**
   ```cmd
   cd D:\claude\authenticator
   ```

3. **Create virtual environment**
   ```cmd
   python -m venv venv
   venv\Scripts\activate
   ```

4. **Install dependencies**
   ```cmd
   pip install -r requirements.txt
   ```

5. **Run the server**
   ```cmd
   python app.py
   ```

6. **Access the web interface**
   - Open browser: http://localhost:8080

## First Time Usage

1. **Create vault**
   - Enter a strong master password (12+ characters)
   - Click "Unlock"
   - Vault is created automatically

2. **Add your first secret**
   - Click the [+] button
   - Option A: Paste complete otpauth:// URI
   - Option B: Enter manually:
     ```
     Name: GitHub
     Secret: JBSWY3DPEHPK3PXP
     ```
   - Click "Add"

3. **Use TOTP codes**
   - Codes update every 30 seconds
   - Click any code to copy to clipboard

## Common Commands

```cmd
# Start service
docker-compose up -d

# Stop service
docker-compose down

# View logs
docker-compose logs -f

# Backup vault
copy data\vault.json backup-%date:~10,4%%date:~4,2%%date:~7,2%.json

# Test installation
python -m pytest test_app.py -v
```

## Troubleshooting

**Port 8080 already in use:**
- Edit `docker-compose.yml`
- Change `"8080:8080"` to `"9999:8080"`
- Access at http://localhost:9999

**Can't access from other devices:**
- Find your IP: `ipconfig` (look for IPv4)
- Access at: http://YOUR_IP:8080
- Make sure Windows Firewall allows port 8080

**Forgot password:**
- No recovery possible (by design)
- Delete `data\vault.json`
- Start over (all data lost)

## File Locations

- **Vault data**: `D:\claude\authenticator\data\vault.json`
- **Backup**: Copy this file to safe location
- **Logs**: `docker-compose logs`

## Security Reminders

✅ Use strong master password (12+ characters)
✅ Backup vault file regularly
✅ Never commit vault.json to Git
✅ Use HTTPS in production (Cloudflare Tunnel recommended)
⚠️ NO password recovery - backup is critical!

## Next Steps

1. Test with one account first
2. Verify codes match Google Authenticator
3. Set up automatic backups
4. Migrate all your 2FA codes
5. Document master password securely

## Support

- Check README.md for full documentation
- Check SETUP.md for detailed setup guide
- Check QUICKREF.md for command reference
- Run tests: `pytest test_app.py -v`

---

**Remember**: Backup `data\vault.json` regularly! No password = No data recovery!
