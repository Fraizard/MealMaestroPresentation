const { ApiError } = require('../utils');
const { HouseholdMember } = require('../models');

/**
 * Vérifie que l'utilisateur est membre du foyer
 */
const isHouseholdMember = async (req, res, next) => {
    try {
        const householdId = req.params.id || req.params.householdId;
        const userId = req.userId;

        if (!householdId) {
            throw ApiError.badRequest('Household ID is required');
        }

        const membership = await HouseholdMember.findOne({
            where: {
                household_id: householdId,
                user_id: userId
            }
        });

        if (!membership) {
            throw ApiError.forbidden('You are not a member of this household');
        }

        req.householdMembership = membership;
        next();
    } catch (error) {
        next(error);
    }
};

/**
 * Vérifie que l'utilisateur est admin du foyer
 */
const isHouseholdAdmin = async (req, res, next) => {
    try {
        const householdId = req.params.id || req.params.householdId;
        const userId = req.userId;

        if (!householdId) {
            throw ApiError.badRequest('Household ID is required');
        }

        const membership = await HouseholdMember.findOne({
            where: {
                household_id: householdId,
                user_id: userId
            }
        });

        if (!membership) {
            throw ApiError.forbidden('You are not a member of this household');
        }

        if (membership.role !== 'admin') {
            throw ApiError.forbidden('Admin access required');
        }

        req.householdMembership = membership;
        next();
    } catch (error) {
        next(error);
    }
};

/**
 * Vérifie que l'utilisateur n'est PAS un enfant (child)
 * Les enfants ne peuvent pas : modifier planning, modifier stock, voir prix/budget
 */
const isNotChild = async (req, res, next) => {
    try {
        let householdId = req.params.id || req.params.householdId;
        const userId = req.userId;

        // Fallback : si pas de householdId dans les params, chercher le foyer actif
        if (!householdId) {
            const activeMembership = await HouseholdMember.findOne({
                where: { user_id: userId, is_active_household: true }
            });
            if (!activeMembership) {
                throw ApiError.badRequest('Aucun foyer actif trouvé');
            }
            if (activeMembership.role === 'child') {
                throw ApiError.forbidden('Cette action n\'est pas disponible pour les profils enfants');
            }
            req.householdMembership = activeMembership;
            return next();
        }

        const membership = await HouseholdMember.findOne({
            where: {
                household_id: householdId,
                user_id: userId
            }
        });

        if (!membership) {
            throw ApiError.forbidden('Vous n\'êtes pas membre de ce foyer');
        }

        if (membership.role === 'child') {
            throw ApiError.forbidden('Cette action n\'est pas disponible pour les profils enfants');
        }

        req.householdMembership = membership;
        next();
    } catch (error) {
        next(error);
    }
};

module.exports = { isHouseholdMember, isHouseholdAdmin, isNotChild };
