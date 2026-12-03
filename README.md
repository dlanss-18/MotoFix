# MotoFix Backend API

REST API untuk aplikasi manajemen bengkel motor UMKM **MotoFix**. Backend ini siap
dikonsumsi aplikasi Flutter (mobile/web) dan menggunakan MySQL sebagai database.

## Teknologi

- Node.js + Express.js 5 (CommonJS)
- MySQL + `mysql2` (connection pool, prepared statements)
- JWT (`jsonwebtoken`) untuk autentikasi
- `bcrypt` untuk hashing password
- `zod` untuk validasi request
- `multer` untuk menerima upload foto
- `cloudinary` untuk penyimpanan foto produk
- `dotenv`, `cors`, `nodemon` (development)

## Struktur Folder

```
backend/
├── config/
│   ├── db.js                     # Connection pool MySQL + test koneksi
│   └── cloudinary.js             # Konfigurasi + upload/hapus foto produk
├── controllers/
│   ├── authController.js         # Register, login, profile, daftar mekanik
│   ├── customerController.js     # CRUD pelanggan
│   ├── vehicleController.js      # CRUD kendaraan + foto
│   ├── serviceOrderController.js # CRUD pesanan servis + status + foto
│   ├── serviceController.js      # Daftar harga servis
│   └── productController.js      # Katalog produk + CRUD admin
├── middlewares/
│   ├── authMiddleware.js         # Verifikasi JWT
│   ├── roleMiddleware.js         # Pembatasan role admin/mekanik/user
│   ├── customerScopeMiddleware.js# Scope data pelanggan untuk role user
│   ├── uploadMiddleware.js       # Multer lokal kendaraan/servis (maks 2 MB)
│   ├── productUploadMiddleware.js# Multer memori produk (maks 5 MB, cek isi file)
│   ├── validateMiddleware.js     # Validasi Zod
│   └── errorMiddleware.js        # 404 + error handler terpusat
├── routes/
│   ├── authRoutes.js
│   ├── customerRoutes.js
│   ├── vehicleRoutes.js
│   ├── serviceOrderRoutes.js
│   ├── serviceRoutes.js          # /api/services
│   └── productRoutes.js          # /api/products
├── validators/
│   ├── authValidator.js
│   ├── customerValidator.js
│   ├── vehicleValidator.js
│   ├── serviceOrderValidator.js
│   ├── serviceValidator.js
│   ├── productValidator.js
│   └── paramsValidator.js        # Validasi parameter :id
├── utils/
│   ├── customerScope.js          # Relasi users.id ↔ customers.user_id
│   └── imageSignature.js         # Deteksi JPG/PNG/WEBP dari magic bytes
├── uploads/                      # File foto (di-ignore git, kecuali .gitkeep)
├── database/
│   ├── schema.sql                # Skema final + seed admin opsional
│   └── migrations/
│       ├── 001_add_role_user.sql # Migration role user + customers.user_id
│       ├── 002_add_services_and_products.sql # Harga servis + katalog produk
│       └── 003_add_cloudinary_product_images.sql # Kolom image_url/public_id
├── .env                          # Konfigurasi lokal (tidak di-commit)
├── .env.example                  # Contoh konfigurasi
├── .gitignore
├── app.js                        # Express app + pemasangan route
├── server.js                     # Entry point (cek DB lalu listen)
├── package.json
└── README.md
```

## Kebutuhan

- Node.js 18 atau lebih baru
- MySQL 8 (database `motofix_db` sudah tersedia)
- npm

## 1. Instalasi Dependency

```bash
cd backend
npm install
```

## 2. Konfigurasi `.env`

Salin `.env.example` menjadi `.env` (file `.env` sudah tersedia untuk development),
lalu sesuaikan:

