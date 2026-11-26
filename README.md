# Backend REST API — Sistem Informasi & Peta UMKM Desa

Backend REST API untuk aplikasi katalog dan pemetaan geografis (Leaflet) UMKM Desa menggunakan **Node.js**, **Express.js**, dan **PostgreSQL** dengan arsitektur monolitik modular (`routes`, `controllers`, `services`, `repositories`, `middlewares`, `validators`).

---

## 1. Tech Stack & Fitur Keamanan
- **Runtime & Framework:** Node.js + Express.js
- **Database:** PostgreSQL (`pg` connection pool, parameterized queries)
- **Autentikasi & Otorisasi:** JWT (`Bearer Token`) + `bcrypt` password hashing + Role-Based Access Control (`user` & `admin`)
- **Upload Gambar:** Multer (`memoryStorage`, validasi ekstensi, MIME type, & *magic bytes* khusus **JPG/PNG** maks **5MB**)
- **Keamanan:** CORS allowlist, Helmet security headers, Rate Limiting, validasi input **Zod**, sanitasi anti-XSS & anti-prototype pollution, serta proteksi SQL Injection.

---

## 2. Cara Menjalankan di Lokal (Untuk Tim Frontend & Backend)

### A. Instalasi Dependensi
```bash
npm install
```

### B. Setup Database PostgreSQL
1. Buat database baru di PostgreSQL (misalnya `umkm_desa`).
2. Jalankan file skema SQL berikut melalui **pgAdmin 4 Query Tool** atau `psql`:
   - `database/schema.sql`

### C. Konfigurasi `.env`
Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial PostgreSQL lokal Anda:
```env
NODE_ENV=development
PORT=5000
API_PREFIX=/api

DATABASE_URL=postgresql://postgres:PASSWORD_ANDA@localhost:5432/umkm_desa
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
JWT_SECRET=ganti_dengan_secret_minimal_32_karakter
JWT_EXPIRES_IN=7d
```

### D. Menjalankan Server
```bash
# Mode development (nodemon)
npm run dev

# Mode production
npm start

# Menjalankan automated tests
npm test
```
Base URL lokal: **`http://localhost:5000/api`**
File upload lokal dapat diakses pada: **`http://localhost:5000/uploads/...`**

---

## 3. Panduan Integrasi Frontend (Axios, JWT & FormData)

### A. Konfigurasi Axios Instance & Interceptor
```js
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
```

### B. Format Standar Response API
- **Sukses (`200` / `201`):**
  ```json
  {
    "success": true,
    "message": "Pesan sukses",
    "data": {},
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "totalPages": 3,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
  ```
- **Error (`400` / `401` / `403` / `404` / `409` / `413` / `500`):**
  ```json
  {
    "success": false,
    "code": "BAD_REQUEST",
    "message": "Validasi input gagal",
    "details": [
      { "field": "email", "message": "Format email tidak valid" }
    ]
  }
  ```

---

## 4. Dokumentasi Endpoint REST API

### A. Health Check
| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Publik | Cek status server & koneksi PostgreSQL |

---

### B. Autentikasi & Otorisasi (`/api/auth`)
| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | Registrasi akun warga (`role` otomatis `user`) |
| `POST` | `/api/auth/login` | Publik | Login & dapatkan JWT `token`, `user`, dan `role` |
| `GET` | `/api/auth/me` | `user` / `admin` | Ambil data user yang sedang login dari token JWT |

**Contoh Body `POST /api/auth/register`:**
```json
{
  "nama": "Budi Santoso",
  "no_telepon": "081234567890",
  "email": "budi@example.com",
  "password": "Password123"
}
```
*(Catatan: `no_telepon` boleh diisi nomor 8–20 digit atau `null`).*

**Contoh Body `POST /api/auth/login`:**
```json
{
  "email": "budi@example.com",
  "password": "Password123"
}
```

---

