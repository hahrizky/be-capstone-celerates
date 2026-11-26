const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepository = require('../repositories/user.repository');
const {
  AppError,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} = require('../utils/appError');

const SALT_ROUNDS = 10;

const sanitizeUser = (user) => {
  if (!user) return null;
  const { password_hash: _removed, ...safeUser } = user;
  return safeUser;
};

const signAccessToken = (user) => {
  if (!env.jwt.secret) {
    throw new AppError('Konfigurasi JWT_SECRET belum diatur pada server.', 500, 'CONFIG_ERROR');
  }

  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwt.secret,
    {
      subject: String(user.id),
      expiresIn: env.jwt.expiresIn,
    }
  );
};

const register = async ({ nama, no_telepon, email, password }) => {
  const existingUser = await userRepository.findByEmail(email);
  if (existingUser) {
    throw ConflictError('Email sudah terdaftar.');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Paksa role = 'user' pada registrasi publik untuk mencegah privilege escalation
  const user = await userRepository.createUser({
    nama,
    no_telepon,
    email,
    password_hash: passwordHash,
    role: 'user',
  });

  const token = signAccessToken(user);

  return {
    token,
    user: sanitizeUser(user),
  };
};

const login = async ({ email, password }) => {
  const user = await userRepository.findByEmail(email);
  if (!user) {
    throw UnauthorizedError('Email atau password salah.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password_hash);
  if (!isPasswordValid) {
    throw UnauthorizedError('Email atau password salah.');
  }

  const safeUser = sanitizeUser(user);
  const token = signAccessToken(safeUser);

  return {
    token,
    user: safeUser,
    role: safeUser.role,
  };
};

const getCurrentUser = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw NotFoundError('Pengguna tidak ditemukan.');
  }
  return sanitizeUser(user);
};

module.exports = {
  register,
  login,
  getCurrentUser,
  sanitizeUser,
};
