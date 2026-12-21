# SkinCheck

**Tugas Besar Mata Kuliah Rekayasa Kecerdasan Buatan**

**Kelompok 1**

| No. | Nama | NIM |
|---|---|---|
| 1 | Ahmad Fahrozi | 3.34.24.0.01 |
| 2 | Ari Prabowo | 3.34.24.0.03 |
| 3 | Biges Gumilang | 3.34.24.0.05 |
| 4 | Eu Kharistia B. | 3.34.24.0.07 |
| 5 | Gema Admaja | 3.34.24.0.09 |
| 6 | Halima Hadi Alfina | 3.34.24.0.10 |
| 7 | Madania Aldanita | 3.34.24.0.12 |
| 8 | Rayya Akbar | 3.34.24.0.20 |

SkinCheck adalah aplikasi web untuk mengenali kondisi kulit secara visual, mencari produk skincare berdasarkan komposisi dan manfaat, memeriksa informasi BPOM, serta mencatat perkembangan kulit. Aplikasi menggunakan Google Gemini untuk membantu analisis visual dan konsultasi.

## Latar belakang

Banyaknya pilihan skincare membuat pengguna perlu membandingkan bahan, manfaat, harga, dan kecocokan dengan kondisi kulit. Informasi tersebut tersebar di berbagai tempat. Pengguna juga membutuhkan catatan yang konsisten untuk melihat perubahan kulit dari waktu ke waktu.

## Permasalahan

1. Bagaimana membantu pengguna menemukan produk sesuai keluhan, profil kulit, dan anggaran?
2. Bagaimana menghubungkan komposisi produk dengan manfaat dan sumber rujukannya?
3. Bagaimana membantu pengguna memeriksa informasi produk melalui layanan BPOM?
4. Bagaimana menggunakan AI untuk membantu mengamati kondisi visual kulit?
5. Bagaimana menyimpan hasil pemeriksaan dan membandingkan perubahan dari waktu ke waktu?

## Tujuan dan manfaat

SkinCheck dikembangkan untuk menyediakan katalog yang dapat dicari, rekomendasi berdasarkan data produk, analisis visual dengan bantuan AI, dan riwayat perawatan.

| Pihak | Manfaat |
|---|---|
| Pengguna | Memahami komposisi, mencari kandidat produk, dan mencatat perubahan kulit |
| Admin | Mengelola katalog, bahan, manfaat, dan informasi BPOM |
| Pengembang | Memelihara alur aplikasi dan relasi data melalui struktur yang terdokumentasi |

## Arsitektur sistem

```mermaid
flowchart TD
  U[Pengguna] --> UI[Antarmuka Next.js]
  A[Admin] --> UI
  UI --> API[API Next.js]
  API --> P[Prisma]
  P --> DB[(PostgreSQL / Supabase)]
  API --> AI[Google Gemini]
  API --> BPOM[Cek BPOM]
```

Antarmuka mengirim permintaan ke server Next.js. Server memeriksa sesi untuk fitur yang memerlukan login, mengolah permintaan, dan mengakses PostgreSQL melalui Prisma. Integrasi Gemini dan layanan BPOM dipanggil dari server.

## Teknologi

| Teknologi | Kegunaan |
|---|---|
| Next.js dan React | Halaman, komponen antarmuka, dan API |
| TypeScript | Tipe data untuk kode aplikasi |
| Tailwind CSS | Gaya tampilan |
| Prisma dan PostgreSQL | Akses data dan penyimpanan relasional |
| Supabase | Penyedia PostgreSQL yang dapat diakses melalui `DATABASE_URL` |
| Google Gemini | Analisis visual, penjelasan rekomendasi, dan konsultasi AI |

## Fitur aplikasi

### Katalog produk

Pengguna dapat mencari dan menyaring produk berdasarkan informasi katalog seperti kategori, brand, tipe kulit, komposisi, dan manfaat. Halaman detail menampilkan informasi produk yang tersedia.

### Face Scan dan rekomendasi

