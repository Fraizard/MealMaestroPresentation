import api from './api';

export interface UserSearchResult {
    id: string;
    name: string;
    email: string;
    avatar_url: string | null;
    friendship: {
        id: string;
        status: 'pending' | 'accepted' | 'declined';
        isRequester: boolean;
    } | null;
}

export interface Friend {
    friendship_id: string;
    id: string;
    name: string;
    email: string;
    avatar_url: string | null;
    households?: { id: string; name: string }[];
}

export interface FriendRequest {
    id: string;
    requester_id: string;
    receiver_id: string;
    status: 'pending';
    created_at: string;
    requester: {
        id: string;
        name: string;
        email: string;
        avatar_url: string | null;
    };
}

export interface RecipeInvitation {
    id: string;
    recipe_id: string;
    sender_id: string;
    receiver_id: string;
    message: string | null;
    status: 'pending' | 'accepted' | 'declined';
    seen_at: string | null;
    created_at: string;
    recipe: {
        id: string;
        title: string;
        description: string | null;
        image_url: string | null;
        category: string | null;
        difficulty: string | null;
        prep_time_min: number | null;
        cook_time_min: number | null;
    };
    sender: {
        id: string;
        name: string;
        avatar_url: string | null;
    };
}

export interface BadgeCount {
    pendingRequests: number;
    unseenRecipes: number;
    total: number;
}

export const friendsService = {
    search: async (q: string): Promise<UserSearchResult[]> => {
        const r = await api.get('/users/search', { params: { q } });
        return r.data.data;
    },

    getFriends: async (): Promise<Friend[]> => {
        const r = await api.get('/users/me/friends');
        return r.data.data;
    },

    sendRequest: async (receiver_id: string): Promise<void> => {
        await api.post('/users/me/friends/request', { receiver_id });
    },

    getRequests: async (): Promise<FriendRequest[]> => {
        const r = await api.get('/users/me/friends/requests');
        return r.data.data;
    },

    acceptRequest: async (friendshipId: string): Promise<void> => {
        await api.patch(`/users/me/friends/${friendshipId}/accept`);
    },

    removeFriend: async (friendshipId: string): Promise<void> => {
        await api.delete(`/users/me/friends/${friendshipId}`);
    },

    getBadge: async (): Promise<BadgeCount> => {
        const r = await api.get('/users/me/friends/badge');
        return r.data.data;
    },

    getReceivedRecipes: async (): Promise<RecipeInvitation[]> => {
        const r = await api.get('/users/me/received-recipes');
        return r.data.data;
    },

    copyReceivedRecipe: async (invitationId: string): Promise<{ recipe_id: string }> => {
        const r = await api.post(`/users/me/received-recipes/${invitationId}/copy`);
        return r.data.data;
    },

    declineReceivedRecipe: async (invitationId: string): Promise<void> => {
        await api.delete(`/users/me/received-recipes/${invitationId}`);
    },

    sendRecipe: async (recipeId: string, receiver_id: string, message?: string): Promise<void> => {
        await api.post(`/recipes/${recipeId}/send`, { receiver_id, message });
    }
};
