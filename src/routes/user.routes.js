const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { uploadFlexibleImage } = require('../middlewares/upload.middleware');
const { sanitizeInput } = require('../middlewares/security.middleware');
const validate = require('../middlewares/validate.middleware');
const { updateProfileSchema } = require('../validators/user.validator');
const userController = require('../controllers/user.controller');

const router = express.Router();

router.use(authenticate, authorize('user', 'admin'));

router.get('/profile', userController.getProfile);

router.put(
  '/profile',
  uploadFlexibleImage(['avatar', 'foto']),
  sanitizeInput,
  validate({ body: updateProfileSchema }),
  userController.updateProfile
);

module.exports = router;