Pengguna mengunggah foto atau memakai kamera, lalu mengisi profil kulit. Gemini menganalisis foto dan menghasilkan temuan visual. Pengguna meninjau dan memvalidasi temuan AI dengan memilih sesuai, tidak sesuai, atau belum yakin. Setelah itu pengguna menentukan prioritas masalah, anggaran, dan produk yang sudah dimiliki. Sistem menyaring dan memberi skor kandidat dari katalog berdasarkan relasi bahan dan manfaat. Pengguna dapat memilih produk tambahan atau melanjutkan tanpa tambahan untuk menyusun saran pemakaian.

### Skin Progress

Pengguna dapat menjadikan hasil scan sebagai pemeriksaan awal dan menambahkan catatan berikutnya. Riwayat menyimpan temuan, foto yang tersedia, serta produk dan rutinitas yang dicatat untuk membantu membandingkan perubahan.

### AI Consultant

Pengguna dapat mengajukan pertanyaan tentang skincare melalui percakapan dengan bantuan Gemini. Riwayat percakapan disimpan untuk pengguna yang masuk.

### Pemeriksaan BPOM

Pengguna dapat mencari informasi produk melalui layanan Cek BPOM. Hasil bergantung pada respons layanan tersebut.

### Panel admin

Admin mengelola produk, brand, kategori, bahan, dan manfaat. Saat komposisi dipilih, form menampilkan manfaat yang terhubung beserta informasi rujukan dan status tinjau. Admin juga dapat mengimpor katalog.

## Cara kerja AI dan rekomendasi

1. Server menerima foto dan konteks profil kulit pengguna setelah memeriksa sesi.
2. Gemini menganalisis foto dan menghasilkan temuan visual terstruktur dalam bahasa Indonesia.
3. Pengguna meninjau dan memvalidasi hasil AI, lalu menentukan prioritas berdasarkan keluhan yang dirasakan.
4. Server menyaring katalog berdasarkan preferensi, komposisi, dan produk yang sudah dimiliki, lalu memberi skor berdasarkan kecocokan manfaat.
5. Gemini dapat membantu menjelaskan kandidat. Jika penjelasan gagal, sistem memakai informasi komposisi dari katalog.
6. Hasil dan pilihan pengguna dapat dicatat dalam Skin Progress.

Analisis visual bersifat informatif dan tidak menggantikan pemeriksaan medis.

## Struktur database dan ERD

Definisi lengkap ada di [prisma/schema.prisma](prisma/schema.prisma). Diagram berikut menampilkan hubungan utama antartabel.

```mermaid
erDiagram
  BRANDS ||--o{ PRODUCTS : has
  CATEGORIES ||--o{ PRODUCTS : has
  PRODUCTS ||--o{ PRODUCT_INGREDIENTS : contains
  INGREDIENTS ||--o{ PRODUCT_INGREDIENTS : used_in
  INGREDIENTS ||--o{ INGREDIENT_BENEFITS : linked_to
  BENEFITS ||--o{ INGREDIENT_BENEFITS : linked_to
  INGREDIENT_BENEFITS ||--o{ INGREDIENT_BENEFIT_EVIDENCE : has
  USERS ||--o{ SKIN_ANALYSES : performs
  USERS ||--o{ SKIN_PROGRESS : tracks
  SKIN_PROGRESS ||--o{ SKIN_PROGRESS_LOGS : contains
  SKIN_ANALYSES o|--o| SKIN_PROGRESS_LOGS : links
  SKIN_PROGRESS_LOGS ||--o{ SKIN_PROGRESS_FINDINGS : records
  SKIN_PROGRESS_LOGS ||--o{ SKIN_PROGRESS_PRODUCTS : records
  SKIN_PROGRESS_LOGS ||--o| SKIN_PROGRESS_PHOTOS : stores
  PRODUCTS o|--o{ SKIN_PROGRESS_PRODUCTS : references
  USERS ||--o{ CHAT_SESSIONS : owns
  CHAT_SESSIONS ||--o{ CHAT_MESSAGES : contains
```

