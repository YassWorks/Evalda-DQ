# Deploying DO-Judge to a VPS

A complete, hand-holding guide. Assumes you've never done this before.

---

## Table of Contents

1. [The big picture](#1-the-big-picture)
2. [Buy a domain name](#2-buy-a-domain-name)
3. [Rent a VPS](#3-rent-a-vps)
4. [Secure the VPS](#4-secure-the-vps)
5. [Install Docker](#5-install-docker)
6. [Clone and configure the app](#6-clone-and-configure-the-app)
7. [Build and run](#7-build-and-run)
8. [Set up host nginx + TLS](#8-set-up-host-nginx--tls)
9. [DNS: point your domain at the VPS](#9-dns-point-your-domain-at-the-vps)
10. [Get your TLS certificate](#10-get-your-tls-certificate)
11. [Verify everything works](#11-verify-everything-works)
12. [Ongoing maintenance](#12-ongoing-maintenance)

---

## 1. The big picture

```
                        YOUR VPS
    ┌─────────────────────────────────────────────────────────┐
    │                                                         │
    │  internet                                               │
    │     │                                                   │
    │     ▼ :443 (HTTPS)                                      │
    │  ┌──────────────────────┐                               │
    │  │  host nginx          │  ◄── terminates TLS           │
    │  │  + Let's Encrypt     │      (the ONLY thing exposed  │
    │  └──────┬───────┬───────┘       to the internet)        │
    │         │       │                                       │
    │    :8000│  :3000│   plain HTTP over localhost            │
    │         │       │                                       │
    │         ▼       ▼                                       │
    │  ┌──────────┐ ┌────────────┐                            │
    │  │  docker  │ │  docker    │                            │
    │  │  nginx   │ │  frontend  │                            │
    │  │  :80     │ │  next.js   │                            │
    │  └────┬─────┘ └────────────┘                            │
    │       │                                                 │
    │       ▼                                                 │
    │  ┌──────────┐  ┌───────┐  ┌────────┐                   │
    │  │ uvicorn  │──│ redis │──│ worker │                    │
    │  └──────────┘  └───────┘  └────────┘                    │
    │                                                         │
    └─────────────────────────────────────────────────────────┘
```

Two separate nginx instances:
- **Host nginx** — faces the internet, handles TLS certificates, routes
  `api.yourdomain.com` → backend and `yourdomain.com` → frontend
- **Docker nginx** — the one already in your compose.yml, shields uvicorn
  from slow connections (Slowloris defence, buffering, etc.)

They have different jobs. Don't try to merge them.

---

## 2. Buy a domain name

**Yes, you need one.** Let's Encrypt (free TLS certs) requires a domain — it
won't issue certificates for bare IP addresses.

**Where to buy:**
- [Namecheap](https://namecheap.com) — cheap, straightforward
- [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) — at-cost pricing, great DNS
- [Porkbun](https://porkbun.com) — cheap, good UI

**What to buy:**
- A `.com` or `.dev` runs ~$10-12/year
- You need ONE domain. You'll use subdomains for free:
  - `yourdomain.com` → frontend
  - `api.yourdomain.com` → backend

**Don't configure DNS yet.** We'll do that after the VPS is ready.

---

## 3. Rent a VPS

### What you need

Your app runs Docker containers including a judge that executes untrusted code.
Here's the minimum:

| Resource | Minimum  | Recommended | Why                                        |
|----------|----------|-------------|--------------------------------------------|
| CPU      | 2 cores  | 4 cores     | Judge containers need CPU for ML inference |
| RAM      | 4 GB     | 8 GB        | Judge gets 1 GB, plus OS + Redis + app     |
| Disk     | 40 GB    | 80 GB SSD   | Docker images, submissions tmpfs, logs     |
| OS       | Ubuntu 24.04 LTS | Ubuntu 24.04 LTS | Widest Docker support          |

### Where to rent

| Provider       | Cheapest fit | Notes                          |
|----------------|-------------|--------------------------------|
| Hetzner        | ~€7/mo      | Best price-to-perf in EU       |
| DigitalOcean   | ~$24/mo     | Simple UI, good docs           |
| Vultr           | ~$24/mo     | Similar to DO                  |
| OVH            | ~€6/mo      | Cheap, less polished UI        |

### When creating the VPS:
1. Choose **Ubuntu 24.04 LTS** as the OS
2. Choose a region close to your users
3. **Add your SSH key** during creation (don't use password auth)

### If you don't have an SSH key yet:

```bash
# Run this on YOUR laptop (not the server)
ssh-keygen -t ed25519 -C "your@email.com"

# It creates two files:
#   ~/.ssh/id_ed25519       ← private key (NEVER share this)
#   ~/.ssh/id_ed25519.pub   ← public key (paste this into the VPS provider)

cat ~/.ssh/id_ed25519.pub
# Copy the output and paste it into the VPS creation form
```

Once the VPS is created, you'll get an IP address like `203.0.113.42`.

```bash
# Test that you can connect
ssh root@203.0.113.42
```

---

## 4. Secure the VPS

SSH into the server and run everything below **as root**.

### 4a. System updates

```bash
apt update && apt upgrade -y
```

### 4b. Create a non-root user

Running everything as root is dangerous — one mistake and you can
brick the machine. Create a normal user with sudo access:

```bash
# Create user (replace 'deploy' with whatever you like)
adduser deploy
usermod -aG sudo deploy

# Copy your SSH key to the new user so you can log in as them
mkdir -p /home/deploy/.ssh
cp ~/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh
chmod 600 /home/deploy/.ssh/authorized_keys
```

Test it before you continue (open a new terminal):
```bash
ssh deploy@203.0.113.42
sudo whoami   # should print: root
```

### 4c. Disable root login and password auth

```bash
sudo nano /etc/ssh/sshd_config
```

Find and change (or add) these lines:
```
PermitRootLogin no
PasswordAuthentication no
```

Then:
```bash
sudo systemctl restart sshd
```

> **Why?** Bots brute-force `root` + password combos 24/7. This shuts that
> door completely. Key-based auth is immune to brute force.

### 4d. Set up the firewall

```bash
# UFW = Uncomplicated Firewall. It's a friendly wrapper around iptables.
sudo ufw default deny incoming    # block everything by default
sudo ufw default allow outgoing   # allow the server to reach the internet
sudo ufw allow 22/tcp             # SSH (without this you'd lock yourself out)
sudo ufw allow 80/tcp             # HTTP  (needed for Let's Encrypt challenges)
sudo ufw allow 443/tcp            # HTTPS (your actual traffic)
sudo ufw enable
sudo ufw status
```

> **Why these three ports only?**
> - 22: so you can SSH in
> - 80: Let's Encrypt's ACME challenge verifies you own the domain by
>   making an HTTP request to port 80. Also used to redirect HTTP→HTTPS.
> - 443: all real traffic goes here
>
> Notice port 8000 and 3000 are NOT opened. Docker binds to them on
> localhost only (we'll configure that), so they're unreachable from
> the internet. The host nginx is the only entry point.

### 4e. Enable automatic security updates

```bash
sudo apt install unattended-upgrades -y
sudo dpkg-reconfigure -plow unattended-upgrades
# Select "Yes"
```

> **Why?** The #1 way VPSes get hacked is unpatched vulnerabilities.
> This auto-installs security patches daily.

---

## 5. Install Docker

From here on, everything is done as the `deploy` user.

```bash
# Docker's official install script (don't use the Ubuntu apt package — it's ancient)
curl -fsSL https://get.docker.com | sudo sh

# Let your user run docker without sudo
sudo usermod -aG docker deploy

# Log out and back in for the group change to take effect
exit
ssh deploy@203.0.113.42

# Verify
docker run hello-world
```

---

## 6. Clone and configure the app

```bash
# Clone your repo
cd ~
git clone https://github.com/YOUR_USERNAME/DO-Judge.git
cd DO-Judge/backend
```

### 6a. Create the .env file

```bash
cp .env.example .env
nano .env
```

Fill in the real values. The critical changes for production:

```env
# --- app ---
ENV="production"
FRONTEND_URL="https://yourdomain.com"    # ← your real domain

# --- supabase ---
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_KEY=your-real-key

# --- redis ---
REDIS_PASSWORD=generate-a-long-random-string-here

# --- docker ---
# Get your docker group ID:
# Run: getent group docker | cut -d: -f3
DOCKER_GID=999
```

Generate a strong Redis password:
```bash
openssl rand -base64 32
```

### 6b. Lock Docker ports to localhost

By default, Docker bypasses UFW and exposes ports to the internet. This
is a well-known footgun. You need to fix it.

Edit (or create) `/etc/docker/daemon.json`:

```bash
sudo nano /etc/docker/daemon.json
```

```json
{
  "iptables": true,
  "ip": "127.0.0.1"
}
```

```bash
sudo systemctl restart docker
```

> **What this does:** When Docker publishes a port (e.g., `8000:80` in
> compose.yml), it normally binds to `0.0.0.0:8000` — meaning the entire
> internet can reach it, bypassing your firewall. Setting `"ip": "127.0.0.1"`
> makes Docker bind to localhost only. Now only the host nginx can reach it.
>
> This is the single most common security mistake in Docker deployments.

### 6c. Create the frontend .env

```bash
cd ~/DO-Judge/frontend
nano .env
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
BACKEND_URL=http://localhost:8000
NEXT_PUBLIC_BACKEND_WS_URL=wss://api.yourdomain.com
```

Note: `BACKEND_URL` stays as `localhost:8000` because Next.js server-side
fetches go directly to the backend over localhost. Only the WebSocket URL
(used by the browser) needs the public domain.

---

## 7. Build and run

### 7a. Build the sandbox and judge images

```bash
cd ~/DO-Judge/backend

# These are the isolated containers that run untrusted contestant code
docker build -t dqjudge-verify -f sandbox/Dockerfile sandbox/
docker build -t dqjudge-judge  -f judge/Dockerfile   judge/
```

### 7b. Start the backend stack

```bash
cd ~/DO-Judge/backend
docker compose up -d --build

# Verify everything is up
docker compose ps

# Check logs
docker compose logs -f
# Ctrl+C to stop following
```

You should see: `nginx`, `dq-backend`, `redis`, `celery_worker` all "Up".

### 7c. Start the frontend

```bash
cd ~/DO-Judge/frontend
docker build -t dqjudge-frontend .
docker run -d \
  --name dqjudge-frontend \
  --restart unless-stopped \
  --env-file .env \
  -p 127.0.0.1:3000:3000 \
  dqjudge-frontend
```

> Note the `127.0.0.1:3000:3000` — this binds to localhost only, matching
> what we configured in the Docker daemon. Even without the daemon.json
> change, this explicit binding is a safety net.

### 7d. Quick smoke test

```bash
# Test backend (should return a response, likely 404 or 405 on /)
curl -s http://localhost:8000/ | head

# Test frontend (should return HTML)
curl -s http://localhost:3000/ | head
```

If both respond, the app layer is ready. Now we expose it to the internet.

---

## 8. Set up host nginx + TLS

This is the **host-level** nginx — separate from the Docker one. Its job:
- Terminate TLS (HTTPS)
- Route `yourdomain.com` → frontend (:3000)
- Route `api.yourdomain.com` → backend (:8000)
- Redirect HTTP → HTTPS

### 8a. Install nginx and certbot

```bash
sudo apt install nginx certbot python3-certbot-nginx -y
```

### 8b. Create the nginx config

```bash
sudo nano /etc/nginx/sites-available/dojudge
```

Paste this:

```nginx
# ── Frontend: yourdomain.com ────────────────────────────────────
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Certbot will modify this block automatically to add the redirect.
    # For now, serve on HTTP so certbot can verify the domain.

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# ── Backend API: api.yourdomain.com ─────────────────────────────
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket support for /verdict/stream/*
        proxy_http_version 1.1;
        proxy_set_header Upgrade    $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_read_timeout 300s;
    }
}
```

### 8c. Enable the site

```bash
# Create a symlink to enable the site
sudo ln -s /etc/nginx/sites-available/dojudge /etc/nginx/sites-enabled/

# Remove the default site (it would conflict)
sudo rm /etc/nginx/sites-enabled/default

# The connection_upgrade map needs to exist in the main nginx config.
# Add it to the http block:
sudo nano /etc/nginx/nginx.conf
```

Inside the `http { ... }` block (near the top, before the `include` lines), add:

```nginx
    map $http_upgrade $connection_upgrade {
        default upgrade;
        ''      '';
    }
```

Then test and reload:

```bash
sudo nginx -t                # check for syntax errors
sudo systemctl reload nginx
```

---

## 9. DNS: point your domain at the VPS

Go to your domain registrar's DNS settings and add **two A records**:

| Type | Name  | Value          | TTL  |
|------|-------|----------------|------|
| A    | `@`   | `203.0.113.42` | 300  |
| A    | `api` | `203.0.113.42` | 300  |

(Replace `203.0.113.42` with your actual VPS IP.)

> **What's happening here:**
> - `@` means the bare domain (`yourdomain.com`)
> - `api` means the subdomain (`api.yourdomain.com`)
> - Both point to the same server; nginx routes based on the hostname
> - TTL 300 = 5 minutes, so changes propagate fast while you're setting up.
>   Increase to 3600 once everything is stable.

Wait for DNS to propagate (usually 1–5 minutes):

```bash
# Run from your laptop
dig +short yourdomain.com
dig +short api.yourdomain.com
# Both should return your VPS IP
```

---

## 10. Get your TLS certificate

Now that DNS points to your server and nginx is running on port 80,
Let's Encrypt can verify you own the domain:

```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com -d api.yourdomain.com
```

Certbot will:
1. Contact Let's Encrypt's servers
2. Let's Encrypt makes an HTTP request to `http://yourdomain.com/.well-known/acme-challenge/xxxx`
3. Your nginx serves the challenge file (certbot handles this)
4. Let's Encrypt confirms you control the domain
5. Issues a certificate valid for 90 days
6. Certbot **automatically edits your nginx config** to add the `listen 443 ssl` blocks and HTTP→HTTPS redirects
7. Sets up a cron job to auto-renew before expiry

After it finishes, verify the auto-renewal works:

```bash
sudo certbot renew --dry-run
```

> **Why Let's Encrypt?**
> - Free
> - Certificates auto-renew (no manual work every 90 days)
> - Trusted by all browsers
> - Industry standard

### 10a. Harden the TLS config

Certbot's defaults are decent, but let's tighten them. Open the config
that certbot modified:

```bash
sudo nano /etc/nginx/sites-available/dojudge
```

Inside one of the `server` blocks that now has `listen 443 ssl`, add
these lines (if certbot didn't already add them):

```nginx
    # Only allow modern TLS versions
    # TLS 1.0 and 1.1 are broken (POODLE, BEAST attacks). Disabled everywhere since 2020.
    ssl_protocols TLSv1.2 TLSv1.3;

    # Let the server pick the cipher, not the client
    # (prevents downgrade attacks where a client requests a weak cipher)
    ssl_prefer_server_ciphers on;

    # Strong ciphers only. These all provide Forward Secrecy (ECDHE),
    # meaning even if your private key leaks later, past traffic can't be decrypted.
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384';

    # HSTS: Tell browsers "never use HTTP for this domain, for the next 2 years"
    # Once a browser sees this header, it will refuse to connect over HTTP even
    # if the user types http://. Prevents SSL-stripping attacks.
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;

    # OCSP Stapling: instead of the client asking Let's Encrypt "is this cert
    # still valid?", nginx fetches the answer itself and staples it to the
    # TLS handshake. Faster connections + better privacy.
    ssl_stapling on;
    ssl_stapling_verify on;
    resolver 1.1.1.1 8.8.8.8 valid=300s;
```

Then:
```bash
sudo nginx -t && sudo systemctl reload nginx
```

---

## 11. Verify everything works

### From your laptop:

```bash
# HTTPS should work
curl -I https://yourdomain.com
curl -I https://api.yourdomain.com

# HTTP should redirect to HTTPS
curl -I http://yourdomain.com
# Should show: 301 Moved Permanently → https://yourdomain.com

# Check TLS grade (wait a few minutes for propagation)
# Visit: https://www.ssllabs.com/ssltest/analyze.html?d=yourdomain.com
# You should get an A or A+
```

### Test the WebSocket:

Open your browser, go to `https://yourdomain.com`, try submitting
something, and check that the verdict stream connects to
`wss://api.yourdomain.com/verdict/stream/...`.

### If something breaks:

```bash
# Check host nginx logs
sudo tail -f /var/log/nginx/error.log

# Check docker backend logs
cd ~/DO-Judge/backend && docker compose logs -f

# Check the frontend logs
docker logs -f dqjudge-frontend

# Check if ports are listening
sudo ss -tlnp | grep -E '80|443|3000|8000'
```

---

## 12. Ongoing maintenance

### Deploying updates

```bash
cd ~/DO-Judge
git pull

# Backend
cd backend
docker compose up -d --build

# Frontend
cd ../frontend
docker build -t dqjudge-frontend .
docker stop dqjudge-frontend && docker rm dqjudge-frontend
docker run -d \
  --name dqjudge-frontend \
  --restart unless-stopped \
  --env-file .env \
  -p 127.0.0.1:3000:3000 \
  dqjudge-frontend
```

### Monitoring

```bash
# Disk usage (Docker images accumulate)
df -h
docker system df

# Clean up old Docker images/containers
docker system prune -af --volumes  # ⚠️ removes ALL unused images

# Check memory
free -h

# Check running containers
docker ps
```

### TLS certificate renewal

Certbot installs a systemd timer that auto-renews. Verify it's active:

```bash
sudo systemctl status certbot.timer
```

### Backups

Your data lives in Supabase (managed), but back up your configs:

```bash
# On the VPS, create a backup of critical configs
sudo tar czf ~/backup-configs.tar.gz \
  /etc/nginx/sites-available/ \
  /etc/letsencrypt/ \
  ~/DO-Judge/backend/.env \
  ~/DO-Judge/frontend/.env

# Download to your laptop
scp deploy@203.0.113.42:~/backup-configs.tar.gz .
```

---

## Quick reference: what lives where

| File | Purpose |
|------|--------|
| `/etc/nginx/sites-available/dojudge` | Host nginx: TLS, routing |
| `/etc/nginx/nginx.conf` | Host nginx: global settings, WS map |
| `~/DO-Judge/backend/nginx/nginx.conf` | Docker nginx: Slowloris defence, buffering |
| `~/DO-Judge/backend/.env` | Backend secrets |
| `~/DO-Judge/frontend/.env` | Frontend config |
| `/etc/docker/daemon.json` | Docker: bind to localhost only |
| `/etc/letsencrypt/` | TLS certificates (auto-managed) |

## Ports cheatsheet

| Port | Exposed to internet? | What |
|------|---------------------|------|
| 22   | ✅ Yes (SSH) | Remote access |
| 80   | ✅ Yes | HTTP → HTTPS redirect + ACME challenges |
| 443  | ✅ Yes | All real traffic |
| 3000 | ❌ localhost only | Frontend (Next.js) |
| 8000 | ❌ localhost only | Backend (Docker nginx → uvicorn) |
| 6379 | ❌ Docker network only | Redis |
