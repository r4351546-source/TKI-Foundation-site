#!/bin/bash
set -Eeuo pipefail

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run this script as root."
  exit 1
fi

ARCHIVE=/tmp/tki-site-deploy.tar.gz
APP=/opt/tki/site
PGROOT=/var/lib/postgresql18
if [[ ! -f "$ARCHIVE" ]]; then
  echo "Missing $ARCHIVE"
  exit 1
fi

if ! command -v psql >/dev/null 2>&1; then
  xbps-install -Sy postgresql18-client
fi

if ! id tki >/dev/null 2>&1; then
  useradd -r -m -d /opt/tki -s /bin/false tki
fi
install -d -o tki -g tki "$APP"
tar -xzf "$ARCHIVE" --no-same-owner -C "$APP"
chown -R tki:tki /opt/tki

if [[ ! -f "$APP/.env" ]]; then
  DB_PASSWORD="$(openssl rand -hex 32)"
  umask 077
  cat > "$APP/.env" <<EOF
DATABASE_URL="postgresql://tki:${DB_PASSWORD}@127.0.0.1:5432/tki?schema=public"
SITE_URL="https://tkifoundation.dynu.com"
GITHUB_TOKEN=""
EOF
  chown tki:tki "$APP/.env"
  chmod 600 "$APP/.env"
fi

set -a
. "$APP/.env"
set +a
DB_PASSWORD="${DATABASE_URL#postgresql://tki:}"
DB_PASSWORD="${DB_PASSWORD%%@*}"

# The package defaults to MD5 for TCP; use SCRAM for the app's loopback connection.
if [[ ! -f "$PGROOT/data/PG_VERSION" ]]; then
  sed -i 's/-A peer/-A scram-sha-256/; s/--auth-host=md5/--auth-host=scram-sha-256/' /etc/psql18/default/postgresql
fi
install -d -m 755 /etc/sv/postgresql18/log /var/log/postgresql18
cat > /etc/sv/postgresql18/log/run <<'EOF'
#!/bin/sh
exec svlogd -tt /var/log/postgresql18
EOF
chmod 755 /etc/sv/postgresql18/log/run
if [[ ! -L /var/service/postgresql18 ]]; then
  ln -s /etc/sv/postgresql18 /var/service/postgresql18
fi
for _ in $(seq 1 30); do
  [[ -p /run/runit/supervise.postgresql18/control ]] && break
  sleep 1
done
sv up postgresql18
for _ in $(seq 1 30); do
  if su -s /bin/sh postgres -c 'psql -d postgres -tAc "SELECT 1"' >/dev/null 2>&1; then break; fi
  sleep 1
done
su -s /bin/sh postgres -c 'psql -d postgres -tAc "SELECT 1"' >/dev/null

su -s /bin/sh postgres -c 'psql -v ON_ERROR_STOP=1 postgres' <<SQL
SELECT format('CREATE ROLE tki LOGIN PASSWORD %L', '${DB_PASSWORD}') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='tki') \gexec
ALTER ROLE tki LOGIN PASSWORD '${DB_PASSWORD}';
SELECT 'CREATE DATABASE tki OWNER tki' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='tki') \gexec
SQL

if [[ ! -e /etc/nginx/nginx.conf.tki-backup ]]; then
  cp -p /etc/nginx/nginx.conf /etc/nginx/nginx.conf.tki-backup
fi
python3 - <<'PY'
from pathlib import Path
p = Path('/etc/nginx/nginx.conf')
s = p.read_text()
include = '    include /etc/nginx/conf.d/*.conf;'
if include not in s:
    pos = s.rfind('\n}')
    if pos < 0:
        raise SystemExit('Could not find the closing http block in nginx.conf')
    s = s[:pos] + '\n' + include + s[pos:]
    p.write_text(s)
PY
install -d -m 755 /etc/nginx/conf.d /var/www/letsencrypt
cat > /etc/nginx/conf.d/tki.conf <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name tkifoundation.dynu.com;

    location /.well-known/acme-challenge/ {
        root /var/www/letsencrypt;
    }
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
EOF

if [[ ! -e /etc/sv/tki ]]; then
  install -d -m 755 /etc/sv/tki/log
  install -m 755 "$APP/deploy/tki/run" /etc/sv/tki/run
  install -m 755 "$APP/deploy/tki/log/run" /etc/sv/tki/log/run
fi
chmod 755 "$APP/deploy/backup-postgres.sh"

install -d -m 755 /var/log/tki
install -d -o postgres -g postgres -m 700 /var/backups/tki
if [[ ! -e /etc/sv/tki-backup ]]; then
  install -d -m 755 /etc/sv/tki-backup/log
  cat > /etc/sv/tki-backup/run <<'EOF'
#!/bin/sh
exec 2>&1
exec chpst -u postgres:postgres /bin/sh -c 'while :; do PGUSER=postgres PGDATABASE=tki BACKUP_DIR=/var/backups/tki /opt/tki/site/deploy/backup-postgres.sh; sleep 86400; done'
EOF
  cat > /etc/sv/tki-backup/log/run <<'EOF'
#!/bin/sh
mkdir -p /var/log/tki-backup
exec svlogd -tt /var/log/tki-backup
EOF
  chmod 755 /etc/sv/tki-backup/run /etc/sv/tki-backup/log/run
fi
nginx -t

su -s /bin/sh tki -c "cd '$APP' && npm ci && npm test && npm run typecheck && npm run lint && npm run db:migrate && npm run build"

if [[ ! -f /home/minecraft/tki-admin-credentials.txt ]]; then
  ADMIN_PASSWORD="$(openssl rand -hex 24)"
  printf 'Username: TKICreator\nPassword: %s\n' "$ADMIN_PASSWORD" > /home/minecraft/tki-admin-credentials.txt
  chown minecraft:minecraft /home/minecraft/tki-admin-credentials.txt
  chmod 600 /home/minecraft/tki-admin-credentials.txt
  printf 'TKICreator\n%s\n' "$ADMIN_PASSWORD" | su -s /bin/sh tki -c "cd '$APP' && npm run admin:create"
fi

if [[ ! -L /var/service/tki ]]; then ln -s /etc/sv/tki /var/service/tki; fi
if [[ ! -L /var/service/tki-backup ]]; then ln -s /etc/sv/tki-backup /var/service/tki-backup; fi
if [[ ! -L /var/service/nginx ]]; then ln -s /etc/sv/nginx /var/service/nginx; fi
for service in tki tki-backup nginx; do
  for _ in $(seq 1 30); do
    [[ -p "/run/runit/supervise.${service}/control" ]] && break
    sleep 1
  done
  [[ -p "/run/runit/supervise.${service}/control" ]] || { echo "runit supervisor did not start for ${service}" >&2; exit 1; }
done
sv up postgresql18 tki tki-backup nginx
sleep 3
curl --fail --silent --show-error -H 'Host: tkifoundation.dynu.com' http://127.0.0.1/ -o /tmp/tki-home-check.html
curl --fail --silent --show-error -H 'Host: tkifoundation.dynu.com' http://127.0.0.1/news -o /tmp/tki-news-check.html
grep -q 'Build\.' /tmp/tki-home-check.html
printf 'Local TKI HTTP smoke check passed. Admin credentials are in /home/minecraft/tki-admin-credentials.txt (mode 600).\n'
sv status postgresql18 tki tki-backup nginx