| Kelompok | Tabel |
|---|---|
| Akun | `users` |
| Katalog | `brands`, `categories`, `products` |
| Komposisi | `ingredients`, `benefits`, `product_ingredients`, `ingredient_benefits` |
| Rujukan | `ingredient_benefit_evidence` |
| Analisis | `skin_analyses` |
| Progres | `skin_progress`, `skin_progress_logs`, `skin_progress_findings`, `skin_progress_products`, `skin_progress_photos` |
| Konsultasi | `chat_sessions`, `chat_messages` |

Data master bahan, manfaat, dan rujukan awal berada di [prisma/data](prisma/data/). Rujukan awal masih berstatus `needs_review` dan `unverified`. Tautan situs umum perlu dilengkapi sumber spesifik sebelum klaim ditinjau.

## Struktur folder

```text
src/
  app/           Halaman dan API Next.js
  components/    Komponen antarmuka
  lib/           Prisma, autentikasi, Gemini, dan utilitas
prisma/
  schema.prisma  Model dan relasi database
  migrations/    Riwayat perubahan skema
  data/          Data master komposisi dan manfaat
  seed*.ts       Pengisian data awal dan demo
public/          Aset statis
```

## Kode penting

| File | Fungsi | Bagian kode penting |
|---|---|---|
| [src/lib/ai/gemini.ts](src/lib/ai/gemini.ts) | Menghubungkan server dengan API Gemini | `apiKeys` membaca key dari environment, `GoogleGenAI` membuat klien, `isQuotaError` mendeteksi kuota, dan `generateContent` mencoba key cadangan jika diperlukan. |
| [src/app/api/skin-analysis/analyze/route.ts](src/app/api/skin-analysis/analyze/route.ts) | Menerima foto dan profil untuk analisis visual AI | `POST` memeriksa sesi dan foto, `visionPrompt` mengatur format temuan, `geminiClient.models.generateContent` mengirim permintaan, dan `prisma.skinAnalysis.create` menyimpan hasil. |
| [src/app/api/skin-analysis/recommendations/route.ts](src/app/api/skin-analysis/recommendations/route.ts) | Memilih kandidat produk sesuai prioritas pengguna | `benefitMatchesProblem` mencocokkan masalah dengan manfaat, `prisma.product.findMany` mengambil kandidat, dan `chosen` memberi skor serta mengurutkan produk. |
| [src/lib/skinProgress.ts](src/lib/skinProgress.ts) | Membantu mengolah temuan dan perubahan progres | `severityScore` mengubah tingkat temuan menjadi skor, `inferFindingStatus` membandingkan tingkat temuan, dan `getProgressFindings` memvalidasi data temuan. |
| [src/app/api/bpom/verify/route.ts](src/app/api/bpom/verify/route.ts) | Memeriksa informasi produk melalui Cek BPOM | `POST` mengambil token dan cookie, mengirim pencarian ke `produk-dt/12`, lalu menormalisasi hasil dan memperbarui produk katalog jika ditemukan. |
| [src/components/admin/ProductForm.tsx](src/components/admin/ProductForm.tsx) | Menampilkan form produk serta manfaat berdasarkan komposisi | `filteredIngredients` mencari bahan, `handleIngredientToggle` mengatur pilihan, dan `selectedIngredients` dipakai untuk menampilkan manfaat serta rujukan. |
| [src/lib/prisma.ts](src/lib/prisma.ts) | Menghubungkan aplikasi dengan PostgreSQL | `Pool` membaca `DATABASE_URL`, `PrismaPg` membuat adapter, dan `PrismaClient` menyediakan akses ke model database. |
| [prisma/schema.prisma](prisma/schema.prisma) | Mendefinisikan model dan relasi database | `Product`, `Ingredient`, `ProductIngredient`, `IngredientBenefit`, dan `IngredientBenefitEvidence` menunjukkan hubungan produk, bahan, manfaat, serta rujukan. Model `SkinAnalysis` dan `SkinProgress` menyimpan hasil serta progres. |

## Keterbatasan dan pengembangan