```env
PORT=3000
NODE_ENV=development

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=motofix_db
DB_CONNECTION_LIMIT=10

JWT_SECRET=ubah-dengan-secret-yang-kuat
JWT_EXPIRES_IN=1d

CORS_ORIGIN=*

# Kode undangan registrasi akun staf (admin/mekanik) dari aplikasi.
# Kosongkan untuk menonaktifkan registrasi staf.
STAFF_INVITE_CODE=ganti-kode-rahasia

# Cloudinary (foto produk)
CLOUDINARY_CLOUD_NAME=isi_cloud_name
CLOUDINARY_API_KEY=isi_api_key
CLOUDINARY_API_SECRET=isi_api_secret
```

Dapatkan ketiga nilai Cloudinary dari **Dashboard Cloudinary → Settings → API
Keys**. Simpan `CLOUDINARY_API_SECRET` hanya di `.env` backend; jangan pernah
memasukkannya ke kode Flutter atau mengirimkannya ke frontend.

| Variabel | Keterangan |
| --- | --- |
| `PORT` | Port server (default `3000`) |
| `DB_HOST`, `DB_PORT` | Alamat dan port MySQL |
| `DB_USER`, `DB_PASSWORD` | Kredensial MySQL |
| `DB_NAME` | Nama database (`motofix_db`) |
| `JWT_SECRET` | **Wajib diisi**, gunakan string acak panjang |
| `JWT_EXPIRES_IN` | Masa berlaku token, mis. `1d`, `12h` |
| `CORS_ORIGIN` | Origin yang diizinkan; `*` untuk development |
| `STAFF_INVITE_CODE` | Kode undangan wajib untuk registrasi admin/mekanik |
| `CLOUDINARY_CLOUD_NAME` | Cloud name akun Cloudinary |
| `CLOUDINARY_API_KEY` | API key Cloudinary (backend saja) |
| `CLOUDINARY_API_SECRET` | API secret Cloudinary (backend saja, rahasia) |

Generate secret yang kuat:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

> Tanpa `JWT_SECRET`, server menolak berjalan.

## 3. Menghubungkan ke MySQL

1. Pastikan service MySQL berjalan.
2. Buat database (jika belum ada) dan tabel dengan `database/schema.sql`:

```bash
mysql -u root -p < database/schema.sql
```

Atau buka `database/schema.sql` di MySQL Workbench/phpMyAdmin lalu jalankan.
Script memakai `CREATE TABLE IF NOT EXISTS`, jadi aman untuk database yang tabelnya
sudah ada dan **tidak mengubah struktur** yang sudah Anda buat.

3. Verifikasi koneksi dari backend:

```bash
npm run dev
```

Log yang benar:

```
[DB] Terhubung ke database "motofix_db"
[SERVER] MotoFix API berjalan di http://localhost:3000
```

Jika koneksi gagal, server berhenti dan menampilkan pesan error — backend tidak akan
mengklaim terhubung sebelum benar-benar teruji.

### Akun admin awal

Registrasi publik **hanya** membuat akun `user` (pelanggan). Percobaan mengirim
`role` menghasilkan `400` karena skema validasi bersifat strict.
`database/schema.sql` menyertakan seed admin opsional:

| Email | Password |
| --- | --- |
| `admin@motofix.local` | `admin123` |

Jalankan bagian `INSERT INTO users ...` pada file tersebut, lalu **ganti password**
untuk lingkungan nyata. Untuk membuat admin/mekanik lain, gunakan hash bcrypt baru
dan insert langsung ke tabel `users`, atau ubah role akun yang sudah ada:

```sql
UPDATE users SET role = 'mekanik' WHERE email = 'nama@bengkel.com';
```

### Database yang sudah berjalan

Jalankan migration sekali untuk menambah role `user` dan tautan
`customers.user_id` tanpa menghapus data lama:

```bash
mysql -u root -p motofix_db < database/migrations/001_add_role_user.sql
mysql -u root -p motofix_db < database/migrations/002_add_services_and_products.sql
mysql -u root -p motofix_db < database/migrations/003_add_cloudinary_product_images.sql
```

Migration `002` menambahkan tabel `services`, `product_categories`, dan `products`
beserta data contoh daftar harga servis dan katalog sparepart. Script bersifat
idempoten (`CREATE TABLE IF NOT EXISTS` + `INSERT IGNORE`) sehingga tidak menimpa
harga yang sudah diubah admin saat dijalankan ulang.