### C. Fitur Publik (`/api/stats`, `/api/umkm`, `/api/messages`, `/api/categories`)
| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/stats/public` | Publik | Statistik beranda (`total_umkm`, `total_kategori`, `total_kategori_aktif`) dengan caching 60 detik |
| `GET` | `/api/categories` | Publik | Daftar kategori (`?search=&page=1&limit=20`) beserta `jumlah_umkm` |
| `GET` | `/api/categories/:id` | Publik | Detail kategori berdasarkan UUID |
| `GET` | `/api/umkm` | Publik | Katalog UMKM berstatus **`Aktif`** (`?search=&category_id=&dusun=&page=1&limit=10`) |
| `GET` | `/api/umkm/:id` | Publik | Detail lengkap UMKM berstatus **`Aktif`** beserta koordinat `latitude` & `longitude` (number) |
| `POST` | `/api/messages` | Publik | Kirim pesan dari form Hubungi Kami (`nama`, `email`, `pesan`) |

**Query Parameter `GET /api/umkm`:**
- `search` *(opsional)*: cari berdasarkan `nama_usaha` atau `nama_pemilik`
- `category_id` *(opsional)*: UUID kategori
- `dusun` *(opsional)*: `Pohwates` | `Kenting` | `Clingur` | `Wirosobo`
- `page` *(default: `1`)*, `limit` *(default: `10`, maks `100`)*
- `sortBy` *(default: `created_at` | `nama_usaha`)*, `sortOrder` *(`asc` | `desc`)*

**Contoh Body `POST /api/messages`:**
```json
{
  "nama": "Siti Aminah",
  "email": "siti@example.com",
  "pesan": "Halo, bagaimana prosedur pendaftaran UMKM warga?"
}
```

---

### D. Profil Pengguna (`/api/users`)
| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/profile` | `user` / `admin` | Ambil profil saya |
| `PUT` | `/api/users/profile` | `user` / `admin` | Perbarui `nama`, `no_telepon`, `email`, dan upload foto profil (`avatar` atau `foto`) |

**Keterangan `PUT /api/users/profile`:**
- Bisa dikirim sebagai `multipart/form-data` (untuk upload foto profil JPG/PNG maks 5MB pada field **`avatar`** atau **`foto`**) maupun `application/json`.

---

### E. Kelola UMKM (`/api/umkm`)
| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/umkm/me` | `user` / `admin` | Ambil UMKM milik user yang sedang login (`data: null` jika belum punya) |
| `POST` | `/api/umkm` | `user` / `admin` | Daftar/tambah UMKM baru (JSON atau `multipart/form-data`) |
| `PUT` | `/api/umkm/:id` | `user` / `admin` | Edit UMKM (JSON atau `multipart/form-data`) |

**Aturan Bisnis `POST /api/umkm`:**
- **Jika login sebagai `user`:**
  - Maksimal **1 UMKM per akun** (jika sudah punya, akan mengembalikan `409 CONFLICT`).
  - `nama_pemilik` otomatis diisi dari nama akun yang login.
  - `status` awal otomatis **`Verifikasi`**.
- **Jika login sebagai `admin`:**
  - Wajib mengisi `nama_pemilik` di form (`user_id` boleh `null` untuk input usaha warga tanpa akun).
  - Boleh menambah lebih dari 1 UMKM, dan `status` langsung **`Aktif`**.

**Field `POST /api/umkm` & `PUT /api/umkm/:id` (`multipart/form-data`):**
- `category_id` *(UUID, wajib saat POST)*
- `nama_usaha` *(string)*
- `nama_pemilik` *(string, wajib jika Admin)*
- `deskripsi` *(string)*
- `nomor_wa` *(string, 8–20 digit)*
- `dusun` *(`Pohwates` | `Kenting` | `Clingur` | `Wirosobo`)*
- `alamat_lengkap` *(string)*
- `latitude` *(number, `-90` s/d `90`)*
- `longitude` *(number, `-180` s/d `180`)*
- `foto` *(file gambar JPG/PNG maks 5MB; mendukung juga nama field `foto_usaha` atau `image`)*
- `remove_foto` *(boolean `'true'` pada `PUT /api/umkm/:id` jika ingin menghapus foto lama tanpa mengunggah foto baru)*

---

### F. Dashboard Admin & Kelola Kategori (`/api/admin` & `/api/categories`)
Seluruh endpoint di bawah ini wajib menyertakan token JWT dengan **`role: "admin"`**:

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | `admin` | 4 metrik utama: `total_umkm`, `menunggu_verifikasi`, `kategori_terpopuler`, `pesan_masuk` |
| `GET` | `/api/admin/umkm` | `admin` | Daftar semua UMKM (`?search=&status=Verifikasi\|Aktif&category_id=&dusun=&page=1&limit=10`) |
| `PATCH` | `/api/admin/umkm/:id/verify` | `admin` | Verifikasi UMKM menjadi berstatus **`Aktif`** |
| `DELETE` | `/api/admin/umkm/:id` | `admin` | Hapus data UMKM beserta file fotonya |
| `GET` | `/api/admin/messages` | `admin` | Daftar pesan masuk (`?search=&is_archived=false\|true&page=1&limit=10`) |
| `PATCH` | `/api/admin/messages/:id/archive` | `admin` | Arsipkan pesan masuk (`is_archived = true`) |
| `POST` | `/api/categories` | `admin` | Tambah kategori baru (`{ "nama": "Kuliner" }`) |
| `PUT` | `/api/categories/:id` | `admin` | Ubah nama kategori (`{ "nama": "Kerajinan Tangan" }`) |
| `DELETE` | `/api/categories/:id` | `admin` | Hapus kategori (ditolak `400` jika masih dipakai oleh UMKM) |
