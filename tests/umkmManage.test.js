const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.NODE_ENV = 'test';

const env = require('../src/config/env');
const app = require('../src/app');
const userRepository = require('../src/repositories/user.repository');
const umkmRepository = require('../src/repositories/umkm.repository');
const storageService = require('../src/services/storage.service');

const VALID_JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

const USER_1 = {
  id: '11111111-1111-4111-8111-111111111111',
  nama: 'Warga Satu',
  email: 'warga1@desa.id',
  role: 'user',
};

const USER_2 = {
  id: '22222222-2222-4222-8222-222222222222',
  nama: 'Warga Dua',
  email: 'warga2@desa.id',
  role: 'user',
};

const ADMIN_USER = {
  id: '99999999-9999-4999-8999-999999999999',
  nama: 'Admin Desa',
  email: 'admin@desa.id',
  role: 'admin',
};

const CATEGORY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const UMKM_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('UMKM Management APIs (User & Admin)', () => {
  const cleanups = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      const restore = cleanups.pop();
      restore();
    }
  });

  const mockMethod = (obj, methodName, impl) => {
    const original = obj[methodName];
    obj[methodName] = impl;
    cleanups.push(() => {
      obj[methodName] = original;
    });
  };

  const setupAuthUsers = () => {
    mockMethod(userRepository, 'findById', async (id) => {
      if (id === USER_1.id) return USER_1;
      if (id === USER_2.id) return USER_2;
      if (id === ADMIN_USER.id) return ADMIN_USER;
      return null;
    });
  };

  const tokenFor = (user) => jwt.sign({ id: user.id, role: user.role }, env.jwt.secret);

  it('POST /api/umkm (role user): auto-isi nama_pemilik dari akun, status Verifikasi, upload foto & GPS', async () => {
    setupAuthUsers();
    let createdPayload = null;

    mockMethod(umkmRepository, 'findByUserId', async () => null);
    mockMethod(storageService, 'saveUploadedImage', async () => '/uploads/umkm/foto-warung.jpg');
    mockMethod(umkmRepository, 'createUmkm', async (payload) => {
      createdPayload = payload;
      return {
        id: UMKM_ID,
        ...payload,
        kategori: 'Kuliner',
      };
    });

    const res = await request(app)
      .post('/api/umkm')
      .set('Authorization', `Bearer ${tokenFor(USER_1)}`)
      .field('category_id', CATEGORY_ID)
      .field('nama_usaha', 'Warung Soto Pohwates')
      .field('nama_pemilik', 'Nama Palsu Yang Harus Diabaikan')
      .field('deskripsi', 'Soto ayam kampung khas Dusun Pohwates')
      .field('nomor_wa', '081234567890')
      .field('dusun', 'Pohwates')
      .field('alamat_lengkap', 'RT 02 RW 01 Dusun Pohwates')
      .field('latitude', '-7.154321')
      .field('longitude', '112.123456')
      .attach('foto', VALID_JPEG_BUFFER, { filename: 'warung.jpg', contentType: 'image/jpeg' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(createdPayload.user_id, USER_1.id);
    assert.equal(createdPayload.nama_pemilik, USER_1.nama);
    assert.equal(createdPayload.status, 'Verifikasi');
    assert.equal(createdPayload.foto_url, '/uploads/umkm/foto-warung.jpg');
    assert.equal(createdPayload.latitude, -7.154321);
    assert.equal(createdPayload.longitude, 112.123456);
  });

  it('POST /api/umkm (role user): menolak pendaftaran ke-2 jika user sudah punya 1 UMKM (409)', async () => {
    setupAuthUsers();
    mockMethod(umkmRepository, 'findByUserId', async () => ({
      id: UMKM_ID,
      user_id: USER_1.id,
      nama_usaha: 'Usaha Lama',
    }));

    const res = await request(app)
      .post('/api/umkm')
      .set('Authorization', `Bearer ${tokenFor(USER_1)}`)
      .send({
        category_id: CATEGORY_ID,
        nama_usaha: 'Usaha Kedua',
        deskripsi: 'Deskripsi usaha kedua',
        nomor_wa: '081234567890',
        dusun: 'Kenting',
        alamat_lengkap: 'RT 01 RW 02 Dusun Kenting',
        latitude: -7.12,
        longitude: 112.12,
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'CONFLICT');
  });

  it('POST /api/umkm (role admin): terima nama_pemilik dari form, user_id null, status langsung Aktif', async () => {
    setupAuthUsers();
    let createdPayload = null;

    mockMethod(umkmRepository, 'createUmkm', async (payload) => {
      createdPayload = payload;
      return {
        id: UMKM_ID,
        ...payload,
      };
    });

    const res = await request(app)
      .post('/api/umkm')
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`)
      .send({
        category_id: CATEGORY_ID,
        nama_usaha: 'Keripik Tempe Wirosobo',
        nama_pemilik: 'Mbah Karto (Tanpa Akun)',
        deskripsi: 'Keripik tempe renyah produksi warga Wirosobo',
        nomor_wa: '081345678901',
        dusun: 'Wirosobo',
        alamat_lengkap: 'Dusun Wirosobo RT 03 RW 01',
        latitude: -7.21,
        longitude: 112.31,
      });

    assert.equal(res.status, 201);
    assert.equal(createdPayload.user_id, null);
    assert.equal(createdPayload.nama_pemilik, 'Mbah Karto (Tanpa Akun)');
    assert.equal(createdPayload.status, 'Aktif');
  });

  it('GET /api/umkm/me mengambil data UMKM khusus milik user yang sedang login', async () => {
    setupAuthUsers();
    mockMethod(umkmRepository, 'findByUserId', async (userId) => {
      if (userId === USER_1.id) {
        return {
          id: UMKM_ID,
          user_id: USER_1.id,
          nama_usaha: 'Warung Soto Pohwates',
          nama_pemilik: USER_1.nama,
          status: 'Verifikasi',
        };
      }
      return null;
    });

    const resUser1 = await request(app)
      .get('/api/umkm/me')
      .set('Authorization', `Bearer ${tokenFor(USER_1)}`);
    assert.equal(resUser1.status, 200);
    assert.equal(resUser1.body.data.id, UMKM_ID);
    assert.equal(resUser1.body.data.user_id, USER_1.id);

    const resUser2 = await request(app)
      .get('/api/umkm/me')
      .set('Authorization', `Bearer ${tokenFor(USER_2)}`);
    assert.equal(resUser2.status, 200);
    assert.equal(resUser2.body.data, null);
  });

  it('PUT /api/umkm/:id (role user): validasi kepemilikan, update data & dukung hapus/ganti foto lama', async () => {
    setupAuthUsers();
    let deletedPhotoPath = null;
    let updatedPayload = null;

    const existingUmkm = {
      id: UMKM_ID,
      user_id: USER_1.id,
      category_id: CATEGORY_ID,
      nama_usaha: 'Warung Lama',
      nama_pemilik: USER_1.nama,
      deskripsi: 'Deskripsi lama usaha',
      nomor_wa: '081234567890',
      dusun: 'Pohwates',
      alamat_lengkap: 'Alamat lama',
      latitude: -7.1,
      longitude: 112.1,
      foto_url: '/uploads/umkm/foto-lama.jpg',
      status: 'Verifikasi',
    };

    mockMethod(umkmRepository, 'findById', async (id) => (id === UMKM_ID ? { ...existingUmkm } : null));
    mockMethod(storageService, 'deleteLocalImageIfExists', async (url) => {
      deletedPhotoPath = url;
    });
    mockMethod(umkmRepository, 'updateUmkm', async (_id, payload) => {
      updatedPayload = payload;
      return { ...existingUmkm, ...payload };
    });

    // User 2 mencoba mengedit UMKM milik User 1 -> 403 Forbidden
    const forbiddenRes = await request(app)
      .put(`/api/umkm/${UMKM_ID}`)
      .set('Authorization', `Bearer ${tokenFor(USER_2)}`)
      .send({ nama_usaha: 'Bajak Usaha' });
    assert.equal(forbiddenRes.status, 403);

    // User 1 mengedit UMKM miliknya & menghapus foto lama (remove_foto: true)
    const okRes = await request(app)
      .put(`/api/umkm/${UMKM_ID}`)
      .set('Authorization', `Bearer ${tokenFor(USER_1)}`)
      .send({
        nama_usaha: 'Warung Baru Pohwates',
        nama_pemilik: 'Coba Ganti Pemilik',
        latitude: -7.199,
        longitude: 112.199,
        remove_foto: true,
      });

    assert.equal(okRes.status, 200);
    assert.equal(updatedPayload.nama_usaha, 'Warung Baru Pohwates');
    assert.equal(updatedPayload.nama_pemilik, USER_1.nama); // nama_pemilik tetap milik user
    assert.equal(updatedPayload.foto_url, null);
    assert.equal(deletedPhotoPath, '/uploads/umkm/foto-lama.jpg');
  });

  it('PUT /api/umkm/:id (role admin): bebas mengedit UMKM siapa saja termasuk mengubah nama_pemilik', async () => {
    setupAuthUsers();
    let updatedPayload = null;

    const existingUmkm = {
      id: UMKM_ID,
      user_id: USER_1.id,
      category_id: CATEGORY_ID,
      nama_usaha: 'Warung Warga',
      nama_pemilik: USER_1.nama,
      deskripsi: 'Deskripsi usaha warga',
      nomor_wa: '081234567890',
      dusun: 'Clingur',
      alamat_lengkap: 'Dusun Clingur',
      latitude: -7.1,
      longitude: 112.1,
      foto_url: null,
      status: 'Aktif',
    };

    mockMethod(umkmRepository, 'findById', async (id) => (id === UMKM_ID ? { ...existingUmkm } : null));
    mockMethod(umkmRepository, 'updateUmkm', async (_id, payload) => {
      updatedPayload = payload;
      return { ...existingUmkm, ...payload };
    });

    const res = await request(app)
      .put(`/api/umkm/${UMKM_ID}`)
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`)
      .send({
        nama_usaha: 'Warung Warga (Diedit Admin)',
        nama_pemilik: 'Pak Haji Baru',
      });

    assert.equal(res.status, 200);
    assert.equal(updatedPayload.nama_usaha, 'Warung Warga (Diedit Admin)');
    assert.equal(updatedPayload.nama_pemilik, 'Pak Haji Baru');
  });
});
