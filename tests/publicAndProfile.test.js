const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.NODE_ENV = 'test';

const env = require('../src/config/env');
const app = require('../src/app');
const { cache } = require('../src/utils/cache');
const statsRepository = require('../src/repositories/stats.repository');
const umkmRepository = require('../src/repositories/umkm.repository');
const messageRepository = require('../src/repositories/message.repository');
const userRepository = require('../src/repositories/user.repository');
const storageService = require('../src/services/storage.service');
const { invalidatePublicStatsCache } = require('../src/services/stats.service');

const VALID_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const SAMPLE_CATEGORY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SAMPLE_UMKM_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SAMPLE_USER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('Public & Profile APIs', () => {
  const cleanups = [];

  afterEach(() => {
    cache.clear();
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

  it('GET /api/stats/public mengembalikan statistik beranda dan menggunakan cache', async () => {
    let repoCallCount = 0;
    mockMethod(statsRepository, 'getPublicStats', async () => {
      repoCallCount += 1;
      return {
        total_umkm: 15,
        total_kategori: 5,
        total_kategori_aktif: 4,
      };
    });

    const firstRes = await request(app).get('/api/stats/public');
    assert.equal(firstRes.status, 200);
    assert.equal(firstRes.body.success, true);
    assert.equal(firstRes.body.data.total_umkm, 15);
    assert.equal(firstRes.body.data.total_kategori, 5);
    assert.equal(firstRes.body.data.cached, false);
    assert.match(firstRes.headers['cache-control'], /max-age=60/);

    const secondRes = await request(app).get('/api/stats/public');
    assert.equal(secondRes.status, 200);
    assert.equal(secondRes.body.data.cached, true);
    assert.equal(repoCallCount, 1);

    invalidatePublicStatsCache();
    const thirdRes = await request(app).get('/api/stats/public');
    assert.equal(thirdRes.body.data.cached, false);
    assert.equal(repoCallCount, 2);
  });

  it('GET /api/umkm mendukung search, filter kategori, filter dusun, dan pagination', async () => {
    let receivedFilters = null;

    mockMethod(umkmRepository, 'findActiveCatalog', async (filters) => {
      receivedFilters = filters;
      return {
        items: [
          {
            id: SAMPLE_UMKM_ID,
            nama_usaha: 'Bakso Pohwates',
            nama_pemilik: 'Pak Slamet',
            kategori: 'Kuliner',
            dusun: 'Pohwates',
            latitude: -7.123456,
            longitude: 111.987654,
            status: 'Aktif',
          },
        ],
        total: 1,
      };
    });

    const res = await request(app).get('/api/umkm').query({
      search: '<script>alert(1)</script>Bakso',
      category_id: SAMPLE_CATEGORY_ID,
      dusun: 'Pohwates',
      page: '1',
      limit: '6',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 1);
    assert.equal(typeof res.body.data[0].latitude, 'number');
    assert.equal(res.body.meta.total, 1);
    assert.equal(res.body.meta.limit, 6);
    assert.equal(receivedFilters.search, 'Bakso');
    assert.equal(receivedFilters.category_id, SAMPLE_CATEGORY_ID);
    assert.equal(receivedFilters.dusun, 'Pohwates');
  });

  it('GET /api/umkm menolak filter dusun yang tidak valid dengan 400', async () => {
    const res = await request(app).get('/api/umkm').query({ dusun: 'DusunFiktif' });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('GET /api/umkm/:id mengembalikan detail lengkap termasuk koordinat atau 404', async () => {
    mockMethod(umkmRepository, 'findActiveById', async (id) => {
      if (id !== SAMPLE_UMKM_ID) return null;
      return {
        id: SAMPLE_UMKM_ID,
        nama_usaha: 'Batik Clingur',
        nama_pemilik: 'Ibu Sari',
        kategori: 'Kerajinan',
        nomor_wa: '081234567890',
        alamat_lengkap: 'Jl. Raya Clingur No. 12',
        latitude: -7.2345,
        longitude: 111.8765,
        status: 'Aktif',
      };
    });

    const okRes = await request(app).get(`/api/umkm/${SAMPLE_UMKM_ID}`);
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.data.nama_pemilik, 'Ibu Sari');
    assert.equal(okRes.body.data.kategori, 'Kerajinan');
    assert.equal(okRes.body.data.nomor_wa, '081234567890');
    assert.equal(okRes.body.data.alamat_lengkap, 'Jl. Raya Clingur No. 12');
    assert.equal(okRes.body.data.latitude, -7.2345);
    assert.equal(okRes.body.data.longitude, 111.8765);

    const notFoundRes = await request(app).get(`/api/umkm/${SAMPLE_CATEGORY_ID}`);
    assert.equal(notFoundRes.status, 404);

    const badIdRes = await request(app).get('/api/umkm/bukan-uuid');
    assert.equal(badIdRes.status, 400);
  });

  it('POST /api/messages menyimpan pesan kontak dan membersihkan XSS', async () => {
    let savedPayload = null;
    mockMethod(messageRepository, 'createMessage', async (payload) => {
      savedPayload = payload;
      return {
        id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        ...payload,
        is_archived: false,
        created_at: new Date().toISOString(),
      };
    });

    const res = await request(app)
      .post('/api/messages')
      .send({
        nama: 'Siti Aminah',
        email: 'Siti@Example.com',
        pesan: '<script>alert(1)</script>Halo, bagaimana cara mendaftarkan UMKM?',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(savedPayload.email, 'siti@example.com');
    assert.equal(savedPayload.pesan, 'Halo, bagaimana cara mendaftarkan UMKM?');
  });

  it('GET & PUT /api/users/profile mengambil dan memperbarui profil beserta upload foto PNG', async () => {
    const currentUser = {
      id: SAMPLE_USER_ID,
      nama: 'Budi Lama',
      no_telepon: '081111111111',
      email: 'budi@example.com',
      role: 'user',
      avatar_url: '/uploads/avatars/old-avatar.png',
    };

    let deletedOldUrl = null;
    mockMethod(userRepository, 'findById', async (id) => (id === SAMPLE_USER_ID ? { ...currentUser } : null));
    mockMethod(userRepository, 'findByEmailExcludingId', async () => null);
    mockMethod(storageService, 'saveUploadedImage', async () => '/uploads/avatars/new-avatar.png');
    mockMethod(storageService, 'deleteLocalImageIfExists', async (url) => {
      deletedOldUrl = url;
    });
    mockMethod(userRepository, 'updateProfile', async (_id, data) => ({
      ...currentUser,
      nama: data.nama ?? currentUser.nama,
      no_telepon: data.no_telepon ?? currentUser.no_telepon,
      email: data.email ?? currentUser.email,
      avatar_url: data.avatar_url ?? currentUser.avatar_url,
    }));

    const token = jwt.sign({ id: SAMPLE_USER_ID, role: 'user' }, env.jwt.secret);

    // Tanpa token -> 401
    const unauthRes = await request(app).get('/api/users/profile');
    assert.equal(unauthRes.status, 401);

    // GET profile -> 200
    const getRes = await request(app)
      .get('/api/users/profile')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.nama, 'Budi Lama');

    // PUT profile dengan multipart form-data + avatar PNG
    const putRes = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .field('nama', '<b>Budi Baru</b>')
      .field('no_telepon', '081234567899')
      .field('email', 'BudiBaru@Example.com')
      .attach('avatar', VALID_PNG_BUFFER, { filename: 'avatar.png', contentType: 'image/png' });

    assert.equal(putRes.status, 200);
    assert.equal(putRes.body.success, true);
    assert.equal(putRes.body.data.nama, 'Budi Baru');
    assert.equal(putRes.body.data.email, 'budibaru@example.com');
    assert.equal(putRes.body.data.avatar_url, '/uploads/avatars/new-avatar.png');
    assert.equal(deletedOldUrl, '/uploads/avatars/old-avatar.png');
  });

  it('PUT /api/users/profile menolak email yang sudah dipakai akun lain dengan 409', async () => {
    mockMethod(userRepository, 'findById', async () => ({
      id: SAMPLE_USER_ID,
      nama: 'Budi',
      no_telepon: '081111111111',
      email: 'budi@example.com',
      role: 'user',
      avatar_url: null,
    }));
    mockMethod(userRepository, 'findByEmailExcludingId', async () => ({
      id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      email: 'dipakai@example.com',
    }));

    const token = jwt.sign({ id: SAMPLE_USER_ID, role: 'user' }, env.jwt.secret);

    const res = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'dipakai@example.com' });

    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'CONFLICT');
  });
});
