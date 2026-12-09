# SkinCheck — Katalog Skincare, Verifikasi BPOM, AI Consultant & Face Scan

Aplikasi web berbasis Next.js, TypeScript, Tailwind CSS, PostgreSQL, Prisma ORM, dan Google Gemini API.

## Prasyarat

- **Node.js** (v20 atau lebih baru)
- **PostgreSQL** berjalan di lokal (atau database cloud seperti Supabase / Neon)
- **Google Gemini API Key** (untuk fitur AI Skincare Consultant & Face Scan)

---

## Setup Pertama Kali (Setelah `git clone` / `git pull`)

### 1. Install Dependencies
```bash
npm install
```
> Script `postinstall` akan otomatis menjalankan `prisma generate`, sehingga Prisma Client langsung terbuat.

### 2. Buat File `.env`
Salin file `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```
*(Di Windows PowerShell: `Copy-Item .env.example .env`)*

Lalu isi nilai di dalam `.env`:
- `DATABASE_URL`: Sesuaikan user, password, host, port, dan nama database PostgreSQL milik Anda (pastikan database kosongnya sudah dibuat terlebih dahulu di PostgreSQL/pgAdmin).
- `GEMINI_API_KEY`: Isi dengan API Key Google Gemini.
- `JWT_SECRET`: Isi dengan string acak bebas (minimal untuk development lokal).

### 3. Sinkronkan Tabel Database & Isi Data Awal
```bash
npm run db:setup
```
Perintah di atas menjalankan `prisma db push` (membuat semua tabel dari `prisma/schema.prisma`) lalu `tsx prisma/seed.ts` (mengisi akun admin `admin123`, master data brand, kategori, ingredient, benefit, dan produk awal).

### 4. Jalankan Server Development
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) di browser.

---

## Panduan Rutin Setelah `git pull` (Saat Ada Update dari Tim)

1. Pull kode terbaru:
   ```bash
   git pull
   ```
2. Jika ada package baru atau perubahan `prisma/schema.prisma`, jalankan:
   ```bash
   npm install
   npm run db:push
   ```
3. Jalankan web:
   ```bash
   npm run dev
   ```
   *(Jika muncul error cache Next.js `(stale)` atau module tidak ditemukan, hapus folder `.next` lalu jalankan ulang `npm run dev`.)*

---

## Daftar Script Penting

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server development (`localhost:3000`) |
| `npm run build` | Generate Prisma Client + build production |
| `npm run db:generate` | Generate ulang Prisma Client setelah edit `schema.prisma` |
| `npm run db:push` | Sinkronkan perubahan `prisma/schema.prisma` ke database lokal |
| `npm run db:seed` | Mengisi ulang data awal dari `prisma/seed.ts` |
| `npm run db:setup` | Menjalankan `db:push` dan `db:seed` sekaligus |
