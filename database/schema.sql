-- =============================================================================
-- Skema Database PostgreSQL - Sistem Informasi & Peta UMKM Desa
-- Kompatibel dengan PostgreSQL 13+ (gen_random_uuid() built-in)
-- =============================================================================

-- Function helper untuk memperbarui kolom updated_at secara otomatis
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 1. Tabel users
-- Menyimpan akun pengguna (warga/pemilik UMKM) dan admin.
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama VARCHAR(120) NOT NULL,
  no_telepon VARCHAR(20),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'user'
    CONSTRAINT chk_users_role CHECK (role IN ('user', 'admin')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_users_email UNIQUE (email)
);

-- Indexing untuk tabel users
-- uq_users_email otomatis membuat unique index pada email untuk login cepat
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- 2. Tabel categories
-- Menyimpan kategori usaha UMKM (contoh: Kuliner, Kerajinan, Pertanian, Jasa).
-- =============================================================================
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_categories_nama UNIQUE (nama)
);

-- Indexing untuk tabel categories
CREATE INDEX IF NOT EXISTS idx_categories_created_at ON categories (created_at DESC);

-- =============================================================================
-- 3. Tabel umkm
-- Menyimpan profil dan koordinat geografis UMKM untuk katalog & peta Leaflet.
-- Catatan relasi:
-- - user_id bersifat NULLABLE agar Admin dapat menginput UMKM warga tanpa akun.
--   Jika akun user dihapus, data UMKM tetap tersimpan (ON DELETE SET NULL).
-- - category_id wajib ada dan dilindungi ON DELETE RESTRICT agar kategori yang
--   masih dipakai UMKM tidak terhapus secara tidak sengaja.
-- =============================================================================
CREATE TABLE IF NOT EXISTS umkm (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL
    CONSTRAINT fk_umkm_user REFERENCES users (id) ON DELETE SET NULL,
  category_id UUID NOT NULL
    CONSTRAINT fk_umkm_category REFERENCES categories (id) ON DELETE RESTRICT,
  nama_usaha VARCHAR(150) NOT NULL,
  nama_pemilik VARCHAR(120) NOT NULL,
  deskripsi TEXT NOT NULL,
  nomor_wa VARCHAR(20) NOT NULL,
  dusun VARCHAR(20) NOT NULL
    CONSTRAINT chk_umkm_dusun CHECK (dusun IN ('Pohwates', 'Kenting', 'Clingur', 'Wirosobo')),
  alamat_lengkap TEXT NOT NULL,
  latitude NUMERIC(10, 8) NOT NULL
    CONSTRAINT chk_umkm_latitude CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(11, 8) NOT NULL
    CONSTRAINT chk_umkm_longitude CHECK (longitude BETWEEN -180 AND 180),
  foto_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'Verifikasi'
    CONSTRAINT chk_umkm_status CHECK (status IN ('Verifikasi', 'Aktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexing untuk tabel umkm
-- Partial index untuk relasi user_id (hanya baris yang punya akun)
CREATE INDEX IF NOT EXISTS idx_umkm_user_id
  ON umkm (user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_umkm_category_id ON umkm (category_id);
CREATE INDEX IF NOT EXISTS idx_umkm_status ON umkm (status);
CREATE INDEX IF NOT EXISTS idx_umkm_dusun ON umkm (dusun);

-- Composite index untuk filter utama katalog & peta publik (status + dusun + kategori)
CREATE INDEX IF NOT EXISTS idx_umkm_status_dusun_category
  ON umkm (status, dusun, category_id);

-- Composite index untuk query bounding-box koordinat peta Leaflet
CREATE INDEX IF NOT EXISTS idx_umkm_coordinates
  ON umkm (latitude, longitude);

-- Full-text search index untuk pencarian nama usaha, pemilik, dan deskripsi
CREATE INDEX IF NOT EXISTS idx_umkm_fulltext_search
  ON umkm USING GIN (
    to_tsvector(
      'simple',
      COALESCE(nama_usaha, '') || ' ' ||
      COALESCE(nama_pemilik, '') || ' ' ||
      COALESCE(deskripsi, '')
    )
  );

DROP TRIGGER IF EXISTS trg_umkm_updated_at ON umkm;
CREATE TRIGGER trg_umkm_updated_at
  BEFORE UPDATE ON umkm
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- 4. Tabel contact_messages
-- Menyimpan pesan masuk dari form kontak pengunjung website.
-- =============================================================================
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  pesan TEXT NOT NULL,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexing untuk tabel contact_messages
-- Composite index untuk dashboard admin: filter arsip & urutkan pesan terbaru
CREATE INDEX IF NOT EXISTS idx_contact_messages_archived_created
  ON contact_messages (is_archived, created_at DESC);
