#!/bin/bash
# =============================================================================
# CIScope — One-Shot EC2 Deploy Script
# Target: Ubuntu 22.04 LTS (t2.micro or larger)
# Run as: sudo bash deploy.sh  OR  curl ... | bash
#
# What this does:
#   1. System update + essential packages
#   2. Node.js 18 LTS via NodeSource
#   3. PM2 (process manager — keeps Node alive after reboot)
#   4. Apache2 as reverse proxy (port 80 → Node :3001, static frontend)
#   5. Clone / pull repo, install deps, build frontend
#   6. Start backend with PM2, enable on reboot
#   7. Configure Apache vhost + enable proxy modules
#   8. Open firewall ports 80 and 443
# =============================================================================

set -e  # Exit on any error

# ── Config — edit these ───────────────────────────────────────────────────────
REPO_URL="https://github.com/anish-maheshwari/CiScope.git"   # ← update this
APP_DIR="/opt/ciscope"
DOMAIN=""          # Leave empty to use server's public IP, or set e.g. "ciscope.example.com"
NODE_PORT=3001
APP_USER="ubuntu"  # Default EC2 user for Ubuntu AMIs
# ─────────────────────────────────────────────────────────────────────────────

BOLD="\033[1m"
GREEN="\033[0;32m"
CYAN="\033[0;36m"
YELLOW="\033[1;33m"
RESET="\033[0m"

log()  { echo -e "${CYAN}[CIScope]${RESET} $1"; }
done() { echo -e "${GREEN}✅ $1${RESET}"; }
warn() { echo -e "${YELLOW}⚠️  $1${RESET}"; }

echo -e "\n${BOLD}🔬 CIScope EC2 Deploy Script${RESET}"
echo "=================================================="

# ─── 1. System update ────────────────────────────────────────────────────────
log "Updating system packages..."
apt-get update -qq
apt-get upgrade -y -qq
apt-get install -y -qq curl git build-essential ca-certificates gnupg ufw
done "System updated"

# ─── 2. Node.js 18 LTS ───────────────────────────────────────────────────────
if ! command -v node &>/dev/null || [[ "$(node -v)" != v18* ]]; then
  log "Installing Node.js 18 LTS..."
  mkdir -p /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
    | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_18.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list
  apt-get update -qq
  apt-get install -y -qq nodejs
  done "Node.js $(node -v) installed"
else
  done "Node.js $(node -v) already installed"
fi

# ─── 3. PM2 ──────────────────────────────────────────────────────────────────
if ! command -v pm2 &>/dev/null; then
  log "Installing PM2..."
  npm install -g pm2 --quiet
  done "PM2 installed"
else
  done "PM2 already installed"
fi

# ─── 4. Apache2 ──────────────────────────────────────────────────────────────
log "Installing Apache2..."
apt-get install -y -qq apache2
a2enmod proxy proxy_http proxy_balancer lbmethod_byrequests rewrite headers
done "Apache2 installed with proxy modules"

# ─── 5. Clone / update repo ──────────────────────────────────────────────────
if [ -d "$APP_DIR/.git" ]; then
  log "Repo exists — pulling latest changes..."
  cd "$APP_DIR"
  git pull origin main
else
  log "Cloning repo to $APP_DIR..."
  git clone "$REPO_URL" "$APP_DIR"
  cd "$APP_DIR"
fi
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"
done "Repository ready at $APP_DIR"

# ─── 6. Install dependencies ──────────────────────────────────────────────────
log "Installing root dependencies..."
npm install --omit=dev --quiet

log "Installing server dependencies..."
cd "$APP_DIR/server"
npm install --omit=dev --quiet

log "Installing client dependencies and building frontend..."
cd "$APP_DIR/client"
npm install --quiet
npm run build   # produces client/dist/
done "Dependencies installed and frontend built"

# ─── 7. Create uploads directory ─────────────────────────────────────────────
mkdir -p "$APP_DIR/server/uploads"
chown -R "$APP_USER":"$APP_USER" "$APP_DIR/server/uploads"