Migration `003` menambahkan `products.image_url` dan `products.image_public_id`,
lalu menyalin path foto seed lama ke `image_url`. Kolom `photo` tetap dipertahankan
untuk kompatibilitas. Migration ini juga idempoten dan aman dijalankan ulang.

## 4. Menjalankan Backend

```bash
# development (auto-restart)
npm run dev

# production
npm start
```

Base URL: `http://localhost:3000`

Health check (benar-benar query ke database):

```bash
curl http://localhost:3000/api/health
```

```json
{
  "success": true,
  "message": "API dan database terhubung",
  "data": { "database": "connected" }
}
```

## 5. Autentikasi & Role

- Login menghasilkan JWT. Kirim pada setiap request terlindungi:

```
Authorization: Bearer <token>
```

- Password di-hash dengan bcrypt dan **tidak pernah** dikembalikan di response.
- JWT berisi `{ id, email, role }`.
- Role:
  - **admin**: kelola pelanggan, kendaraan, semua pesanan servis, melihat daftar
    mekanik, dan menugaskan mekanik pada booking pelanggan.
  - **mekanik**: melihat pesanan yang ditugaskan kepadanya, memperbarui status, dan
    mengunggah foto pekerjaan. Mekanik tidak dapat mengubah biaya.
  - **user** (pelanggan): profil sendiri, kendaraan sendiri, booking servis tanpa
    memilih mekanik, serta melihat status & riwayat servisnya sendiri.

## 6. Daftar Endpoint

### Authentication

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Publik | Membuat akun `user` + profil customer otomatis |
| POST | `/api/auth/login` | Publik | Mendapatkan JWT |
| GET | `/api/auth/profile` | Semua role | Profil dari token (dipakai memilih dashboard) |
| GET | `/api/auth/mechanics` | Admin, User | Daftar akun mekanik (dropdown penugasan & pilihan saat booking) |

### Customers

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/api/customers?q=andi` | Admin, Mekanik | Daftar + pencarian nama/telepon |
| GET | `/api/customers/me` | User | Profil + kendaraan milik akun sendiri |
| PUT | `/api/customers/me` | User | Ubah nama/telepon/alamat sendiri |
| GET | `/api/customers/:id` | Admin, Mekanik | Detail + daftar kendaraan |
| POST | `/api/customers` | Admin | Tambah pelanggan |
| PUT | `/api/customers/:id` | Admin | Ubah pelanggan |
| DELETE | `/api/customers/:id` | Admin | Hapus pelanggan + akun/kendaraan/pesanannya |

### Vehicles

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/api/vehicles?customer_id=1&q=beat` | Admin, Mekanik, User | Admin/mekanik: filter bebas; user: hanya miliknya |
| GET | `/api/vehicles/:id` | Admin, Mekanik, User | Detail + riwayat servis; user: miliknya (`403` jika bukan) |
| POST | `/api/vehicles` | Admin, User | Admin: pilih `customer_id`; user: `customer_id` diisi server |
| PUT | `/api/vehicles/:id` | Admin, User | User hanya kendaraannya sendiri |
| DELETE | `/api/vehicles/:id` | Admin | Hapus kendaraan + pesanannya |

### Service Orders

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/api/service-orders?status=menunggu&mechanic_id=2&vehicle_id=1` | Admin, Mekanik, User | Admin: semua, mekanik: miliknya, user: pesanan kendaraannya |
| GET | `/api/service-orders/:id` | Admin, Mekanik, User | Hanya pesanan yang boleh diakses role tersebut |
| POST | `/api/service-orders/bookings` | User | Booking pelanggan, `mechanic_id` opsional (multipart opsional) |
| POST | `/api/service-orders` | Admin | Buat pesanan + tugaskan mekanik (JSON/multipart) |
| PUT | `/api/service-orders/:id` | Admin | Ubah pesanan secara penuh |
| PATCH | `/api/service-orders/:id/status` | Admin, Mekanik | Ubah status + foto pekerjaan |
| DELETE | `/api/service-orders/:id` | Admin | Hapus pesanan |

Role `user` **tidak** dapat memanggil `PATCH .../status`, `PUT`, atau `DELETE`
pesanan servis (`403`).

### Daftar Harga Servis

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/api/services?q=servis` | Admin, Mekanik, User | Customer hanya melihat layanan aktif |
| GET | `/api/services/:id` | Admin, Mekanik, User | Detail layanan |
| PUT | `/api/services/:id` | Admin | Ubah nama, deskripsi, ikon, status aktif, dan **harga** |

