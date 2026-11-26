const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const request = require('supertest');

process.env.NODE_ENV = 'test';

const app = require('../src/app');
const validate = require('../src/middlewares/validate.middleware');
const { sanitizeInput } = require('../src/middlewares/security.middleware');
const { uploadSingleImage } = require('../src/middlewares/upload.middleware');
const { errorHandler } = require('../src/middlewares/error.middleware');
const { sanitizeSortColumn, sanitizeSortOrder } = require('../src/repositories/base.repository');
const { contactMessageCreateSchema } = require('../src/validators/common.validator');

// Header minimal valid JPEG & PNG
const VALID_JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const VALID_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

describe('Backend Foundation & Security Tests', () => {
  it('GET / mengembalikan metadata API', async () => {
    const res = await request(app).get('/');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  it('404 handler terpusat mengembalikan format error standar', async () => {
    const res = await request(app).get('/api/tidak-ada');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'NOT_FOUND');
  });

  it('CORS mengizinkan origin terdaftar dan menolak origin asing', async () => {
    const allowedRes = await request(app)
      .get('/')
      .set('Origin', 'http://localhost:5173');
    assert.equal(allowedRes.status, 200);
    assert.equal(allowedRes.headers['access-control-allow-origin'], 'http://localhost:5173');

    const blockedRes = await request(app)
      .get('/')
      .set('Origin', 'https://evil.example.com');
    assert.equal(blockedRes.status, 403);
    assert.equal(blockedRes.body.code, 'FORBIDDEN');
  });

  it('Sanitasi input membersihkan XSS payload dan prototype pollution', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.use(sanitizeInput);
    testApp.post('/echo', (req, res) => res.json(req.body));

    const res = await request(testApp)
      .post('/echo')
      .send({
        nama: '  <script>alert(1)</script>Warung <b>Mbah</b>  ',
        password: '  <keep>123  ',
        __proto__: { polluted: true },
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.nama, 'Warung Mbah');
    assert.equal(res.body.password, '  <keep>123  ');
    assert.equal(({}).polluted, undefined);
  });

  it('Validasi Zod mengembalikan 400 dengan detail field yang gagal', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.use(sanitizeInput);
    testApp.post('/contact', validate({ body: contactMessageCreateSchema }), (req, res) => {
      res.json({ ok: true, data: req.body });
    });
    testApp.use(errorHandler);

    const res = await request(testApp)
      .post('/contact')
      .send({ nama: 'A', email: 'bukan-email', pesan: 'Hi' });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.length >= 2);
  });

  it('Helper repository mencegah SQL Injection pada ORDER BY', () => {
    assert.equal(sanitizeSortColumn('nama_usaha; DROP TABLE umkm;--', ['nama_usaha', 'created_at']), 'created_at');
    assert.equal(sanitizeSortColumn('nama_usaha', ['nama_usaha', 'created_at']), 'nama_usaha');
    assert.equal(sanitizeSortOrder('ASC; DROP TABLE users'), 'DESC');
    assert.equal(sanitizeSortOrder('asc'), 'ASC');
  });
});

describe('Multer Image Upload Middleware (JPG/PNG, max 5MB)', () => {
  const uploadTestApp = express();
  uploadTestApp.post('/upload', uploadSingleImage('foto'), (req, res) => {
    res.status(200).json({
      success: true,
      file: {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
      },
    });
  });
  uploadTestApp.use(errorHandler);

  it('Menerima gambar JPG valid di bawah 5MB', async () => {
    const res = await request(uploadTestApp)
      .post('/upload')
      .attach('foto', VALID_JPEG_BUFFER, { filename: 'produk.jpg', contentType: 'image/jpeg' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.file.mimetype, 'image/jpeg');
  });

  it('Menerima gambar PNG valid di bawah 5MB', async () => {
    const res = await request(uploadTestApp)
      .post('/upload')
      .attach('foto', VALID_PNG_BUFFER, { filename: 'logo.png', contentType: 'image/png' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.file.mimetype, 'image/png');
  });

  it('Menolak file selain JPG/PNG (misalnya SVG atau TXT)', async () => {
    const res = await request(uploadTestApp)
      .post('/upload')
      .attach('foto', Buffer.from('<svg></svg>'), { filename: 'xss.svg', contentType: 'image/svg+xml' });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('Menolak file .jpg palsu dengan magic bytes tidak valid', async () => {
    const res = await request(uploadTestApp)
      .post('/upload')
      .attach('foto', Buffer.from('not-a-real-jpeg-file'), { filename: 'fake.jpg', contentType: 'image/jpeg' });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('Menolak gambar berukuran lebih dari 5MB dengan status 413', async () => {
    const overLimitBuffer = Buffer.concat([
      VALID_PNG_BUFFER,
      Buffer.alloc(5 * 1024 * 1024 + 100),
    ]);

    const res = await request(uploadTestApp)
      .post('/upload')
      .attach('foto', overLimitBuffer, { filename: 'besar.png', contentType: 'image/png' });

    assert.equal(res.status, 413);
    assert.equal(res.body.code, 'PAYLOAD_TOO_LARGE');
  });
});

describe('PostgreSQL Schema Validation', () => {
  const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  it('Memiliki 4 tabel utama dan seluruh constraint/relasi penting', () => {
    for (const table of ['users', 'categories', 'umkm', 'contact_messages']) {
      assert.match(schemaSql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
    }
    assert.match(schemaSql, /user_id UUID NULL[\s\S]*ON DELETE SET NULL/);
    assert.match(schemaSql, /category_id UUID NOT NULL[\s\S]*ON DELETE RESTRICT/);
    assert.match(schemaSql, /'Pohwates',\s*'Kenting',\s*'Clingur',\s*'Wirosobo'/);
    assert.match(schemaSql, /'Verifikasi',\s*'Aktif'/);
    assert.match(schemaSql, /'user',\s*'admin'/);
    assert.match(schemaSql, /CREATE INDEX IF NOT EXISTS idx_umkm_status_dusun_category/);
  });
});
