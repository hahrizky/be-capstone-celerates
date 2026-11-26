const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.NODE_ENV = 'test';

const env = require('../src/config/env');
const app = require('../src/app');
const userRepository = require('../src/repositories/user.repository');
const { authenticate, authorize } = require('../src/middlewares/auth.middleware');
const { errorHandler } = require('../src/middlewares/error.middleware');

describe('Auth & Authorization API', () => {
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

  it('POST /api/auth/register menyimpan user dengan password hash bcrypt & role paksa user', async () => {
    let insertedPayload = null;

    mockMethod(userRepository, 'findByEmail', async () => null);
    mockMethod(userRepository, 'createUser', async (payload) => {
      insertedPayload = payload;
      return {
        id: '11111111-1111-4111-8111-111111111111',
        nama: payload.nama,
        no_telepon: payload.no_telepon,
        email: payload.email,
        role: payload.role,
        avatar_url: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        nama: 'Budi Santoso',
        no_telepon: '081234567890',
        email: 'Budi@Example.com',
        password: 'PasswordKuat123!',
        role: 'admin',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, 'budi@example.com');
    assert.equal(res.body.data.user.role, 'user');
    assert.equal(res.body.data.user.password_hash, undefined);

    assert.ok(insertedPayload.password_hash);
    assert.notEqual(insertedPayload.password_hash, 'PasswordKuat123!');
    const isHashValid = await bcrypt.compare('PasswordKuat123!', insertedPayload.password_hash);
    assert.equal(isHashValid, true);
  });

  it('POST /api/auth/register menolak email duplikat dengan 409', async () => {
    mockMethod(userRepository, 'findByEmail', async (email) => ({
      id: '11111111-1111-4111-8111-111111111111',
      email,
    }));

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        nama: 'Budi Santoso',
        no_telepon: '081234567890',
        email: 'budi@example.com',
        password: 'PasswordKuat123!',
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'CONFLICT');
  });

  it('POST /api/auth/register menolak input tidak valid dengan 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        nama: 'B',
        no_telepon: 'abc',
        email: 'tidak-valid',
        password: '123',
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(Array.isArray(res.body.details));
  });

  it('POST /api/auth/login memverifikasi password dan mengembalikan JWT token, user & role', async () => {
    const passwordHash = await bcrypt.hash('Rahasia123!', 10);

    mockMethod(userRepository, 'findByEmail', async () => ({
      id: '22222222-2222-4222-8222-222222222222',
      nama: 'Admin Desa',
      no_telepon: '081299998888',
      email: 'admin@desa.id',
      password_hash: passwordHash,
      role: 'admin',
      avatar_url: null,
    }));

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@desa.id',
        password: 'Rahasia123!',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.role, 'admin');
    assert.equal(res.body.data.user.role, 'admin');
    assert.equal(res.body.data.user.password_hash, undefined);

    const decoded = jwt.verify(res.body.data.token, env.jwt.secret);
    assert.equal(decoded.id, '22222222-2222-4222-8222-222222222222');
    assert.equal(decoded.role, 'admin');
  });

  it('POST /api/auth/login menolak password salah dengan 401', async () => {
    const passwordHash = await bcrypt.hash('Rahasia123!', 10);

    mockMethod(userRepository, 'findByEmail', async () => ({
      id: '22222222-2222-4222-8222-222222222222',
      email: 'admin@desa.id',
      password_hash: passwordHash,
      role: 'admin',
    }));

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@desa.id',
        password: 'SalahPassword',
      });

    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'UNAUTHORIZED');
  });

  it('Middleware authenticate & authorize membatasi akses berdasarkan JWT dan role', async () => {
    const roleApp = express();
    roleApp.get('/admin-only', authenticate, authorize('admin'), (req, res) => {
      res.json({ ok: true, role: req.user.role });
    });
    roleApp.get('/user-or-admin', authenticate, authorize('user', 'admin'), (req, res) => {
      res.json({ ok: true, role: req.user.role });
    });
    roleApp.use(errorHandler);

    const userRecord = {
      id: '33333333-3333-4333-8333-333333333333',
      nama: 'Warga',
      email: 'warga@desa.id',
      role: 'user',
    };
    const adminRecord = {
      id: '44444444-4444-4444-8444-444444444444',
      nama: 'Admin',
      email: 'admin@desa.id',
      role: 'admin',
    };

    mockMethod(userRepository, 'findById', async (id) => {
      if (id === userRecord.id) return userRecord;
      if (id === adminRecord.id) return adminRecord;
      return null;
    });

    const userToken = jwt.sign({ id: userRecord.id, role: 'user' }, env.jwt.secret);
    const adminToken = jwt.sign({ id: adminRecord.id, role: 'admin' }, env.jwt.secret);

    // Tanpa token -> 401
    const noTokenRes = await request(roleApp).get('/admin-only');
    assert.equal(noTokenRes.status, 401);

    // Token tidak valid -> 401
    const badTokenRes = await request(roleApp)
      .get('/admin-only')
      .set('Authorization', 'Bearer token-palsu');
    assert.equal(badTokenRes.status, 401);

    // Role user akses endpoint admin -> 403
    const forbiddenRes = await request(roleApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(forbiddenRes.status, 403);
    assert.equal(forbiddenRes.body.code, 'FORBIDDEN');

    // Role admin akses endpoint admin -> 200
    const adminRes = await request(roleApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.role, 'admin');

    // Role user & admin akses endpoint bersama -> 200
    const bothUserRes = await request(roleApp)
      .get('/user-or-admin')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(bothUserRes.status, 200);

    // Endpoint /api/auth/me -> 200
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'warga@desa.id');
  });
});