### Katalog Produk

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/api/products?q=oli&category=oli-mesin&available=1` | Admin, Mekanik, User | Cari + filter kategori/ketersediaan |
| GET | `/api/products/categories` | Admin, Mekanik, User | Kategori + jumlah produk |
| GET | `/api/products/:id` | Admin, Mekanik, User | Detail produk |
| POST | `/api/products` | Admin | Tambah produk + foto (`multipart`, field `photo`, maks 5 MB) |
| PUT | `/api/products/:id` | Admin | Ubah produk/ganti foto; `remove_image=true` untuk hapus foto |
| DELETE | `/api/products/:id` | Admin | Hapus produk + foto Cloudinary-nya |

`is_available` pada respons bernilai `true` hanya jika status produk aktif dan
`stock > 0`. Produk menyertakan `image_url` (secure URL Cloudinary) dan
`image_public_id`. Field `photo` tetap dikirim sebagai alias `image_url` agar
klien lama tidak rusak.

Foto contoh hasil migration masih memakai `/uploads/products/<nama>.png` sampai
admin menggantinya. Setelah itu, semua upload baru langsung masuk ke Cloudinary
folder `motofix/products` dan tidak disimpan permanen di server.

Katalog hanya informasi produk dan harga; tidak ada keranjang, checkout, atau
pembayaran.

## 7. Contoh Request & Response

### Register (pelanggan)

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "Andi Pelanggan",
  "email": "andi@motofix.local",
  "password": "rahasia123",
  "role": "user"
}
```

`role` opsional dan default `user`; `phone` atau field lain di luar skema tetap
menghasilkan `400`. Akun pelanggan otomatis mendapat profil `customers`.

`201 Created`

```json
{
  "success": true,
  "message": "Registrasi berhasil",
  "data": {
    "user": {
      "id": 9,
      "name": "Andi Pelanggan",
      "email": "andi@motofix.local",
      "role": "user",
      "created_at": "2026-11-25T00:03:52.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "customer": {
      "id": 5,
      "user_id": 9,
      "name": "Andi Pelanggan",
      "phone": null,
      "address": null,
      "created_at": "2026-11-25T00:03:52.000Z"
    }
  }
}
```

### Register (staf: admin/mekanik)

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "Budi Mekanik",
  "email": "budi@motofix.local",
  "password": "rahasia123",
  "role": "mekanik",
  "invite_code": "<STAFF_INVITE_CODE dari .env>"
}
```

`201 Created` dengan `data.user.role = "mekanik"` dan `customer: null` (akun staf
tidak punya profil pelanggan). Kode salah/kosong → `403`
`"Kode undangan staf salah"`. Bila `STAFF_INVITE_CODE` belum diisi → `403`
`"Pendaftaran akun staf belum diaktifkan..."`, sehingga publik tidak bisa
membuat akun admin/mekanik tanpa kode dari pemilik bengkel.

### Login

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "andi@motofix.local", "password": "rahasia123", "role": "user" }
```

`role` opsional (`admin` | `mekanik` | `user`) dan berasal dari pilihan
"Masuk sebagai" di aplikasi. Bila dikirim dan tidak cocok dengan role akun,
server menolak dengan `403` `"Akun ini terdaftar sebagai Admin. Pilih \"Admin\" untuk masuk."`
sehingga akun staf tidak bisa masuk lewat pintu pelanggan (dan sebaliknya).

`200 OK` → `{ "success": true, "message": "Login berhasil", "data": { "user": {...}, "token": "..." } }`

