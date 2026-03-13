/**
 * Routes Stock - Gestion du stock alimentaire
 */

const express = require('express');
const router = express.Router({ mergeParams: true });
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const stockController = require('../controllers/stock.controller');
const { authenticate, isHouseholdMember, isNotChild } = require('../middleware');
const validate = require('../middleware/validate.middleware');
const { ApiError } = require('../utils');
const {
    addItemSchema,
    updateItemSchema,
    consumeItemSchema,
    scanBarcodeSchema,
    bulkAddSchema
} = require('../validations/stock.validation');

// Configuration multer pour upload d'images (sécurisé)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.resolve(process.cwd(), 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${uuidv4()}${ext}`);
    }
});

const imageFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new ApiError(400, 'Only image files are allowed (jpeg, png, gif, webp)'), false);
    }
};

const upload = multer({
    storage,
    fileFilter: imageFilter,
    limits: { fileSize: 10 * 1024 * 1024 }
});

// Toutes les routes sont protégées
router.use(authenticate);
router.use(isHouseholdMember);

// Stock - Lecture accessible à tous les membres
router.get('/', stockController.getStock);
router.get('/stats', stockController.getStockStats);

// Stock - Modification restreinte (pas pour les enfants)
router.post('/', isNotChild, validate(addItemSchema), stockController.addItem);
router.post('/analyze', isNotChild, upload.single('image'), stockController.analyzeStock);
router.patch('/:itemId', isNotChild, validate(updateItemSchema), stockController.updateItem);
router.post('/:itemId/consume', isNotChild, validate(consumeItemSchema), stockController.consumeItem);
router.delete('/:itemId', isNotChild, stockController.deleteItem);

// Barcode scanning
router.post('/scan', validate(scanBarcodeSchema), stockController.scanBarcode);
router.get('/product/:barcode', stockController.getProductByBarcode);

// Anti-gaspi & expiring items
router.get('/expiring', stockController.getExpiringItems);
router.get('/suggestions', stockController.getAntiGaspiSuggestions);

// Vision AI - analyse photo frigo
router.post('/vision', upload.single('image'), stockController.analyzeVisionStock);

// Scan de liste de courses (IA)
router.post('/scan-list', upload.single('image'), stockController.scanList);
router.post('/bulk-add', isNotChild, validate(bulkAddSchema), stockController.bulkAdd);

module.exports = router;
