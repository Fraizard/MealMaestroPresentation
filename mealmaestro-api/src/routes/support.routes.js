const express = require('express');
const router = express.Router();
const supportController = require('../controllers/support.controller');
const { authenticate, validate } = require('../middleware');
const { createContactSchema } = require('../validations/support.validation');

// GET /api/v1/support/faq — FAQ publique (auth requise)
router.get('/faq', authenticate, supportController.getFaq);

// POST /api/v1/support/contact — Envoyer un message de contact
router.post('/contact', authenticate, validate(createContactSchema), supportController.createContact);

module.exports = router;
