const { FaqCategory, FaqItem, ContactMessage } = require('../models');
const { catchAsync } = require('../utils');
const { v4: uuidv4 } = require('uuid');

/**
 * Récupérer toutes les catégories FAQ avec leurs items
 * GET /api/v1/support/faq
 */
const getFaq = catchAsync(async (req, res) => {
    const categories = await FaqCategory.findAll({
        where: { is_active: true },
        order: [
            ['sort_order', 'ASC'],
            [{ model: FaqItem, as: 'items' }, 'sort_order', 'ASC']
        ],
        include: [{
            model: FaqItem,
            as: 'items',
            where: { is_active: true },
            required: false
        }]
    });

    res.json({
        success: true,
        data: categories
    });
});

/**
 * Créer un message de contact
 * POST /api/v1/support/contact
 */
const createContact = catchAsync(async (req, res) => {
    const { subject, message } = req.body;

    const contactMessage = await ContactMessage.create({
        id: uuidv4(),
        user_id: req.user.id,
        subject,
        message
    });

    res.status(201).json({
        success: true,
        data: contactMessage
    });
});

module.exports = {
    getFaq,
    createContact
};
