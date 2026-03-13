/**
 * useKeyboardNav - Hooks for keyboard navigation & focus management
 *
 * - useFocusRing(): Detects keyboard vs mouse focus on web, no-op on native.
 * - useEscapeClose(onClose): Listens for Escape key on web, no-op on native.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform, ViewStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

// ============================================
// useFocusRing
// ============================================

interface FocusRingResult {
    onFocus: () => void;
    onBlur: () => void;
    isFocused: boolean;
    focusRingStyle: ViewStyle;
}

export const useFocusRing = (): FocusRingResult => {
    const { theme } = useTheme();
    const [isFocused, setIsFocused] = useState(false);
    const isKeyboardNav = useRef(false);

    useEffect(() => {
        if (Platform.OS !== 'web') return;

        const handleKeyDown = () => {
            isKeyboardNav.current = true;
        };
        const handleMouseDown = () => {
            isKeyboardNav.current = false;
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handleMouseDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handleMouseDown);
        };
    }, []);

    const onFocus = useCallback(() => {
        if (Platform.OS === 'web' && isKeyboardNav.current) {
            setIsFocused(true);
        }
    }, []);

    const onBlur = useCallback(() => {
        setIsFocused(false);
    }, []);

    const focusRingStyle: ViewStyle = isFocused
        ? {
              borderWidth: 2,
              borderColor: theme.primary,
              borderRadius: 4,
          }
        : {};

    return { onFocus, onBlur, isFocused, focusRingStyle };
};

// ============================================
// useEscapeClose
// ============================================

export const useEscapeClose = (onClose?: () => void): void => {
    useEffect(() => {
        if (Platform.OS !== 'web' || !onClose) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);
};
