const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.NODE_ENV = 'test';

const env = require('../src/config/env');
const app = require('../src/app');
const userRepository = require('../src/repositories/user.repository');
const statsRepository = require('../src/repositories/stats.repository');
const umkmRepository = require('../src/repositories/umkm.repository');
const messageRepository = require('../src/repositories/message.repository');
const categoryRepository = require('../src/repositories/category.repository');
const storageService = require('../src/services/storage.service');

const REGULAR_USER = {
  id: '11111111-1111-4111-8111-111111111111',
  nama: 'Warga Biasa',
  email: 'warga@desa.id',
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
const MESSAGE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('Admin Dashboard & Categories APIs', () => {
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
      if (id === REGULAR_USER.id) return REGULAR_USER;
      if (id === ADMIN_USER.id) return ADMIN_USER;
      return null;
    });
  };

  const tokenFor = (user) => jwt.sign({ id: user.id, role: user.role }, env.jwt.secret);

  it('GET /api/admin/stats mengembalikan 4 metrik utama untuk admin dan menolak role user (403)', async () => {
    setupAuthUsers();
    mockMethod(statsRepository, 'getAdminStats', async () => ({
      total_umkm: 25,
      total_umkm_aktif: 20,
      menunggu_verifikasi: 5,
      kategori_terpopuler: {
        id: CATEGORY_ID,
        nama: 'Kuliner',
        jumlah_umkm: 12,
      },
      pesan_masuk: 3,
      total_pesan: 8,
    }));

    const userRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${tokenFor(REGULAR_USER)}`);
    assert.equal(userRes.status, 403);

    const adminRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.data.total_umkm, 25);
    assert.equal(adminRes.body.data.menunggu_verifikasi, 5);
    assert.equal(adminRes.body.data.kategori_terpopuler.nama, 'Kuliner');
    assert.equal(adminRes.body.data.pesan_masuk, 3);
  });

  it('GET /api/admin/umkm mengambil semua UMKM dengan search, filter status, dan pagination', async () => {
    setupAuthUsers();
    let receivedFilters = null;

    mockMethod(umkmRepository, 'findAdminCatalog', async (filters) => {
      receivedFilters = filters;
      return {
        items: [
          {
            id: UMKM_ID,
            nama_usaha: 'Warung Verifikasi',
            status: 'Verifikasi',
          },
        ],
        total: 1,
      };
    });

    const res = await request(app)
      .get('/api/admin/umkm')
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`)
      .query({
        search: 'Warung',
        status: 'Verifikasi',
        page: '1',
        limit: '10',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.meta.total, 1);
    assert.equal(receivedFilters.search, 'Warung');
    assert.equal(receivedFilters.status, 'Verifikasi');
  });

  it('PATCH /api/admin/umkm/:id/verify & DELETE /api/admin/umkm/:id memverifikasi dan menghapus UMKM', async () => {
    setupAuthUsers();
    let deletedFile = null;

    mockMethod(umkmRepository, 'findById', async (id) =>
      id === UMKM_ID
        ? {
            id: UMKM_ID,
            nama_usaha: 'Warung Baru',
            status: 'Verifikasi',
          }
        : null
    );
    mockMethod(umkmRepository, 'updateStatus', async (id, status) => ({
      id,
      nama_usaha: 'Warung Baru',
      status,
    }));
    mockMethod(umkmRepository, 'deleteById', async (id) =>
      id === UMKM_ID
        ? {
            id: UMKM_ID,
            foto_url: '/uploads/umkm/hapus.jpg',
            status: 'Aktif',
          }
        : null
    );
    mockMethod(storageService, 'deleteLocalImageIfExists', async (url) => {
      deletedFile = url;
    });

    const verifyRes = await request(app)
      .patch(`/api/admin/umkm/${UMKM_ID}/verify`)
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`);
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.status, 'Aktif');

    const deleteRes = await request(app)
      .delete(`/api/admin/umkm/${UMKM_ID}`)
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`);
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.data.id, UMKM_ID);
    assert.equal(deletedFile, '/uploads/umkm/hapus.jpg');
  });

  it('GET /api/admin/messages & PATCH /api/admin/messages/:id/archive mengelola pesan masuk', async () => {
    setupAuthUsers();
    mockMethod(messageRepository, 'findAllMessages', async (filters) => ({
      items: [
        {
          id: MESSAGE_ID,
          nama: 'Pengunjung',
          email: 'tamu@desa.id',
          pesan: 'Mohon info pendaftaran UMKM',
          is_archived: Boolean(filters.is_archived),
        },
      ],
      total: 1,
    }));
    mockMethod(messageRepository, 'updateArchiveStatus', async (id, isArchived) =>
      id === MESSAGE_ID
        ? {
            id: MESSAGE_ID,
            nama: 'Pengunjung',
            is_archived: isArchived,
          }
        : null
    );

    const listRes = await request(app)
      .get('/api/admin/messages')
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`)
      .query({ is_archived: 'false', page: '1', limit: '5' });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.length, 1);
    assert.equal(listRes.body.meta.limit, 5);

    const archiveRes = await request(app)
      .patch(`/api/admin/messages/${MESSAGE_ID}/archive`)
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`);
    assert.equal(archiveRes.status, 200);
    assert.equal(archiveRes.body.data.is_archived, true);
  });

  it('CRUD /api/categories mendukung pencarian, pagination, dan proteksi hapus kategori terpakai', async () => {
    setupAuthUsers();
    mockMethod(categoryRepository, 'findAllCategories', async (filters) => ({
      items: [
        {
          id: CATEGORY_ID,
          nama: filters.search || 'Kuliner',
          jumlah_umkm: 3,
        },
      ],
      total: 1,
    }));
    mockMethod(categoryRepository, 'findByName', async () => null);
    mockMethod(categoryRepository, 'createCategory', async ({ nama }) => ({
      id: CATEGORY_ID,
      nama,
      created_at: new Date().toISOString(),
    }));
    mockMethod(categoryRepository, 'findById', async (id) =>
      id === CATEGORY_ID ? { id: CATEGORY_ID, nama: 'Kuliner' } : null
    );
    mockMethod(categoryRepository, 'updateCategory', async (id, { nama }) => ({
      id,
      nama,
    }));

    // GET publik dengan search & pagination
    const getRes = await request(app)
      .get('/api/categories')
      .query({ search: 'Kuliner', page: '1', limit: '10' });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data[0].nama, 'Kuliner');
    assert.equal(getRes.body.meta.total, 1);

    // POST kategori oleh user biasa -> 403
    const forbiddenPost = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenFor(REGULAR_USER)}`)
      .send({ nama: 'Kerajinan' });
    assert.equal(forbiddenPost.status, 403);

    // POST kategori oleh admin -> 201
    const createRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`)
      .send({ nama: 'Kerajinan' });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.nama, 'Kerajinan');

    // PUT kategori oleh admin -> 200
    const updateRes = await request(app)
      .put(`/api/categories/${CATEGORY_ID}`)
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`)
      .send({ nama: 'Kuliner & Minuman' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.nama, 'Kuliner & Minuman');

    // DELETE kategori yang masih digunakan UMKM -> 400
    mockMethod(categoryRepository, 'countUmkmByCategoryId', async () => 4);
    const blockedDelete = await request(app)
      .delete(`/api/categories/${CATEGORY_ID}`)
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`);
    assert.equal(blockedDelete.status, 400);

    // DELETE kategori yang sudah kosong -> 200
    mockMethod(categoryRepository, 'countUmkmByCategoryId', async () => 0);
    mockMethod(categoryRepository, 'deleteById', async (id) => ({ id, nama: 'Kuliner' }));
    const okDelete = await request(app)
      .delete(`/api/categories/${CATEGORY_ID}`)
      .set('Authorization', `Bearer ${tokenFor(ADMIN_USER)}`);
    assert.equal(okDelete.status, 200);
  });
});