- Analisis Face Scan masih menggunakan API AI Google Gemini dengan validasi temuan oleh pengguna. SkinCheck belum mengembangkan model machine learning atau computer vision khusus yang dilatih dan dievaluasi sendiri.
- Pencahayaan, sudut, dan kualitas foto dapat memengaruhi pengamatan visual.
- Fitur AI bergantung pada koneksi dan kuota Gemini.
- Manfaat bahan dipengaruhi formulasi produk. Rujukan awal masih memerlukan peninjauan per klaim.
- Pemeriksaan BPOM bergantung pada ketersediaan layanan eksternal.
- Pengembangan berikutnya dapat memperluas katalog, meninjau bukti ilmiah, dan meningkatkan konsistensi perbandingan foto.

## Kesimpulan

SkinCheck menggabungkan katalog, relasi komposisi dan manfaat, analisis visual dengan bantuan Gemini, serta pencatatan progres dalam satu aplikasi. Hasilnya membantu pengguna mengatur informasi perawatan kulit dan tetap memerlukan penilaian pengguna serta tenaga kesehatan bila diperlukan.

## Panduan menjalankan proyek

### Prasyarat

Siapkan Node.js yang didukung Next.js 16, npm, database PostgreSQL atau Supabase, dan API key Gemini untuk fitur AI.

### Instalasi

```bash
npm install
```

Salin `.env.example` menjadi `.env`. Di PowerShell gunakan `Copy-Item .env.example .env`. Di macOS atau Linux gunakan `cp .env.example .env`.

| Variabel | Kegunaan |
|---|---|
| `DATABASE_URL` | URI PostgreSQL lokal atau Supabase |
| `GEMINI_API_KEY` | Key Gemini utama |
| `GEMINI_API_KEY_FALLBACK` | Key opsional yang dicoba ketika key utama mencapai kuota |
| `JWT_SECRET` | Rahasia acak untuk sesi login |

Simpan rahasia hanya di environment lokal atau pengaturan deployment. Jangan commit `.env`.

### Supabase

Buka proyek Supabase lalu pilih **Connect**. Salin URI PostgreSQL ke `DATABASE_URL`. Gunakan koneksi direct jika jaringan mendukung IPv6 atau Session pooler untuk jaringan IPv4. Untuk deployment serverless, ikuti pilihan koneksi pooler pada Dashboard.

Skema SkinCheck menggunakan Prisma dari server. RLS diaktifkan pada tabel aplikasi di proyek Supabase yang disiapkan. Pastikan kredensial database tetap berada di server.

### Skema dan data awal

```bash
npm run db:generate
```

Untuk database development baru, sinkronkan skema dan isi katalog bahan bila diperlukan.

```bash
npm run db:push
npm run db:seed:ingredient-catalog
```

Seed utama `npm run db:seed` juga membuat akun admin development dan mengatur ulang password akun seed menjadi `password123` dengan username `admin123`. Perintah `npm run db:setup` menjalankan `db:push` dan seed utama. Gunakan akun tersebut hanya untuk development lokal. Hindari seed utama pada database bersama atau produksi.

Seed katalog bahan memperbarui relasi bahan dan manfaat berdasarkan file sumber. Tinjau dampaknya sebelum menjalankan seed pada database yang sudah berisi perubahan admin. Seed demo tersedia melalui `npm run db:seed:demo` untuk lingkungan development.

### Menjalankan aplikasi

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Login admin tersedia di `/admin/login`.

### Halaman utama

| URL | Fungsi |
|---|---|
| `/` | Beranda |
| `/products` | Katalog produk |
| `/skin-analysis` | Face Scan |
| `/skin-analysis/history` | Riwayat analisis |
| `/skin-progress` | Pemantauan kulit |
| `/verify` | Pemeriksaan BPOM |
| `/consultant` | Konsultasi AI |
| `/admin/dashboard` | Dashboard admin |
| `/admin/products` | Pengelolaan produk |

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

Jalankan sinkronisasi skema hanya setelah meninjau perubahan dan memastikan `DATABASE_URL` menunjuk database development yang benar. Untuk database bersama, koordinasikan migrasi dengan tim terlebih dahulu. Tiap anggota sebaiknya memakai database development sendiri.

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
