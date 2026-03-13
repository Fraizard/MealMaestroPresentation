/**
 * useIsChild — Hook to check if current user has 'child' role in active household
 *
 * @created Phase 7E
 */

import { useHouseholdStore } from '../stores';

export const useIsChild = () => {
    const currentUserRole = useHouseholdStore(state => state.currentUserRole);
    return {
        isChild: currentUserRole === 'child',
        role: currentUserRole,
    };
};
