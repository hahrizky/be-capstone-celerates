const express = require('express');
const validate = require('../middlewares/validate.middleware');
const { createMessageSchema } = require('../validators/message.validator');
const messageController = require('../controllers/message.controller');

const router = express.Router();

router.post('/', validate({ body: createMessageSchema }), messageController.createContactMessage);

module.exports = router;
