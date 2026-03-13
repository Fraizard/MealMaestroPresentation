import { create } from 'zustand';
import { householdService, Household, HouseholdMember } from '../services/household.service';
import api from '../services/api';
import { logger } from '../utils/logger';

interface HouseholdState {
    households: Household[];
    activeHousehold: Household | null;
    members: HouseholdMember[];
    currentUserRole: 'admin' | 'member' | 'child' | null;
    loading: boolean;
    error: string | null;

    // Actions
    loadHouseholds: () => Promise<void>;
    loadMembers: () => Promise<void>;
    setActiveHousehold: (householdId: string) => Promise<void>;
    createHousehold: (name: string) => Promise<Household>;
    joinHousehold: (code: string) => Promise<void>;
    joinFriendHousehold: (id: string) => Promise<void>;
    leaveHousehold: () => Promise<void>;
    updateRole: (userId: string, role: 'admin' | 'member' | 'child') => Promise<void>;
    reset: () => void;
}

export const useHouseholdStore = create<HouseholdState>((set, get) => ({
    households: [],
    activeHousehold: null,
    members: [],
    currentUserRole: null,
    loading: false,
    error: null,

    loadHouseholds: async () => {
        try {
            set({ loading: true, error: null });
            const response = await householdService.getMyHouseholds();
            const households = response.data || [];

            // Trouver le foyer actif (is_active === true) ou prendre le premier
            const active = households.find((h: any) => h.is_active) || households[0] || null;

            set({ households, activeHousehold: active, loading: false });

            // Charger les membres si un foyer est actif
            if (active) {
                get().loadMembers();
            }
        } catch (error: any) {
            logger.error('[HouseholdStore] Error loading households:', error);
            set({ loading: false, error: error.message });
        }
    },

    loadMembers: async () => {
        const { activeHousehold } = get();
        if (!activeHousehold) return;

        try {
            const response = await householdService.getMembers(activeHousehold.id);
            const members = response.data || [];
            set({ members });

            // Compute current user role by comparing with auth store userId
            try {
                const { useAuthStore } = require('./authStore');
                const userId = useAuthStore.getState().user?.id;
                if (userId) {
                    const myMembership = members.find((m: HouseholdMember) => m.id === userId);
                    set({ currentUserRole: myMembership?.role || null });
                }
            } catch (e) {
                // authStore not available
            }
        } catch (error: any) {
            logger.error('[HouseholdStore] Error loading members:', error);
        }
    },

    setActiveHousehold: async (householdId: string) => {
        try {
            set({ loading: true });
            await api.post(`/users/me/households/${householdId}/activate`);
            await get().loadHouseholds();
        } catch (error: any) {
            logger.error('[HouseholdStore] Error setting active household:', error);
            set({ loading: false, error: error.message });
        }
    },

    createHousehold: async (name: string) => {
        try {
            set({ loading: true, error: null });
            const response = await householdService.create({ name });
            const newHousehold = response.data;

            // Activer automatiquement le nouveau foyer
            await get().setActiveHousehold(newHousehold.id);

            return newHousehold;
        } catch (error: any) {
            logger.error('[HouseholdStore] Error creating household:', error);
            set({ loading: false, error: error.message });
            throw error;
        }
    },

    joinHousehold: async (code: string) => {
        try {
            set({ loading: true, error: null });
            const response = await householdService.joinByCode(code);
            const joinedHousehold = response.data;

            // Activer le foyer rejoint
            await get().setActiveHousehold(joinedHousehold.id);
        } catch (error: any) {
            logger.error('[HouseholdStore] Error joining household:', error);
            set({ loading: false, error: error.message });
            throw error;
        }
    },

    joinFriendHousehold: async (id: string) => {
        try {
            set({ loading: true, error: null });
            const response = await householdService.joinFriendHousehold(id);
            const joinedHousehold = response.data;

            // Activer le foyer rejoint
            await get().setActiveHousehold(joinedHousehold.id);
        } catch (error: any) {
            logger.error('[HouseholdStore] Error joining friend household:', error);
            set({ loading: false, error: error.message });
            throw error;
        }
    },

    leaveHousehold: async () => {
        const { activeHousehold } = get();
        if (!activeHousehold) return;

        try {
            set({ loading: true });
            await householdService.leave(activeHousehold.id);
            set({ activeHousehold: null, members: [], loading: false });

            // Recharger pour voir s'il reste des foyers
            await get().loadHouseholds();
        } catch (error: any) {
            logger.error('[HouseholdStore] Error leaving household:', error);
            set({ loading: false, error: error.message });
            throw error;
        }
    },

    updateRole: async (userId: string, role: 'admin' | 'member' | 'child') => {
        const { activeHousehold } = get();
        if (!activeHousehold) return;

        try {
            set({ loading: true });
            await householdService.updateMemberRole(activeHousehold.id, userId, role);

            // Reload members to reflect changes
            await get().loadMembers();
            set({ loading: false });
        } catch (error: any) {
            logger.error('[HouseholdStore] Error updating member role:', error);
            set({ loading: false, error: error.message });
            throw error;
        }
    },

    reset: () => {
        set({ activeHousehold: null, members: [], currentUserRole: null, loading: false, error: null });
    }
}));