# ─── 8. Start backend with PM2 ───────────────────────────────────────────────
log "Starting backend with PM2..."
cd "$APP_DIR"

# Stop existing instance if running
pm2 delete ciscope 2>/dev/null || true

pm2 start "$APP_DIR/server/server.js" \
  --name "ciscope" \
  --cwd "$APP_DIR/server" \
  --env production \
  -- --port "$NODE_PORT"

pm2 save
pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" | tail -1 | bash 2>/dev/null || true
done "Backend running on port $NODE_PORT via PM2"

# ─── 9. Configure Apache vhost ───────────────────────────────────────────────
log "Configuring Apache virtual host..."

# Determine server name for Apache config
if [ -z "$DOMAIN" ]; then
  SERVER_NAME=$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo "_")
  warn "No DOMAIN set — using public IP: $SERVER_NAME"
else
  SERVER_NAME="$DOMAIN"
fi

cat > /etc/apache2/sites-available/ciscope.conf <<EOF
<VirtualHost *:80>
    ServerName ${SERVER_NAME}
    ServerAdmin webmaster@localhost

    # ── Serve built React frontend (static files) ──
    DocumentRoot ${APP_DIR}/client/dist
    <Directory ${APP_DIR}/client/dist>
        Options -Indexes +FollowSymLinks
        AllowOverride All
        Require all granted
        # React Router — send all non-asset requests to index.html
        RewriteEngine On
        RewriteBase /
        RewriteRule ^index\.html$ - [L]
        RewriteCond %{REQUEST_FILENAME} !-f
        RewriteCond %{REQUEST_FILENAME} !-d
        RewriteRule . /index.html [L]
    </Directory>

    # ── Proxy /api/* to Node.js backend ──
    ProxyPreserveHost On
    ProxyPass /api http://127.0.0.1:${NODE_PORT}/api
    ProxyPassReverse /api http://127.0.0.1:${NODE_PORT}/api

    # ── Health endpoint ──
    ProxyPass /health http://127.0.0.1:${NODE_PORT}/health
    ProxyPassReverse /health http://127.0.0.1:${NODE_PORT}/health

    # ── Security headers ──
    Header always set X-Frame-Options "SAMEORIGIN"
    Header always set X-Content-Type-Options "nosniff"

    # ── Large file uploads (CI logs can be a few MB) ──
    LimitRequestBody 20971520

    ErrorLog \${APACHE_LOG_DIR}/ciscope-error.log
    CustomLog \${APACHE_LOG_DIR}/ciscope-access.log combined
</VirtualHost>
EOF

# Disable default site, enable ours
a2dissite 000-default.conf 2>/dev/null || true
a2ensite ciscope.conf
apache2ctl configtest
systemctl restart apache2
done "Apache configured and restarted"

# ─── 10. Firewall ────────────────────────────────────────────────────────────
log "Configuring UFW firewall..."
ufw --force enable
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force reload
done "Firewall: SSH + HTTP(S) open"

# ─── Done ────────────────────────────────────────────────────────────────────
PUBLIC_IP=$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo "YOUR_EC2_IP")

echo ""
echo -e "${BOLD}${GREEN}🎉 CIScope deployed successfully!${RESET}"
echo "=================================================="
echo -e "  🌐 App URL:    ${BOLD}http://${SERVER_NAME}${RESET}"
echo -e "  📡 API:        http://${SERVER_NAME}/api/demo?type=slow"
echo -e "  🖥️  PM2 status: pm2 status"
echo -e "  📋 Logs:       pm2 logs ciscope"
echo -e "  🔄 Restart:    pm2 restart ciscope"
echo ""
echo -e "  To update the app:  cd $APP_DIR && git pull && ./deploy.sh"
echo "=================================================="

# ─── Post-deploy smoke test ──────────────────────────────────────────────────
log "Running smoke test..."
sleep 2
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1/api/demo?type=slow" || echo "000")
if [ "$HTTP_STATUS" = "200" ]; then
  done "Smoke test passed — API returning 200 ✅"
else
  warn "Smoke test returned HTTP $HTTP_STATUS — check 'pm2 logs ciscope' for errors"
fi
