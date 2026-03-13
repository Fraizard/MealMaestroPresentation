import { create } from 'zustand';
import { friendsService } from '../services/friends.service';
import { logger } from '../utils/logger';

interface FriendState {
    badgeCount: number;
    loading: boolean;

    loadBadge: () => Promise<void>;
    reset: () => void;
}

export const useFriendStore = create<FriendState>((set) => ({
    badgeCount: 0,
    loading: false,

    loadBadge: async () => {
        try {
            set({ loading: true });
            const data = await friendsService.getBadge();
            set({ badgeCount: data.total, loading: false });
        } catch (error: any) {
            logger.error('[FriendStore] Error loading badge:', error);
            set({ loading: false });
        }
    },

    reset: () => {
        set({ badgeCount: 0, loading: false });
    }
}));
