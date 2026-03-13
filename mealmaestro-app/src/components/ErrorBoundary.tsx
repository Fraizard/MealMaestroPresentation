/**
 * ErrorBoundary - Attrape les erreurs React et affiche un fallback
 *
 * Class component requis pour componentDidCatch.
 * Affiche une UI de fallback avec bouton "Réessayer".
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { logger } from '../utils/logger';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        logger.error('[ErrorBoundary] Uncaught error:', error, errorInfo);
    }

    handleRetry = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            return (
                <View style={styles.container} accessibilityRole="alert">
                    <Ionicons name="warning-outline" size={64} color="#E85A24" importantForAccessibility="no" />
                    <Text style={styles.title}>Oups, quelque chose a mal tourné</Text>
                    <Text style={styles.message}>
                        L'application a rencontré une erreur inattendue.
                    </Text>
                    {__DEV__ && this.state.error && (
                        <Text style={styles.errorDetail} numberOfLines={4}>
                            {this.state.error.toString()}
                        </Text>
                    )}
                    <TouchableOpacity
                        style={styles.retryButton}
                        onPress={this.handleRetry}
                        activeOpacity={0.8}
                        accessibilityLabel="Réessayer"
                        accessibilityRole="button"
                        accessibilityHint="Recharge l'application après une erreur"
                    >
                        <Ionicons name="refresh-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.retryText}>Réessayer</Text>
                    </TouchableOpacity>
                </View>
            );
        }

        return this.props.children;
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 32,
        backgroundColor: '#FFFEF9',
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1A1A2E',
        marginTop: 24,
        textAlign: 'center',
    },
    message: {
        fontSize: 14,
        color: '#4A5568',
        marginTop: 8,
        textAlign: 'center',
        lineHeight: 22,
    },
    errorDetail: {
        fontSize: 12,
        color: '#DC2626',
        marginTop: 16,
        padding: 12,
        backgroundColor: '#FEF2F2',
        borderRadius: 8,
        overflow: 'hidden',
        width: '100%',
    },
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#E85A24',
        paddingVertical: 12,
        paddingHorizontal: 24,
        borderRadius: 12,
        marginTop: 32,
    },
    retryText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#FFFFFF',
    },
});

export default ErrorBoundary;
