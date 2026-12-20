# SkinCheck

SkinCheck adalah aplikasi web untuk menemukan produk skincare berdasarkan katalog, memeriksa nomor BPOM, melakukan analisis visual kulit, dan memantau progres perawatan. Aplikasi ini dibuat sebagai proyek tim; README ini menjelaskan cara menjalankan aplikasi, memahami alur data, dan mengambil perubahan dari anggota tim.

## Fitur utama

- **Katalog produk** dengan filter kategori, brand, tipe kulit, bahan, manfaat, dan status BPOM.
- **Panel admin** untuk mengelola produk, brand, kategori, komposisi, manfaat, impor katalog, dan status BPOM.
- **Relasi komposisi–manfaat** yang dipakai untuk menurunkan manfaat produk dan mencari rekomendasi. Rujukan setiap relasi disimpan bersama status tinjauannya.
- **Face Scan** untuk mengirim foto, meninjau temuan, menentukan prioritas, memilih produk, dan menyiapkan rutinitas.
- **Skin Progress** untuk membuat baseline dan mencatat perubahan dari pemeriksaan berikutnya.
- **AI Skincare Consultant** yang memakai Google Gemini.

Analisis visual dan rekomendasi bersifat informatif, bukan diagnosis medis. Status BPOM dan klaim bahan perlu didukung data yang ditinjau.

## Teknologi

- Next.js 16 App Router, React 19, TypeScript
- Tailwind CSS 4
- PostgreSQL, Prisma 7, dan Prisma PostgreSQL adapter
- Google Gemini API
- Node.js 20.9 atau lebih baru

## Menjalankan proyek secara lokal

### 1. Siapkan kebutuhan

Pastikan Node.js, npm, dan PostgreSQL tersedia. Buat database lokal bernama `skincareapp` atau sesuaikan nama database di `DATABASE_URL`.

### 2. Pasang dependency dan konfigurasi environment

```bash
npm install
```

Salin `.env.example` menjadi `.env`, lalu isi nilainya. PowerShell:

```powershell
Copy-Item .env.example .env
```

Bash/macOS/Linux:

```bash
cp .env.example .env
```

Variabel yang dipakai:

| Variabel | Kegunaan |
|---|---|
| `DATABASE_URL` | Koneksi PostgreSQL lokal atau URI Supabase dari menu Connect |
| `GEMINI_API_KEY` | Key utama untuk fitur Gemini |
| `GEMINI_API_KEY_FALLBACK` | Key opsional dari project Gemini lain sebagai fallback kuota |
| `JWT_SECRET` | Kunci signing sesi login; gunakan string acak yang panjang |

Jangan commit `.env` atau memasukkan API key ke kode sumber.

### Menghubungkan ke Supabase

Database aplikasi memakai PostgreSQL Supabase melalui Prisma dan koneksi server-side. Karena itu aplikasi hanya memerlukan `DATABASE_URL`; `SUPABASE_URL` dan publishable/anon key tidak dipakai oleh alur database Prisma.

1. Buka Supabase Dashboard proyek **Skincareapp** lalu pilih **Connect**.
2. Salin URI PostgreSQL dan simpan sebagai `DATABASE_URL` di `.env` lokal. Jangan kirim password ke chat atau commit ke repository.
3. Gunakan direct connection untuk lingkungan yang mendukung IPv6. Untuk jaringan IPv4 atau deployment serverless, pilih URI pooler yang sesuai dari menu **Connect**.
4. Jalankan `npm run db:generate`, lalu `npm run db:push` untuk menyelaraskan skema Prisma.
5. Isi data master dengan `npm run db:seed:ingredient-catalog`. Seed ini mengisi komposisi, manfaat, relasi dan rujukan; seed ini tidak membuat akun admin.

Project Supabase yang disiapkan untuk repository ini berada di region `ap-south-1`. Skema terdiri dari 17 tabel dan RLS diaktifkan untuk semua tabel. Prisma mengakses database dari server aplikasi memakai kredensial database di `DATABASE_URL`; jangan gunakan kredensial database pada browser. RLS tidak menggantikan autentikasi/otorisasi aplikasi.