Kredensial salah → `401` `"Email atau password salah"`.

### Tambah pelanggan (admin)

```http
POST /api/customers
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Andi Wijaya",
  "phone": "081234567890",
  "address": "Jl. Merdeka No. 10"
}
```

`201 Created`

```json
{
  "success": true,
  "message": "Pelanggan berhasil ditambahkan",
  "data": {
    "id": 1,
    "name": "Andi Wijaya",
    "phone": "081234567890",
    "address": "Jl. Merdeka No. 10",
    "created_at": "2026-11-21T16:31:00.000Z",
    "vehicle_count": 0
  }
}
```

### Tambah kendaraan + foto (admin, multipart)

```http
POST /api/vehicles
Authorization: Bearer <token>
Content-Type: multipart/form-data

customer_id: 1
plate_number: B 1234 XYZ
brand: Honda
model: Beat
year: 2021
photo: <file .jpg/.jpeg/.png maks 2 MB>
```

`201 Created`

```json
{
  "success": true,
  "message": "Kendaraan berhasil ditambahkan",
  "data": {
    "id": 1,
    "customer_id": 1,
    "customer_name": "Andi Wijaya",
    "customer_phone": "081234567890",
    "plate_number": "B 1234 XYZ",
    "brand": "Honda",
    "model": "Beat",
    "year": 2021,
    "photo": "https://res.cloudinary.com/<cloud>/image/upload/v.../motofix/vehicles/abc123.png",
    "created_at": "2026-11-21T16:32:00.000Z"
  }
}
```

Foto kendaraan dan pesanan servis kini diunggah ke Cloudinary folder
`motofix/vehicles` dan `motofix/service-orders`. Respons `photo` berupa URL
`https://...`, sehingga dapat langsung dipakai Flutter di localhost maupun
Vercel. File seed lama (`/uploads/products/*.png`) tetap tersedia dari folder
`public/uploads/products/` di Vercel.

Anda juga bisa mengirim JSON tanpa file (tanpa `photo`).

### Buat pesanan servis (admin)

```http
POST /api/service-orders
Authorization: Bearer <token>
Content-Type: application/json

{
  "vehicle_id": 1,
  "mechanic_id": 2,
  "complaint": "Mesin berbunyi kasar dan tarikan lemah",
  "service_date": "2026-11-21",
  "cost": 0
}
```

`201 Created`

```json
{
  "success": true,
  "message": "Pesanan servis berhasil dibuat",
  "data": {
    "id": 1,
    "vehicle_id": 1,
    "plate_number": "B 1234 XYZ",
    "brand": "Honda",
    "model": "Beat",
    "year": 2021,
    "vehicle_photo": null,
    "customer_id": 1,
    "customer_name": "Andi Wijaya",
    "customer_phone": "081234567890",
    "mechanic_id": 2,
    "mechanic_name": "Budi Mekanik",
    "complaint": "Mesin berbunyi kasar dan tarikan lemah",
    "service_date": "2026-11-21",
    "status": "menunggu",
    "cost": 0,
    "photo": null,
    "created_at": "2026-11-21T16:33:00.000Z"
  }
}
```

### Mekanik memperbarui status + foto pekerjaan

```http
PATCH /api/service-orders/1/status
Authorization: Bearer <token mekanik>
Content-Type: multipart/form-data

status: dikerjakan
photo: <file hasil pekerjaan>
```

`200 OK` dengan data pesanan terbaru. Mekanik yang mengirim `cost` akan mendapat
`403`, dan mekanik tidak dapat mengakses pesanan milik mekanik lain (`403`).

Admin dapat mengubah status dan biaya sekaligus (JSON):

```http
PATCH /api/service-orders/1/status
Authorization: Bearer <token admin>
Content-Type: application/json

{ "status": "selesai", "cost": 150000 }
```

### Format error

```json
{
  "success": false,
  "message": "Validasi input gagal",
  "errors": [
    { "field": "name", "message": "Nama pelanggan minimal 2 karakter" }
  ]
}
```

## 8. Upload Gambar

### Foto kendaraan & pekerjaan servis

