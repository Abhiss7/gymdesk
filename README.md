# GymDesk — Gym management SaaS (Web + PWA + Android)

## 1. Supabase (ek baar)
1. supabase.com > New project (naam `gymdesk`, region Mumbai).
2. Authentication > Sign In / Providers > Email > **Confirm email OFF** > Save.
3. Authentication > Users > Add user: `admin@gymdesk.in` + strong password, **Auto confirm** tick. Yeh Super Admin hai.
4. SQL Editor me `supabase-setup.sql` paste karke **Run**.
5. Project Settings > API Keys se Project URL aur **anon / publishable** key lo.
   `secret` / `service_role` key kabhi app me mat daalo.

## 2. Computer par chalana (Windows)
1. Zip par right-click > Extract All.
2. `START-GYMDESK.bat` par double-click. Node.js na ho to khud install karega, phir browser me website khulegi.
3. Kaali window khuli rakho. Band karne par website band.
Code badalna ho to `EDIT-MODE.bat` (badlav turant dikhte hain). Baad me `npm run build` chalao, taaki START-GYMDESK me bhi naya version aaye.

## 3. Internet par daalna
`npm run build` > `dist` folder ko Vercel / Netlify par deploy karo (env variables wahi do).
HTTPS link par Android Chrome me "Install App" chalega.

## 4. Payments
Razorpay me ₹499 aur ₹999 ke Payment Links banao, Super Admin panel me paste karo.
Payment ke baad gym owner "I have paid" dabata hai, aap Razorpay check karke **Approve** karte ho.

## 5. Android APK
`npm run build && npx cap sync android`, phir `android` folder Android Studio me kholo >
Build > Build APK(s). (Play Store ke liye: Generate Signed Bundle.)
APK me "Print" button nahi hai (WebView print support nahi karta); receipt WhatsApp se jaati hai.

## Tests
`npx supabase start` (Docker chahiye), phir `npm run test:db`.

## Sell karne se pehle
- Landing page ke testimonials **sample** hain (`src/pages/Landing.tsx`): asli customers ke quotes lagao.
- Privacy Policy aur Terms page banao (members ke phone aur photo store hote hain).
- Member login sirf Gym Code + phone se hai: jise dono pata hain woh us member ka data dekh sakta hai. PIN / OTP agla step hona chahiye.
- Photos public bucket me hain: link jiske paas hai woh dekh sakta hai.
