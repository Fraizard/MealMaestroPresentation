import api from './api';
import { ApiResponse } from '../types';

export interface Household {
    id: string;
    name: string;
    invite_code: string;
    created_by: string;
    created_at: string;
    updated_at: string;
    members?: HouseholdMember[];
}

export interface HouseholdMember {
    id: string; // User ID
    name: string;
    email: string;
    avatar_url?: string;
    role: 'admin' | 'member' | 'child';
    joined_at: string;
}

export interface CreateHouseholdData {
    name: string;
}

export const householdService = {
    /**
     * Récupérer mes foyers
     */
    getMyHouseholds: async () => {
        const response = await api.get<ApiResponse<Household[]>>('/households');
        return response.data;
    },

    /**
     * Créer un foyer
     */
    create: async (data: CreateHouseholdData) => {
        const response = await api.post<ApiResponse<Household>>('/households', data);
        return response.data;
    },

    /**
     * Récupérer un foyer par ID
     */
    getById: async (id: string) => {
        const response = await api.get<ApiResponse<Household>>(`/households/${id}`);
        return response.data;
    },

    /**
     * Mettre à jour un foyer
     */
    update: async (id: string, data: Partial<CreateHouseholdData>) => {
        const response = await api.put<ApiResponse<Household>>(`/households/${id}`, data);
        return response.data;
    },

    /**
     * Supprimer un foyer
     */
    delete: async (id: string) => {
        const response = await api.delete<ApiResponse<void>>(`/households/${id}`);
        return response.data;
    },

    /**
     * Récupérer les membres du foyer
     */
    getMembers: async (id: string) => {
        const response = await api.get<ApiResponse<HouseholdMember[]>>(`/households/${id}/members`);
        return response.data;
    },

    /**
     * Rejoindre un foyer par code
     */
    joinByCode: async (code: string) => {
        const response = await api.post<ApiResponse<Household>>('/households/join', { code });
        return response.data;
    },

    /**
     * Rejoindre le foyer d'un ami
     */
    joinFriendHousehold: async (id: string) => {
        const response = await api.post<ApiResponse<Household>>(`/households/${id}/join-friend`);
        return response.data;
    },

    /**
     * Quitter un foyer
     */
    leave: async (id: string) => {
        const response = await api.post<ApiResponse<void>>(`/households/${id}/leave`);
        return response.data;
    },

    /**
     * Régénérer le code d'invitation
     */
    regenerateInviteCode: async (id: string) => {
        const response = await api.post<ApiResponse<{ invite_code: string }>>(`/households/${id}/regenerate-code`);
        return response.data;
    },

    /**
     * Récupérer les recettes partagées
     */
    getSharedRecipes: async (id: string) => {
        const response = await api.get<ApiResponse<any[]>>(`/households/${id}/recipes`);
        return response.data;
    },

    /**
     * Mettre à jour le rôle d'un membre
     */
    updateMemberRole: async (householdId: string, userId: string, role: 'admin' | 'member' | 'child') => {
        const response = await api.put<ApiResponse<void>>(`/households/${householdId}/members/${userId}`, { role });
        return response.data;
    }
};

export default householdService;
