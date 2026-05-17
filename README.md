# 影 KAGE — Gaming AI

## Kurulum

### 1. Gemini API Key Al (ÜCRETSİZ)
1. https://aistudio.google.com/apikey adresine git
2. Google hesabınla giriş yap
3. "Create API Key" butonuna tıkla
4. Anahtarı kopyala

### 2. .env Dosyası Oluştur
`.env.example` dosyasını `.env` olarak kopyala ve API keyini yaz:
```
VITE_GEMINI_KEY=buraya_api_keyini_yaz
```

### 3. Vercel'e Yükle
1. https://vercel.com adresine git, ücretsiz hesap aç
2. "Add New Project" → "Upload" seçeneğini seç
3. Bu klasörü yükle
4. Environment Variables kısmına şunu ekle:
   - Key: `VITE_GEMINI_KEY`
   - Value: API keyini yapıştır
5. Deploy!

### Lokal Çalıştırma
```bash
npm install
npm run dev
```
