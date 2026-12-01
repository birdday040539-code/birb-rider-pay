# BIRD RIDER PAY 0.2 — คู่มือติดตั้ง เชื่อมต่อธนาคาร และ Deploy ใช้งานจริง

เว็บแอปพลิเคชันรับชำระเงิน PromptPay QR และแจ้งเตือนเงินเข้าแบบเรียลไทม์ ออกแบบสำหรับการใช้งานบนโทรศัพท์ Android (รองรับ PWA ติดตั้งบนหน้าจอหลัก)

---

## 1. สิ่งที่ต้องเตรียมก่อนเปิดใช้งานจริง (Checklist)

1. **บัญชี PromptPay** (เบอร์โทรศัพท์ 10 หลัก, เลขบัตรประชาชน 13 หลัก หรือ e-Wallet ID 15 หลัก) สำหรับตั้งค่าในหน้า **"ตั้งค่า"** เพื่อสร้าง QR Code มาตรฐาน EMVCo
2. **ช่องทางยืนยันเงินเข้าจากธนาคารกสิกรไทย (KBank) หรือผู้ให้บริการที่ได้รับอนุญาต**
   - สมัครใช้บริการ **KBank Open API (QR Payment / Payment Notification API)** สำหรับร้านค้า/นิติบุคคล หรือผู้ให้บริการ Gateway ที่ได้รับอนุญาตจากธนาคารแห่งประเทศไทย
   - ข้อมูลที่ได้จากธนาคารจะประกอบด้วย:
     - `KBANK_MERCHANT_ID` (รหัสร้านค้า)
     - `KBANK_CONSUMER_ID` (Client / Consumer ID)
     - `KBANK_CONSUMER_SECRET` (ห้ามนำไปใส่ในโค้ดฝั่งหน้าเว็บเด็ดขาด)
     - `KBANK_WEBHOOK_SECRET` (คีย์ลับสำหรับตรวจสอบลายเซ็น HMAC-SHA256 ของ Webhook)
3. **เซิร์ฟเวอร์ HTTPS (จำเป็นสำหรับ PWA และ Webhook ธนาคาร)**
   - เช่น Google Cloud Run, Railway, Render, Fly.io หรือ VPS + Nginx + Let's Encrypt

---

## 2. ขั้นตอนการรันและ Build โปรเจกต์

1. แตกไฟล์ `bird-rider-pay-0.2-deploy.zip`
2. ติดตั้งแพ็กเกจ:
   ```bash
   npm install
   ```
3. สร้างไฟล์ `.env` จาก `.env.example` แล้วกรอกค่าบนเซิร์ฟเวอร์:
   ```env
   PAYMENT_ENVIRONMENT=production
   PAYMENT_GATEWAY_PROVIDER=kbank
   KBANK_MERCHANT_ID=รหัสร้านค้าจริง
   KBANK_CONSUMER_ID=ConsumerIDจริง
   KBANK_CONSUMER_SECRET=ConsumerSecretจริง
   KBANK_WEBHOOK_SECRET=WebhookSecretจริง
   ```
4. ทดสอบรันโหมดพัฒนา:
   ```bash
   npm run dev
   ```
5. Build และเปิดใช้งานจริง (Production):
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

---

## 3. การตั้งค่า Webhook เพื่อยืนยันเงินเข้าจริง (ห้ามปลอมแปลง)

- กำหนด Webhook URL ที่ระบบธนาคาร/ผู้ให้บริการส่งเข้ามาเป็น:
  `https://โดเมนของคุณ/api/webhooks/kbank`
- เซิร์ฟเวอร์ (`server.ts`) จะตรวจสอบลายเซ็น `x-kbank-signature` (หรือ `x-webhook-signature`) ด้วยอัลกอริทึม **HMAC-SHA256** เทียบกับ `KBANK_WEBHOOK_SECRET` แบบ `timingSafeEqual`
- หากยังไม่ได้ตั้งค่า `KBANK_WEBHOOK_SECRET` หรือลายเซ็นไม่ถูกต้อง ระบบจะปฏิเสธรายการทันที (HTTP 503 / 401) และ **จะไม่แสดงสถานะ "เงินเข้าแล้ว" โดยเด็ดขาด**
- ระบบตรวจสอบ `bankRef` / `transactionId` เพื่อป้องกันการแจ้งเตือนซ้ำแม้ธนาคารส่ง Webhook ซ้ำ

---

## 4. วิธีติดตั้งบนมือถือ Android (Chrome)

1. เปิดเว็บไซต์ผ่าน **Google Chrome บน Android** (ต้องเป็น HTTPS)
2. กดปุ่ม **"ติดตั้งแอปลงหน้าจอหลัก"** ที่ปรากฏบนแถบด้านบน หรือกดเมนูจุดสามจุด `⋮` มุมขวาบนของ Chrome แล้วเลือก **"เพิ่มลงในหน้าจอหลัก" (Add to Home Screen)** / **"ติดตั้งแอป" (Install app)**
3. แอปจะถูกติดตั้งด้วยไอคอน **BIRD PAY** และเปิดแบบเต็มจอเหมือนแอปพลิเคชันจริง

---

## 5. คำแนะนำการใช้งานเสียงแจ้งเตือนบน Android

- บนเบราว์เซอร์มือถือ ระบบจะบล็อกเสียงอัตโนมัติจนกว่าผู้ใช้จะแตะหน้าจอครั้งแรก
- ให้แตะปุ่ม **"เปิดเสียงแจ้งเตือน"** ในหน้า **"รับเงิน"** 1 ครั้งเมื่อเริ่มกะงาน เพื่อปลดล็อกเสียงลำโพงและเสียงอ่านยอดเงินภาษาไทย

---

## 6. ขั้นตอนการสร้าง Android APK ผ่าน PWABuilder

1. นำโปรเจกต์ไป Deploy บนเซิร์ฟเวอร์ที่มี **HTTPS จริง** (เช่น Google Cloud Run, Railway หรือ Render) ด้วยคำสั่ง `npm run build` และ `NODE_ENV=production npm start`
2. ตรวจสอบให้แน่ใจว่าเข้าลิงก์เหล่านี้ได้:
   - `https://โดเมนของคุณ/manifest.json`
   - `https://โดเมนของคุณ/sw.js`
   - `https://โดเมนของคุณ/.well-known/assetlinks.json`
3. เข้าเว็บไซต์ [https://www.pwabuilder.com](https://www.pwabuilder.com) แล้ววาง URL เว็บของคุณ
4. กด **Package for Stores** > เลือก **Android** > ตั้งค่า Package ID (เช่น `com.birdrider.pay`) และดาวน์โหลดไฟล์ `.apk` / `.aab` พร้อมไฟล์ `assetlinks.json` หรือค่า `SHA-256 Fingerprint`
5. นำค่า `ANDROID_PACKAGE_NAME` และ `ANDROID_SHA256_FINGERPRINT` ไปใส่ในตัวแปรสภาพแวดล้อมฝั่งเซิร์ฟเวอร์ แล้วรีสตาร์ทเซิร์ฟเวอร์ เพื่อให้แอป APK เปิดแบบเต็มจอ (Standalone) โดยไม่มีแถบ URL ของ Chrome

