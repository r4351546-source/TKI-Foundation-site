# Розгортання TKI на Void Linux

Цей план залишає наявну ОС без змін. Команди виконуються власником сервера; перед відкриттям доступу перевірте DNS, NAT і firewall. Публічна доступність залежить від адреси та налаштувань мережі провайдера/роутера.

## 1. Підготовка пакетів та облікового запису

Оновіть індекси пакетів, встановіть Node.js/npm, PostgreSQL, Nginx, Certbot і базові інструменти (назви пакетів перевірте для поточного репозиторію Void):

```sh
sudo xbps-install -S
sudo xbps-install -y nodejs npm postgresql nginx certbot python3-certbot-nginx git
sudo useradd -r -m -d /opt/tki -s /bin/sh tki
```

Увімкніть PostgreSQL через runit та ініціалізуйте кластер згідно з Void handbook для встановленої версії. Створіть роль і базу з паролем, який зберігається лише у захищеному environment-файлі:

```sh
sudo sv up postgresql
sudo -u postgres createuser -P tki
sudo -u postgres createdb -O tki tki
```

## 2. Збірка та база

Розмістіть код у `/opt/tki/site`, встановіть підтримувану Node LTS версію, виконайте `npm ci`, створіть `.env` із `.env.example` і задайте `DATABASE_URL`. Права на `.env` має мати лише обліковий запис сервісу.

```sh
cd /opt/tki/site
sudo -u tki npm ci
sudo -u tki npx prisma migrate deploy
sudo -u tki npm run build
sudo -u tki npm run admin:create
```

CLI попросить ім'я адміністратора та пароль (мінімум 14 символів), пароль зберігається як bcrypt hash. Не додавайте `.env` до Git.

## 3. Сервіс runit

Скопіюйте `deploy/tki` до `/etc/sv/tki` і створіть посилання `/var/service/tki`. Перевірте виконуваність `run`-скриптів та ownership логів. Додайте потрібне середовище сервісу через безпечний wrapper/файл з обмеженими правами, що експортує `DATABASE_URL`, `SITE_URL` і необов'язковий `GITHUB_TOKEN`.

```sh
sudo chmod +x '/etc/sv/tki/run' '/etc/sv/tki/log/run'
sudo ln -s /etc/sv/tki /var/service/tki
sudo sv status tki
```

## 4. DNS, інтернет та HTTPS

У Dynu створіть DDNS hostname `tkifoundation.dynu.com` і налаштуйте клієнт оновлення IP. Додавайте AAAA лише якщо сервер має глобальну IPv6 з коректним firewall. Публічну адресу перевіряйте через панель провайдера або зовнішню перевірку IP; не припускайте, що вона статична.

На роутері `192.168.0.1` за потреби власноруч налаштуйте DHCP reservation для ASUS K73E `192.168.0.100` і переадресацію TCP 80/443 на нього. Перевірте firewall сервера. Налаштування роутера не змінюються цими файлами.

Якщо зовнішня IPv4 адреса відрізняється від WAN адреси роутера або inbound port-forward не працює, можливий CGNAT. Зверніться до БіТ щодо публічної IP або використайте Cloudflare Tunnel із власним обліковим записом і його окремою конфігурацією. Сам домен без маршруту до сервера не гарантує доступність з інтернету.

Спочатку налаштуйте тимчасовий HTTP-only server block для `tkifoundation.dynu.com`, який віддає `/.well-known/acme-challenge/` з `/var/www/letsencrypt`. Створіть цей каталог і отримайте сертифікат, перш ніж увімкнути фінальний конфіг з TLS, інакше Nginx не знайде файли сертифіката:

```sh
sudo mkdir -p /var/www/letsencrypt
sudo nginx -t && sudo sv restart nginx
sudo certbot certonly --webroot -w /var/www/letsencrypt -d tkifoundation.dynu.com
# Install deploy/nginx-tkifoundation.dynu.com.conf after the certificate exists.
sudo nginx -t && sudo sv restart nginx
```

Перевірте доступність із мережі поза домашнім Wi-Fi: DNS lookup для A/AAAA, `curl -I https://tkifoundation.dynu.com`, перевірку портів 80/443, renew через `certbot renew --dry-run`. Увімкніть і перевірте автоматичне поновлення сертифіката.

## 5. Резервні копії

Налаштуйте `PGUSER`, `PGDATABASE` і необов'язковий `BACKUP_DIR`, запустіть `deploy/backup-postgres.sh` щодня з cron або окремого runit таймера. Зберігайте копію також поза сервером і періодично перевіряйте відновлення через `pg_restore` у тестову базу.

## Оновлення

Після резервної копії оновіть код, `npm ci`, застосуйте `npx prisma migrate deploy`, зберіть `npm run build`, потім `sv restart tki`. Перевірте логи через `svlogtail tki` та доступність сайту.
