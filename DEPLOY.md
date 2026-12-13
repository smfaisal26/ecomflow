# EcomFlow: ecom.10xgrowth.business-এ লাইভ করার গাইড

## যা লাগবে
- একটা VPS (Ubuntu 22/24, কমপক্ষে 1GB RAM)। যেমন DigitalOcean, Vultr, Contabo বা কোনো BD হোস্টিং। মাসে ৫০০ থেকে ৮০০ টাকা খরচ।
- 10xgrowth.business ডোমেইনের DNS প্যানেলের অ্যাক্সেস।

## ১. DNS সেট করুন
ডোমেইন প্যানেলে একটা **A record** যোগ করুন:

| Type | Name | Value |
|------|------|-------|
| A | ecom | আপনার VPS-এর IP |

## ২. সার্ভারে সফটওয়্যার ইনস্টল (SSH দিয়ে)
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs nginx certbot python3-certbot-nginx
sudo npm i -g pm2
```

## ৩. কোড আপলোড ও চালু
এই `app` ফোল্ডারটা (node_modules, .next, *.db ছাড়া) সার্ভারের `/var/www/ecomflow`-এ আপলোড করুন (WinSCP/FileZilla বা git দিয়ে)।
```bash
cd /var/www/ecomflow
cp .env.example .env
nano .env        # AUTH_SECRET, CRON_SECRET, PAYMENT_BKASH_NUMBER বসান
npm install
npx prisma db push
npm run build
pm2 start npm --name ecomflow -- start
pm2 save && pm2 startup
```

## ৪. Nginx + ফ্রি SSL
`/etc/nginx/sites-available/ecomflow` ফাইলে:
```nginx
server {
  server_name ecom.10xgrowth.business;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/ecomflow /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ecom.10xgrowth.business
```

## ৫. কুরিয়ার স্ট্যাটাস অটো-আপডেট (cron)
```bash
crontab -e
# প্রতি ৩০ মিনিটে:
*/30 * * * * curl -s "http://127.0.0.1:3000/api/cron/sync?secret=YOUR_CRON_SECRET" > /dev/null
```

## ৬. প্রথম লগইন
https://ecom.10xgrowth.business/signup-এ যান। `.env`-এর `SUPER_ADMIN_EMAIL` ইমেইল দিয়ে সাইনআপ করলে আপনি সুপার অ্যাডমিন হবেন। তখন `/admin` থেকে সেলারদের পেমেন্ট approve করতে পারবেন।

## ব্যাকআপ
সব ডেটা থাকে `prisma/prod.db` ফাইলে। প্রতিদিন এটা কপি করে রাখুন।
সেলার অনেক বাড়লে PostgreSQL-এ যান: `schema.prisma`-তে `provider = "postgresql"` দিন আর `DATABASE_URL` বদলান।

## আপডেট দিতে
```bash
cd /var/www/ecomflow && npm install && npx prisma db push && npm run build && pm2 restart ecomflow
```
