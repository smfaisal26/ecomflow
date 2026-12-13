# EcomFlow: cPanel দিয়ে ecom.10xgrowth.business-এ লাইভ করা

আপনার হোস্টিংয়ে **"Setup Node.js App"** অপশন থাকতে হবে (cPanel → Software সেকশনে)। না থাকলে হোস্টিং সাপোর্টকে বলুন Node.js চালু করে দিতে।

## ১. সাবডোমেইন বানান
cPanel → **Domains** → Create A New Domain → `ecom.10xgrowth.business`।
Document root হিসেবে যা আসে রাখুন (যেমন `ecom.10xgrowth.business`)। আমরা অ্যাপ রাখব আলাদা ফোল্ডারে।

## ২. ফাইল আপলোড
1. cPanel → **File Manager** → home ফোল্ডারে (`/home/USERNAME/`) যান।
2. `ecomflow-cpanel.zip` আপলোড করুন → Extract করুন। একটা `ecomflow` ফোল্ডার হবে।
3. File Manager-এর Settings থেকে **Show Hidden Files** চালু করুন। `.env` আর `.next` দেখা যাবে, এগুলো লাগবেই।
4. `.env` এডিট করে `PAYMENT_BKASH_NUMBER`-এ আপনার bKash নম্বর দিন। সুপার অ্যাডমিন অন্য ইমেইল হলে `SUPER_ADMIN_EMAIL` বদলান।

## ৩. Node.js App তৈরি
cPanel → **Setup Node.js App** → **Create Application**:

| ঘর | মান |
|----|-----|
| Node.js version | 20 বা 22 (18.18-এর নিচে না) |
| Application mode | Production |
| Application root | `ecomflow` |
| Application URL | `ecom.10xgrowth.business` |
| Application startup file | `server.js` |

**Create** চাপুন। তারপর একই পেজে **Run NPM Install** চাপুন (২ থেকে ৫ মিনিট লাগতে পারে)। শেষ হলে **Restart** চাপুন।

## ৪. SSL (https)
cPanel → **SSL/TLS Status** → `ecom.10xgrowth.business` সিলেক্ট করে **Run AutoSSL**।

## ৫. প্রথম লগইন
https://ecom.10xgrowth.business/signup-এ `SUPER_ADMIN_EMAIL`-এর ইমেইল দিয়ে সাইনআপ করুন। বাঁ দিকের মেনুতে "অ্যাডমিন" দেখা যাবে।

## ৬. কুরিয়ার স্ট্যাটাস অটো-আপডেট
cPanel → **Cron Jobs** → প্রতি ৩০ মিনিট (`*/30 * * * *`), কমান্ড:
```
curl -s "https://ecom.10xgrowth.business/api/cron/sync?secret=CRON_SECRET_এর_মান" > /dev/null
```
`CRON_SECRET_এর_মান` বদলে `.env` ফাইলের `CRON_SECRET` বসান।

## সমস্যা হলে
- **503 / App খুলছে না:** Setup Node.js App-এ Restart দিন। `ecomflow/stderr.log` ফাইলে এরর দেখুন।
- **"Prisma engine" এরর:** আবার "Run NPM Install" চাপুন, তারপর Restart।
- **ব্যাকআপ:** সব ডেটা থাকে `ecomflow/prisma/prod.db`-তে। নিয়মিত ডাউনলোড করে রাখুন।

## কোড আপডেট দিতে
নতুন `.next` ফোল্ডার ও বদলানো ফাইল আপলোড করুন। **`prisma/prod.db` আর `.env` ওভাররাইট করবেন না।** তারপর Restart দিন।
