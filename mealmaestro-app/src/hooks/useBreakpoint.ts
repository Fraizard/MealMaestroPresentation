/**
 * useBreakpoint - Hook de breakpoints responsifs
 *
 * Breakpoints : sm (0), md (768), lg (1024), xl (1280)
 * Retourne le breakpoint actif et des helpers (isMobile, isTablet, isDesktop, columns).
 *
 * @example
 * const { isMobile, columns } = useBreakpoint();
 * // isMobile = true sur téléphone, columns = 1
 * // isTablet = true sur tablette, columns = 2
 */

import { useWindowDimensions } from 'react-native';

export type Breakpoint = 'sm' | 'md' | 'lg' | 'xl';

const BREAKPOINTS = {
    sm: 0,
    md: 768,
    lg: 1024,
    xl: 1280,
};

interface BreakpointResult {
    breakpoint: Breakpoint;
    width: number;
    isMobile: boolean;
    isTablet: boolean;
    isDesktop: boolean;
    columns: number;
}

export const useBreakpoint = (): BreakpointResult => {
    const { width } = useWindowDimensions();

    let breakpoint: Breakpoint = 'sm';
    if (width >= BREAKPOINTS.xl) {
        breakpoint = 'xl';
    } else if (width >= BREAKPOINTS.lg) {
        breakpoint = 'lg';
    } else if (width >= BREAKPOINTS.md) {
        breakpoint = 'md';
    }

    const isMobile = breakpoint === 'sm';
    const isTablet = breakpoint === 'md';
    const isDesktop = breakpoint === 'lg' || breakpoint === 'xl';

    let columns = 1;
    if (breakpoint === 'md') columns = 2;
    if (breakpoint === 'lg') columns = 3;
    if (breakpoint === 'xl') columns = 4;

    return {
        breakpoint,
        width,
        isMobile,
        isTablet,
        isDesktop,
        columns,
    };
};

export default useBreakpoint;