Database Supabase mulai dengan katalog bahan dan manfaat, tetapi produk dan akun tetap perlu diisi lewat panel admin atau seed development yang sesuai. Jangan menjalankan seed demo atau memakai password admin development di database bersama/produksi.

### 3. Buat tabel dan isi data awal

```bash
npm run db:setup
```

Perintah ini menyinkronkan `prisma/schema.prisma` ke database yang ditunjuk oleh `DATABASE_URL`, lalu menjalankan seed utama. Seed membuat atau memperbarui master katalog dan akun admin development. Seed tidak membuat produk; produk yang sudah ada tetap dipertahankan. Seed utama juga mengatur ulang password akun admin seed menjadi nilai awal di bawah setiap kali dijalankan.

Login admin development:

- Username: `admin123`
- Password: `password123`

Gunakan hanya untuk development lokal dan ubah password sebelum dipakai di lingkungan bersama atau deployment.

### 4. Jalankan aplikasi

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Untuk masuk sebagai admin development, buka `/admin/login`; setelah berhasil login akun admin diarahkan ke `/admin/dashboard`.

## Memahami alur aplikasi

### Produk, komposisi, dan manfaat

Saat admin memilih komposisi produk, aplikasi mencari relasi komposisi–manfaat di database. Manfaat yang terhubung dikumpulkan untuk produk tersebut. Rujukan dan status tinjau dapat dilihat per komposisi pada form admin.

```mermaid
flowchart LR
  Admin --> Product[Produk]
  Product --> ProductIngredient[Komposisi produk]
  ProductIngredient --> Ingredient[Bahan]
  Ingredient --> IngredientBenefit[Relasi bahan–manfaat]
  IngredientBenefit --> Benefit[Manfaat]
  IngredientBenefit --> Evidence[Rujukan dan status tinjau]
  Benefit --> Recommendation[Filter dan rekomendasi]
```

Data master katalog ada di [`prisma/data/`](prisma/data/):

- `ingredients.json`: nama tampilan, label INCI, alias, deskripsi, dan batasan.
- `benefits.json`: nama manfaat baku.
- `ingredient-benefit-evidence.json`: pasangan bahan–manfaat, catatan bukti, sumber, batasan, dan status tinjau.

> Data awal rujukan berasal dari CSV referensi yang menyebut beberapa sumber secara umum. Baris impor diberi status `needs_review` dan `unverified`; tautan ke situs sumber adalah lokasi pencarian, bukan bukti spesifik untuk suatu klaim. Tambahkan judul dokumen/studi dan tautan langsung sebelum menandai relasi sebagai `approved`.

### Face Scan dan Skin Progress

Face Scan menerima foto dan profil kulit, menyimpan hasil analisis, lalu memakai prioritas masalah, anggaran, produk milik user, serta katalog untuk menyusun kandidat. User dapat memilih produk dan menambahkan hasil scan ke Skin Progress. Skin Progress menyimpan baseline dan log berikutnya untuk dibandingkan.

Gemini dipakai untuk analisis atau penjelasan AI. Pemilihan produk tetap dibatasi pada data katalog yang ada di database.

### Model database utama

| Kelompok | Model utama | Peran |
|---|---|---|
| Katalog | `Brand`, `Category`, `Product` | Data produk yang dikelola admin |
| Komposisi | `Ingredient`, `Benefit`, `ProductIngredient`, `IngredientBenefit` | Bahan produk dan manfaat yang terhubung |
| Bukti | `IngredientBenefitEvidence` | Sumber, batasan, tingkat bukti, dan status tinjau relasi bahan–manfaat |
| Analisis | `SkinAnalysis` | Riwayat hasil Face Scan |
| Progres | `SkinProgress`, `SkinProgressLog`, `SkinProgressFinding`, `SkinProgressPhoto`, `SkinProgressProduct` | Baseline, pemeriksaan berikutnya, temuan, foto, dan produk yang digunakan |
| Konsultasi | `ChatSession`, `ChatMessage` | Riwayat AI Consultant |
| Akun | `User` | Akun user dan role admin |

Definisi lengkap ada di [`prisma/schema.prisma`](prisma/schema.prisma).

## Peta repository