- Field file: **`photo`**.
- Format: JPG, JPEG, PNG (mime + ekstensi diperiksa).
- Ukuran maksimal: **2 MB**.
- File ditampung di memori, lalu diunggah ke Cloudinary oleh backend.
- Folder Cloudinary: `motofix/vehicles` dan `motofix/service-orders`.
- Database menyimpan URL `https://res.cloudinary.com/...` pada kolom `photo`.
- Foto lama otomatis dihapus dari Cloudinary saat diganti atau saat data dihapus.
- Tidak ada penulisan file ke disk server, sehingga aman di Vercel Function.

`POST /api/vehicles`, `PUT /api/vehicles/:id`, `POST /api/service-orders`,
`PUT /api/service-orders/:id`, dan `PATCH /api/service-orders/:id/status` menerima
`multipart/form-data`.

### Foto produk (Cloudinary)

- Field file: **`photo`** pada `POST/PUT /api/products`.
- Format: JPG, JPEG, PNG, WEBP. Tipe dideteksi dari **isi file** (magic bytes),
  bukan hanya nama atau MIME dari klien.
- Ukuran maksimal: **5 MB**.
- Disimpan di Cloudinary folder **`motofix/products`**.
- Database menyimpan `image_url` (`secure_url`) dan `image_public_id`.
- Tidak ada file foto produk baru yang disimpan permanen di disk backend.
- Ganti foto: upload baru → update database → hapus foto lama. Jika update
  database gagal, foto baru dibatalkan dan foto lama tetap aman.
- Hapus produk: data dihapus dari MySQL lalu foto Cloudinary dibersihkan,
  sehingga foto tidak hilang lebih dulu bila database gagal.
- `remove_image=true` menghapus foto tanpa mengunggah foto baru.

Contoh upload produk:

```bash
curl -X POST http://localhost:3000/api/products \
  -H "Authorization: Bearer <TOKEN_ADMIN>" \
  -F "category_id=1" \
  -F "name=Shell Advance AX7 1L" \
  -F "brand=Shell" \
  -F "price=65000" \
  -F "stock=10" \
  -F "is_available=true" \
  -F "photo=@/path/ke/foto-produk.webp"
```

Contoh respons (dipotong):

```json
{
  "success": true,
  "message": "Produk berhasil ditambahkan",
  "data": {
    "id": 21,
    "name": "Shell Advance AX7 1L",
    "image_url": "https://res.cloudinary.com/<cloud>/image/upload/v.../motofix/products/abc123.webp",
    "image_public_id": "motofix/products/abc123",
    "is_available": true
  }
}
```

Jika `CLOUDINARY_*` belum diisi, endpoint produk tetap bisa menambah produk tanpa
foto, tetapi upload foto mengembalikan `503` dengan pesan konfigurasi. Kredensial
Cloudinary tidak pernah dikembalikan dalam respons API.

## 9. Status Code

| Code | Makna |
| --- | --- |
| 200 | Berhasil (GET/PUT/PATCH/DELETE) |
| 201 | Data berhasil dibuat |
| 400 | Validasi gagal / file tidak valid / parameter salah |
| 401 | Token tidak ada, tidak valid, atau kedaluwarsa |
| 403 | Role tidak diizinkan / bukan pesanan milik mekanik |
| 404 | Data/endpoint tidak ditemukan |
| 409 | Duplikat (email atau nomor polisi) |
| 500 | Kesalahan server/database |
| 502 | Cloudinary gagal mengunggah/menghapus gambar |
| 503 | Konfigurasi Cloudinary belum lengkap |

## 10. Pengujian dengan Postman

1. Jalankan backend (`npm run dev`), pastikan `/api/health` mengembalikan `200`.
2. Buat Environment Postman dengan variabel:
   - `baseUrl` = `http://localhost:3000`
   - `token` = (kosongkan dulu)
3. **Login** — `POST {{baseUrl}}/api/auth/login` dengan body JSON admin.
4. Pada tab **Tests** request login, simpan token otomatis:

```js
const res = pm.response.json();
pm.environment.set('token', res.data.token);
```

