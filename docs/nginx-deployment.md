# Panduan Deploy Nginx Reverse Proxy (Port 7809 LAN + Port 7810 Publik)

Konsep pemisahan jaringan (*Web Separation*):
- **Portal Utama (`127.0.0.1:7809`)**: hanya diakses dari jaringan lokal (LAN kantor), **tidak** diekspos ke internet publik.
- **Web Driver (`127.0.0.1:7810`)**: dibuka ke internet publik melalui **Firewall + Nginx Reverse Proxy** (HTTPS).
- Di dalam server, Web Driver (`7810`) meneruskan request ke Portal Utama melalui `http://127.0.0.1:7809/api/driver-bridge`.

## Contoh Konfigurasi Nginx (`/etc/nginx/sites-available/armstrong-driver`)

```nginx
server {
    listen 443 ssl http2;
    server_name driver.armstrong.co.id;

    # Sertifikat SSL (Let's Encrypt / Corporate CA)
    ssl_certificate     /etc/ssl/certs/driver.armstrong.co.id.crt;
    ssl_certificate_key /etc/ssl/private/driver.armstrong.co.id.key;

    # Batas ukuran upload foto POD
    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:7810;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Checklist Firewall Kantor
1. **Buka port 443 (HTTPS)** menuju Nginx (hanya untuk domain/server Web Driver port `7810`).
2. **Tutup port 7809** dari internet publik (hanya boleh diakses dari subnet LAN kantor).
3. Pastikan `DRIVER_BRIDGE_SECRET` pada `.env` Portal Utama dan `.env.local` Web Driver identik (minimal 32 karakter acak).
4. Set `DRIVER_APP_PUBLIC_URL="https://driver.armstrong.co.id"` di `.env` Portal Utama agar QR Code mengarah ke domain publik Web Driver.
