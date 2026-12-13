# ALG - BOOKS Desktop (Windows)

هذا المجلد يحتوي على تغليف سطح المكتب لتطبيق **ALG - BOOKS** (Next.js) كتطبيق Windows أصلي.

## المكوّنات

- `ALGBooks.Desktop/` — مضيف .NET 8 (WinForms + WebView2) يقوم بتشغيل خادم Next.js المحلي وفتح الواجهة داخل نافذة سطح مكتب.
- `build/installer.nsi` — سكربت NSIS لبناء المثبّت `ALG-BOOKS-Setup.exe` (حواف دائرية عبر DWM/SetWindowRgn، اختصارات، تشغيل مع Windows، تسجيل إزالة التثبيت).
- `build/config.env.example` — قالب إعدادات التشغيل (قاعدة البيانات).

## البناء محلياً (Windows)

المتطلبات: .NET 8 SDK، Node.js 20+، NSIS، ImageMagick.

```powershell
# 1) بناء واجهة الويب (Next.js standalone)
npm ci
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/algbooks_build"
npm run build

# 2) نشر مضيف سطح المكتب
dotnet publish desktop/ALGBooks.Desktop/ALGBooks.Desktop.csproj -c Release -r win-x64 --self-contained true -o desktop/publish

# 3) تجهيز حزمة Node.js المحمولة
# ضع node.exe داخل desktop/publish/node/

# 4) نسخ ناتج Next.js standalone إلى desktop/publish/app
# (انسخ .next/standalone/* + .next/static + public)

# 5) بناء المثبّت
makensis /DAPP_VERSION=1.0.0 /DSOURCE_DIR=..\publish /DOUT_FILE=..\..\dist\ALG-BOOKS-Setup.exe desktop\build\installer.nsi
```

## الإعداد

بعد التثبيت، عدّل `config.env` بجانب `ALG-BOOKS.exe`:

```env
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/algbooks
```

يتم حفظ ملفات البيانات (PDF/النسخ الاحتياطية) افتراضياً في:
`%LOCALAPPDATA%\ALG-BOOKS\data`

## الإصدار

ادفع Tag بصيغة `v1.0.0` وسيقوم GitHub Actions تلقائياً ببناء المثبّت، توقيعه، حساب SHA-256، ونشر Release.

الأسرار الاختيارية للتوقيع:
- `WINDOWS_PFX_BASE64` — شهادة التوقيع (PFX) بترميز Base64.
- `WINDOWS_PFX_PASSWORD` — كلمة مرور الشهادة.

عند غيابها يتم توليد شهادة Self-Signed مؤقتة تلقائياً.