5. Pada collection/folder, set **Authorization → Bearer Token** = `{{token}}`,
   atau tambahkan header `Authorization: Bearer {{token}}`.
6. Uji alur berikut:
   1. `GET /api/auth/mechanics` → ambil `id` mekanik.
   2. `POST /api/customers` → simpan `id`.
   3. `POST /api/vehicles` (form-data + file `photo`) → simpan `id`.
   4. `POST /api/service-orders` dengan `vehicle_id` dan `mechanic_id`.
   5. Login sebagai mekanik, lalu `GET /api/service-orders` (hanya pesanan miliknya).
   6. `PATCH /api/service-orders/:id/status` (form-data `status` + `photo`).
   7. Login admin, `PATCH` status menjadi `selesai` + `cost`.
   8. Uji `DELETE` berurutan: pesanan → kendaraan → pelanggan.
7. Uji keamanan: hapus header Authorization (`401`), pakai token mekanik untuk
   `POST /api/customers` (`403`), akses pesanan mekanik lain (`403`).

## 11. Integrasi Flutter

- **Android emulator**: gunakan `http://10.0.2.2:3000` (bukan `localhost`).
- **Flutter web/desktop**: `http://localhost:3000`.
- **Perangkat fisik**: gunakan IP LAN komputer, mis. `http://192.168.1.10:3000`,
  dan pastikan `CORS_ORIGIN` sesuai bila memakai Flutter web.
- Kirim header `Authorization: Bearer <token>` dan `Content-Type: application/json`
  (kecuali upload: biarkan `multipart` diatur oleh `http.MultipartRequest`).
- `service_date` menggunakan format `YYYY-MM-DD`; `cost` berupa angka.
- `image_url` produk bisa berupa URL Cloudinary absolut atau path seed lama
  `/uploads/...`; helper `ApiConfig.photoUrl` menangani keduanya.
- Simpan token di `shared_preferences`/`flutter_secure_storage`, dan tangani `401`
  dengan kembali ke halaman login.

## 12. Troubleshooting

| Masalah | Solusi |
| --- | --- |
| `Gagal terhubung ke MySQL` | Periksa service MySQL dan nilai `DB_*` di `.env` |
| `JWT_SECRET belum diatur` | Isi `JWT_SECRET` di `.env` |
| `Port 3000 sudah dipakai` | Hentikan proses lain atau ubah `PORT` |
| Upload kendaraan `400` | Pastikan field bernama `photo`, format JPG/JPEG/PNG, ukuran ≤ 2 MB |
| Upload produk `400` | Pastikan field `photo`, isi file JPG/JPEG/PNG/WEBP valid, ukuran ≤ 5 MB |
| Upload produk `503` | Isi `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` lalu restart backend |
| Upload produk `502` | Periksa kredensial/kuota Cloudinary dan koneksi internet server |
| `401` padahal sudah login | Token kedaluwarsa / header bukan `Bearer <token>` |
| `403` saat tambah data | Endpoint tersebut hanya untuk admin |
| Nomor polisi `409` | `plate_number` bersifat unik di database |

## Catatan Keamanan

- Semua query memakai parameterized query (`?`) melalui `mysql2`.
- Password di-hash bcrypt (10 salt rounds) dan tidak pernah dikirim ke response.
- Registrasi publik tidak dapat membuat akun admin maupun mekanik.
- Role diperiksa di server, bukan hanya di aplikasi Flutter.
- Role `user` dibatasi pada data miliknya sendiri (profil, kendaraan, pesanan).
- `.env` dikecualikan dari git; gunakan Environment Variables di Vercel.
- File upload pengguna tidak ditulis ke disk server; foto masuk ke Cloudinary.
- File seed `public/uploads/products/` disajikan oleh CDN Vercel.
- API secret Cloudinary hanya dibaca backend dan tidak pernah dikirim ke Flutter.
- Upload/hapus foto produk hanya untuk role admin; customer hanya membaca katalog.
- Gunakan HTTPS di production agar token dan file tidak dikirim lewat koneksi polos.