```text
src/
  app/                    Halaman App Router dan API route
    admin/                Dashboard dan pengelolaan katalog
    api/                  Endpoint auth, katalog, BPOM, Gemini, scan, progres
    skin-analysis/        Alur Face Scan dan riwayat
    skin-progress/        Pemantauan progres
  components/             Komponen UI publik dan admin
  lib/                    Prisma, autentikasi, Gemini, validasi, utilitas
prisma/
  schema.prisma           Model database
  migrations/             SQL perubahan skema yang dicatat di repo
  data/                   Sumber data bahan, manfaat, dan bukti relasi
  seed.ts                 Seed utama katalog dan akun development
  seed-ingredient-catalog.ts  Seed khusus relasi komposisi–manfaat
  seed-demo.ts            Seed akun dan riwayat progres demo
public/                   Aset statis
```

### Halaman penting

| URL | Fungsi |
|---|---|
| `/` | Beranda publik; sesi admin diarahkan ke dashboard admin |
| `/products` | Katalog produk |
| `/skin-analysis` | Face Scan |
| `/skin-analysis/history` | Riwayat Face Scan |
| `/skin-progress` | Ringkasan progres kulit |
| `/verify` | Pemeriksaan BPOM |
| `/consultant` | AI Skincare Consultant |
| `/admin/dashboard` | Ringkasan katalog admin |
| `/admin/products` | Daftar produk admin |
| `/admin/products/new` | Input produk |
| `/admin/ingredients` | Pengelolaan komposisi |
| `/admin/benefits` | Pengelolaan manfaat |

## Perintah development

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan development server dengan Webpack |
| `npm run build` | Generate Prisma Client dan build production |
| `npm run start` | Menjalankan hasil build production |
| `npm run lint` | Menjalankan ESLint |
| `npm run db:generate` | Generate Prisma Client setelah perubahan schema |
| `npm run db:push` | Sinkronkan schema Prisma ke database yang ditunjuk `DATABASE_URL` |
| `npm run db:seed` | Jalankan seed utama; mengatur ulang akun admin seed |
| `npm run db:seed:ingredient-catalog` | Seed hanya data ingredient, benefit, relasi, dan bukti |
| `npm run db:seed:demo` | Buat atau perbarui akun serta data progres demo |
| `npm run db:setup` | Jalankan `db:push` lalu seed utama |

Seed katalog khusus menghapus lalu membuat ulang relasi bahan–manfaat untuk bahan yang ada di file sumber. Seed itu tidak mengubah data produk atau akun admin.

## Alur kerja tim dan `git pull`

### Menyiapkan branch untuk pekerjaan baru

Simpan atau commit pekerjaan lokal terlebih dahulu, lalu perbarui branch utama:

```bash
git status
git fetch origin
git switch main
git pull --ff-only origin main
git switch -c feat/nama-perubahan
```

Ganti `main` bila nama branch utama repo berbeda. Jangan pull ketika ada perubahan lokal yang belum disimpan.

### Mengambil perubahan tim

```bash
git status
git fetch origin
git pull --ff-only
npm install
npm run db:generate
npm run db:push
```

Jalankan `db:push` jika ada perubahan `prisma/schema.prisma` atau migrasi skema baru. Tiap anggota tim sebaiknya memakai database development sendiri agar seed atau pengujian lokal tidak mengubah database rekan lain.

### Mengirim pekerjaan

```bash
git status
git add <file-yang-diubah>
git commit -m "jelaskan perubahan"
git push -u origin feat/nama-perubahan
```

Setelah push, buat Pull Request ke branch utama. Tulis ringkasan, dampak ke database/environment, serta langkah verifikasi yang sudah dilakukan. Hindari commit file `.env`, output build `.next`, dan perubahan database lokal.

### Jika ada konflik

Selesaikan konflik di file yang ditandai Git, cek hasilnya dengan `git status`, lalu jalankan ulang `npx tsc --noEmit` dan `npm run lint`. Jangan memilih “accept all” sebelum memahami perubahan kedua branch.

## Sebelum mengirim Pull Request

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Jika mengubah skema database, sertakan perubahan di `prisma/schema.prisma` dan folder migrasi yang sesuai, lalu jelaskan langkah sinkronisasi databasenya di deskripsi PR. Jika mengubah klaim bahan, pastikan sumbernya spesifik dan status bukti ditinjau, bukan hanya menambahkan nama situs umum.
