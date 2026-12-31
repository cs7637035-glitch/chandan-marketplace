# Chandan Marketplace

React/Vite frontend aur Express/MongoDB backend wala marketplace. Customer, seller aur admin ke liye alag account views hain.

## Roz website chalana

MongoDB available hona chahiye. Backend aur frontend ke liye do alag PowerShell windows kholen.

### PowerShell 1 — Backend

```powershell
cd "$env:USERPROFILE\OneDrive\Desktop\Chandan-Marketplace\backend"
npm start
```

MongoDB Connected Successfully aur Server running on port 5000 aane par window khuli rakhen.

### PowerShell 2 — Frontend

```powershell
cd "$env:USERPROFILE\OneDrive\Desktop\Chandan-Marketplace\frontend"
npm run dev
```

Browser mein http://localhost:5173 kholen. Dono windows khuli rakhen. Backend ka health check http://localhost:5000/api/health hai.

## Website mein kya kar sakte hain

- Customer — sign up/sign in, products search aur filter, wishlist, cart, saved addresses, COD order, order tracking/cancellation, profile aur password update.
- Reviews — delivered product par review likhen, edit ya delete karen.
- Seller — seller sign-up, product aur images manage karen, apne orders ka status update karen.
- Admin — dashboard mein products, users aur orders manage karen.
- Account aur Dashboards menus se apni screen kholen.

## Pehli baar setup

Node.js ka Vite-compatible version aur MongoDB chahiye. Agar dependencies pehle se installed hain to dobara install karne ki zarurat nahi. Zarurat ho to dono folders mein npm ci chalayein.

backend/.env.example aur frontend/.env.example settings ke examples hain. Apni existing .env files ko preserve karen. Fresh setup mein example ki copy .env naam se banayein aur backend mein JWT_SECRET ko apni random secret value se set karen. Secret banane ke liye node -p "require('crypto').randomBytes(48).toString('hex')" chala sakte hain. Secret share na karen.

Admin account banana ho to backend folder mein .\createAdmin.ps1 chalayein. Valid email aur kam se kam 8 characters ka password enter karen. Existing email ka account overwrite nahi hota.

## MongoDB aur orders

Order transactions ke liye MongoDB replica set chahiye. Existing replica set use kar rahe hain to backend/.env mein MONGO_URI uske hisaab se set karen. Standalone MongoDB par products load ho sakte hain lekin checkout transaction fail ho sakta hai.

Local development ke liye alag replica set banana ho aur mongod/mongosh installed hon, to ek nayi PowerShell window mein ye chalayein

```powershell
New-Item -ItemType Directory -Path "$env:USERPROFILE\chandan-mongo-dev" -Force
mongod --dbpath "$env:USERPROFILE\chandan-mongo-dev" --replSet rs0 --bind_ip 127.0.0.1 --port 27018
```

Doosri window mein mongosh --port 27018 kholen aur mongosh mein rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27018"}]}) chalayein. Phir backend/.env mein ye URI set karen

```text
MONGO_URI=mongodb://127.0.0.1:27018/chandan_marketplace?replicaSet=rs0&directConnection=true
```

Port 27018 wala database alag aur shuru mein khaali hoga. Purane 27017 database ka data automatically transfer nahi hoga. Existing data chahiye to uska backup aur migration pehle plan karen.

## Checks

Backend folder mein npm test chalayein. Frontend folder mein npm run build aur npm run lint chalayein. Integration test ke liye local replica set ka MONGO_TEST_URI set karke backend mein npm run test:integration chalayein. Test apna temporary database banata aur cleanup karta hai.

Checkout filhaal COD hai. Online payment, email delivery aur shipping provider integration configured nahi hain. Public deployment se pehle HTTPS, production secrets, CORS, backups aur security review configure karen.
