const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const statsRoutes = require('./stats.routes');
const categoryRoutes = require('./category.routes');
const umkmRoutes = require('./umkm.routes');
const messageRoutes = require('./message.routes');
const userRoutes = require('./user.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/stats', statsRoutes);
router.use('/categories', categoryRoutes);
router.use('/umkm', umkmRoutes);
router.use('/messages', messageRoutes);
router.use('/users', userRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
