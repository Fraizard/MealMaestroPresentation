/**
 * EditProfileScreen - Écran d'édition du profil complet
 * Permet de configurer toutes les préférences pour l'IA
 */

import React, { useState, useEffect } from 'react';
import {
    View, StyleSheet, ScrollView, TextInput,
    TouchableOpacity, ActivityIndicator, Switch, Alert,
    KeyboardAvoidingView, Platform
} from 'react-native';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants/theme';
import { getMacroColor } from '../constants';
import { useTheme } from '../contexts';
import { Typography } from '../components';
import api from '../services/api';
import { logger } from '../utils/logger';

// Types
interface FlavorProfile {
    sweet: number;
    salty: number;
    spicy: number;
    sour: number;
}

interface MacroTargets {
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
}

interface MealsPerDay {
    breakfast: boolean;
    lunch: boolean;
    dinner: boolean;
    snack: boolean;
}

interface MacroColumnsResponse {
    target_protein_g: number | null;
    target_carbs_g: number | null;
    target_fat_g: number | null;
    target_fiber_g: number | null;
}

interface UserProfile {
    gender: 'male' | 'female' | 'other' | null;
    activity_level: 'sedentary' | 'moderate' | 'active' | 'athlete';
    weight_kg: number | null;
    height_cm: number | null;
    birth_date: string | null;
    goal: 'maintain' | 'lose' | 'gain';
    preferred_foods: string[];
    disliked_foods: string[];
    cuisine_preferences: string[];
    flavor_profile: FlavorProfile;
    cooking_skill: 'beginner' | 'intermediate' | 'advanced';
    max_cooking_time: number;
    dietary_restrictions: string[];
    allergies: string[];
    daily_calories_target: number | null;
    macro_targets: MacroTargets | null;
    weekly_budget: number | null;
    meals_per_day: MealsPerDay;
    allow_repetitions: boolean;
    prefer_favorites: boolean;
    notes: string | null;
}

const ACTIVITY_LEVELS = [
    { value: 'sedentary', label: 'Sédentaire', icon: '🪑', desc: 'Travail de bureau' },
    { value: 'moderate', label: 'Modéré', icon: '🚶', desc: '1-3x sport/semaine' },
    { value: 'active', label: 'Actif', icon: '🏃', desc: '3-5x sport/semaine' },
    { value: 'athlete', label: 'Athlète', icon: '💪', desc: '6-7x sport/semaine' }
];

const GOALS = [
    { value: 'lose', label: 'Perdre du poids', icon: '📉' },
    { value: 'maintain', label: 'Maintenir', icon: '⚖️' },
    { value: 'gain', label: 'Prendre du poids', icon: '📈' }
];

const COOKING_SKILLS = [
    { value: 'beginner', label: 'Débutant', icon: '👶' },
    { value: 'intermediate', label: 'Intermédiaire', icon: '👨‍🍳' },
    { value: 'advanced', label: 'Avancé', icon: '⭐' }
];

const CUISINES = [
    'Française', 'Italienne', 'Asiatique', 'Mexicaine', 'Méditerranéenne',
    'Indienne', 'Japonaise', 'Américaine', 'Thaïlandaise', 'Marocaine'
];

const DIETARY_OPTIONS = [
    { value: 'vegetarian', label: 'Végétarien' },
    { value: 'vegan', label: 'Végan' },
    { value: 'gluten_free', label: 'Sans gluten' },
    { value: 'lactose_free', label: 'Sans lactose' },
    { value: 'halal', label: 'Halal' },
    { value: 'kosher', label: 'Casher' },
    { value: 'pescatarian', label: 'Pescétarien' },
    { value: 'keto', label: 'Keto' }
];

const COMMON_ALLERGIES = [
    'Arachides', 'Fruits à coque', 'Lait', 'Œufs', 'Poissons',
    'Crustacés', 'Soja', 'Blé', 'Sésame', 'Moutarde'
];

const DEFAULT_FLAVOR_PROFILE: FlavorProfile = { sweet: 3, salty: 3, spicy: 3, sour: 3 };
const DEFAULT_MEALS_PER_DAY: MealsPerDay = { breakfast: true, lunch: true, dinner: true, snack: false };
const DEFAULT_MACRO_TARGETS: MacroTargets = { protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };

const parseJsonSafely = (value: unknown): unknown => {
    if (typeof value !== 'string') return value;
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
};

const toArray = (value: unknown): string[] => {
    const parsed = parseJsonSafely(value);
    return Array.isArray(parsed) ? parsed : [];
};

const toObject = <T extends object>(value: unknown, fallback: T): T => {
    const parsed = parseJsonSafely(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return fallback;
    }
    return parsed as T;
};

const macroTargetsFromColumns = (data: MacroColumnsResponse): MacroTargets | null => {
    const p = data.target_protein_g;
    const c = data.target_carbs_g;
    const f = data.target_fat_g;
    const fi = data.target_fiber_g;
    if (p == null && c == null && f == null && fi == null) return null;
    return {
        protein_g: p ?? 0,
        carbs_g: c ?? 0,
        fat_g: f ?? 0,
        fiber_g: fi ?? 0
    };
};

const EditProfileScreen = () => {
    const navigation = useNavigation();
    const { theme } = useTheme();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [expandedSection, setExpandedSection] = useState<string | null>('physical');

    // Profile state
    const [profile, setProfile] = useState<UserProfile>({
        gender: null,
        activity_level: 'moderate',
        weight_kg: null,
        height_cm: null,
        birth_date: null,
        goal: 'maintain',
        preferred_foods: [],
        disliked_foods: [],
        cuisine_preferences: [],
        flavor_profile: DEFAULT_FLAVOR_PROFILE,
        cooking_skill: 'intermediate',
        max_cooking_time: 60,
        dietary_restrictions: [],
        allergies: [],
        daily_calories_target: null,
        macro_targets: null,
        weekly_budget: null,
        meals_per_day: DEFAULT_MEALS_PER_DAY,
        allow_repetitions: true,
        prefer_favorites: true,
        notes: null
    });

    // Temporary inputs
    const [foodInput, setFoodInput] = useState('');
    const [dislikedInput, setDislikedInput] = useState('');

    useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        try {
            const response = await api.get('/users/me/profile');
            if (response.data.success) {
                const data = response.data.data;
                setProfile((prev) => ({
                    ...prev,
                    ...data,
                    preferred_foods: toArray(data.preferred_foods),
                    disliked_foods: toArray(data.disliked_foods),
                    cuisine_preferences: toArray(data.cuisine_preferences),
                    dietary_restrictions: toArray(data.dietary_restrictions),
                    allergies: toArray(data.allergies),
                    flavor_profile: toObject<FlavorProfile>(data.flavor_profile, DEFAULT_FLAVOR_PROFILE),
                    meals_per_day: toObject<MealsPerDay>(data.meals_per_day, DEFAULT_MEALS_PER_DAY),
                    macro_targets: macroTargetsFromColumns(data)
                }));
            }
        } catch (error) {
            logger.error('Error loading profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

            const { macro_targets: mt, ...profileData } = profile;
            await api.put('/users/me/profile', {
                ...profileData,
                target_protein_g: mt?.protein_g ?? null,
                target_carbs_g: mt?.carbs_g ?? null,
                target_fat_g: mt?.fat_g ?? null,
                target_fiber_g: mt?.fiber_g ?? null
            });

            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert('Succès', 'Profil mis à jour !', [
                { text: 'OK', onPress: () => navigation.goBack() }
            ]);
        } catch (error) {
            logger.error('Error saving profile:', error);
            Alert.alert('Erreur', 'Impossible de sauvegarder le profil');
        } finally {
            setSaving(false);
        }
    };

    const toggleSection = (section: string) => {
        Haptics.selectionAsync();
        setExpandedSection(expandedSection === section ? null : section);
    };

    const updateProfile = (key: keyof UserProfile, value: any) => {
        setProfile(prev => ({ ...prev, [key]: value }));
    };

    const currentMacroTargets = profile.macro_targets;

    const toggleArrayItem = (key: 'preferred_foods' | 'disliked_foods' | 'cuisine_preferences' | 'dietary_restrictions' | 'allergies', item: string) => {
        const currentVal = profile[key];
        const arr = Array.isArray(currentVal) ? currentVal : [];
        if (arr.includes(item)) {
            updateProfile(key, arr.filter(i => i !== item));
        } else {
            updateProfile(key, [...arr, item]);
        }
        Haptics.selectionAsync();
    };

    const addFood = (key: 'preferred_foods' | 'disliked_foods', input: string, setInput: (v: string) => void) => {
        if (input.trim()) {
            const currentVal = profile[key];
            const arr = Array.isArray(currentVal) ? currentVal : [];
            if (!arr.includes(input.trim())) {
                updateProfile(key, [...arr, input.trim()]);
            }
            setInput('');
            Haptics.selectionAsync();
        }
    };

    const renderSectionHeader = (title: string, icon: string, section: string) => (
        <TouchableOpacity
            style={[styles.sectionHeader, { backgroundColor: theme.surface }, Shadows.sm]}
            onPress={() => toggleSection(section)}
        >
            <Typography variant="heading" style={styles.sectionIcon}>{icon}</Typography>
            <Typography variant="body" style={{ flex: 1, fontWeight: '600' }}>{title}</Typography>
            <Ionicons
                name={expandedSection === section ? 'chevron-up' : 'chevron-down'}
                size={24}
                color={theme.textSecondary}
            />
        </TouchableOpacity>
    );

    const renderChips = (
        items: string[],
        selectedItems: string[],
        onToggle: (item: string) => void
    ) => {
        const safeSelectedItems = Array.isArray(selectedItems) ? selectedItems : [];
        return (
            <View style={styles.chipsContainer}>
                {items.map(item => {
                    const isSelected = safeSelectedItems.includes(item);
                    return (
                        <TouchableOpacity
                            key={item}
                            style={[
                                styles.chip,
                                { backgroundColor: theme.background, borderColor: theme.border },
                                isSelected && { backgroundColor: theme.primary, borderColor: theme.primary }
                            ]}
                            onPress={() => onToggle(item)}
                        >
                            <Typography variant="bodySmall" color={isSelected ? theme.onPrimary : theme.text}>
                                {item}
                            </Typography>
                        </TouchableOpacity>
                    );
                })}
            </View>
        )
    };

    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
                <ActivityIndicator size="large" color={theme.primary} />
                <Typography variant="body" color={theme.textSecondary} style={{ marginTop: Spacing.md }}>
                    Chargement du profil...
                </Typography>
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: theme.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            {/* Header */}
            <View style={[styles.header, { backgroundColor: theme.surface }, Shadows.sm]}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={24} color={theme.text} />
                </TouchableOpacity>
                <Typography variant="subheading">Mon profil alimentaire</Typography>
                <TouchableOpacity
                    onPress={handleSave}
                    disabled={saving}
                    style={styles.saveButton}
                >
                    {saving ? (
                        <ActivityIndicator size="small" color={theme.primary} />
                    ) : (
                        <Typography variant="body" color={theme.primary} style={{ fontWeight: '600' }}>Enregistrer</Typography>
                    )}
                </TouchableOpacity>
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                {/* Section 1: Infos physiques */}
                {renderSectionHeader('Mes infos physiques', '📊', 'physical')}
                {expandedSection === 'physical' && (
                    <View style={[styles.sectionContent, { backgroundColor: theme.surface }]}>
                        {/* Gender */}
                        <Typography variant="bodySmall" style={styles.label}>Sexe</Typography>
                        <View style={styles.optionsRow}>
                            {[
                                { value: 'male', label: 'Homme', icon: '👨' },
                                { value: 'female', label: 'Femme', icon: '👩' },
                                { value: 'other', label: 'Autre', icon: '🧑' }
                            ].map(opt => {
                                const isSelected = profile.gender === opt.value;
                                return (
                                    <TouchableOpacity
                                        key={opt.value}
                                        style={[
                                            styles.optionButton,
                                            { backgroundColor: theme.background, borderColor: theme.border },
                                            isSelected && { borderColor: theme.primary, backgroundColor: theme.primaryLight + '30' }
                                        ]}
                                        onPress={() => updateProfile('gender', opt.value as any)}
                                    >
                                        <Typography variant="heading" style={styles.optionIcon}>{opt.icon}</Typography>
                                        <Typography variant="caption" color={isSelected ? theme.primary : theme.textSecondary} style={isSelected ? { fontWeight: '600' } : undefined} align="center">
                                            {opt.label}
                                        </Typography>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Weight & Height */}
                        <View style={styles.row}>
                            <View style={styles.halfInput}>
                                <Typography variant="bodySmall" style={styles.label}>Poids (kg)</Typography>
                                <TextInput
                                    style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                    value={profile.weight_kg?.toString() || ''}
                                    onChangeText={(v) => updateProfile('weight_kg', v ? parseFloat(v) : null)}
                                    keyboardType="decimal-pad"
                                    placeholder="70"
                                    placeholderTextColor={theme.textLight}
                                />
                            </View>
                            <View style={styles.halfInput}>
                                <Typography variant="bodySmall" style={styles.label}>Taille (cm)</Typography>
                                <TextInput
                                    style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                    value={profile.height_cm?.toString() || ''}
                                    onChangeText={(v) => updateProfile('height_cm', v ? parseFloat(v) : null)}
                                    keyboardType="decimal-pad"
                                    placeholder="175"
                                    placeholderTextColor={theme.textLight}
                                />
                            </View>
                        </View>

                        {/* Activity Level */}
                        <Typography variant="bodySmall" style={styles.label}>Niveau d'activité</Typography>
                        <View style={styles.activityGrid}>
                            {ACTIVITY_LEVELS.map(level => {
                                const isSelected = profile.activity_level === level.value;
                                return (
                                    <TouchableOpacity
                                        key={level.value}
                                        style={[
                                            styles.activityCard,
                                            { backgroundColor: theme.background, borderColor: theme.border },
                                            isSelected && { borderColor: theme.primary, backgroundColor: theme.primaryLight + '30' }
                                        ]}
                                        onPress={() => updateProfile('activity_level', level.value as any)}
                                    >
                                        <Typography variant="heading" style={{ fontSize: 28 }}>{level.icon}</Typography>
                                        <Typography variant="bodySmall" color={isSelected ? theme.primary : theme.text} style={[styles.activityLabel, { fontWeight: '600' }]}>
                                            {level.label}
                                        </Typography>
                                        <Typography variant="caption" color={theme.textSecondary} align="center">{level.desc}</Typography>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Goal */}
                        <Typography variant="bodySmall" style={styles.label}>Objectif</Typography>
                        <View style={styles.optionsRow}>
                            {GOALS.map(goal => {
                                const isSelected = profile.goal === goal.value;
                                return (
                                    <TouchableOpacity
                                        key={goal.value}
                                        style={[
                                            styles.optionButton,
                                            { backgroundColor: theme.background, borderColor: theme.border },
                                            isSelected && { borderColor: theme.primary, backgroundColor: theme.primaryLight + '30' }
                                        ]}
                                        onPress={() => updateProfile('goal', goal.value as any)}
                                    >
                                        <Typography variant="heading" style={styles.optionIcon}>{goal.icon}</Typography>
                                        <Typography variant="caption" color={isSelected ? theme.primary : theme.textSecondary} style={isSelected ? { fontWeight: '600' } : undefined} align="center">
                                            {goal.label}
                                        </Typography>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                )}

                {/* Section 1b: Objectifs nutritionnels */}
                {renderSectionHeader('Mes objectifs nutritionnels', '🎯', 'macros')}
                {expandedSection === 'macros' && (
                    <View style={[styles.sectionContent, { backgroundColor: theme.surface }]}>
                        <Typography variant="bodySmall" style={styles.label}>Objectif Calories (kcal/jour)</Typography>
                        <TextInput
                            style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                            value={profile.daily_calories_target?.toString() || ''}
                            onChangeText={(v) => updateProfile('daily_calories_target', v ? parseInt(v) : null)}
                            keyboardType="number-pad"
                            placeholder="2000"
                            placeholderTextColor={theme.textLight}
                        />

                        <Typography variant="bodySmall" style={styles.label}>Répartition des macronutriments (g/jour)</Typography>
                        <View style={styles.macrosInlineRow}>
                            <View style={styles.macroInlineItem}>
                                <Typography variant="caption" color={getMacroColor(theme, 'protein_g')}>Protéines</Typography>
                                <TextInput
                                    style={[styles.input, styles.macroInlineInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                    value={currentMacroTargets?.protein_g?.toString() || ''}
                                    onChangeText={(v) => updateProfile('macro_targets', { ...(currentMacroTargets || DEFAULT_MACRO_TARGETS), protein_g: v ? parseInt(v, 10) : 0 })}
                                    keyboardType="number-pad"
                                    placeholder="150"
                                    placeholderTextColor={theme.textLight}
                                />
                            </View>
                            <View style={styles.macroInlineItem}>
                                <Typography variant="caption" color={getMacroColor(theme, 'carbs_g')}>Glucides</Typography>
                                <TextInput
                                    style={[styles.input, styles.macroInlineInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                    value={currentMacroTargets?.carbs_g?.toString() || ''}
                                    onChangeText={(v) => updateProfile('macro_targets', { ...(currentMacroTargets || DEFAULT_MACRO_TARGETS), carbs_g: v ? parseInt(v, 10) : 0 })}
                                    keyboardType="number-pad"
                                    placeholder="200"
                                    placeholderTextColor={theme.textLight}
                                />
                            </View>
                            <View style={styles.macroInlineItem}>
                                <Typography variant="caption" color={getMacroColor(theme, 'fat_g')}>Lipides</Typography>
                                <TextInput
                                    style={[styles.input, styles.macroInlineInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                    value={currentMacroTargets?.fat_g?.toString() || ''}
                                    onChangeText={(v) => updateProfile('macro_targets', { ...(currentMacroTargets || DEFAULT_MACRO_TARGETS), fat_g: v ? parseInt(v, 10) : 0 })}
                                    keyboardType="number-pad"
                                    placeholder="70"
                                    placeholderTextColor={theme.textLight}
                                />
                            </View>
                            <View style={styles.macroInlineItem}>
                                <Typography variant="caption" color={getMacroColor(theme, 'fiber_g')}>Fibres</Typography>
                                <TextInput
                                    style={[styles.input, styles.macroInlineInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                    value={currentMacroTargets?.fiber_g?.toString() || ''}
                                    onChangeText={(v) => updateProfile('macro_targets', { ...(currentMacroTargets || DEFAULT_MACRO_TARGETS), fiber_g: v ? parseInt(v, 10) : 0 })}
                                    keyboardType="number-pad"
                                    placeholder="30"
                                    placeholderTextColor={theme.textLight}
                                />
                            </View>
                        </View>
                    </View>
                )}

                {/* Section 2: Préférences culinaires */}
                {renderSectionHeader('Mes préférences culinaires', '🍽️', 'culinary')}
                {expandedSection === 'culinary' && (
                    <View style={[styles.sectionContent, { backgroundColor: theme.surface }]}>
                        {/* Preferred Foods */}
                        <Typography variant="bodySmall" style={styles.label}>Aliments favoris</Typography>
                        <View style={styles.addInputRow}>
                            <TextInput
                                style={[styles.input, { flex: 1, backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                value={foodInput}
                                onChangeText={setFoodInput}
                                placeholder="Ex: Poulet, Avocat..."
                                placeholderTextColor={theme.textLight}
                                onSubmitEditing={() => addFood('preferred_foods', foodInput, setFoodInput)}
                            />
                            <TouchableOpacity
                                style={[styles.addFoodButton, { backgroundColor: theme.primaryLight + '30' }]}
                                onPress={() => addFood('preferred_foods', foodInput, setFoodInput)}
                            >
                                <Ionicons name="add" size={24} color={theme.primary} />
                            </TouchableOpacity>
                        </View>
                        {Array.isArray(profile.preferred_foods) && profile.preferred_foods.length > 0 && (
                            <View style={styles.tagContainer}>
                                {profile.preferred_foods.map(food => (
                                    <TouchableOpacity
                                        key={food}
                                        style={[styles.tag, { backgroundColor: theme.success + '20' }]}
                                        onPress={() => toggleArrayItem('preferred_foods', food)}
                                    >
                                        <Typography variant="bodySmall">{food}</Typography>
                                        <Ionicons name="close" size={16} color={theme.textSecondary} />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        {/* Disliked Foods */}
                        <Typography variant="bodySmall" style={styles.label}>Aliments à éviter</Typography>
                        <View style={styles.addInputRow}>
                            <TextInput
                                style={[styles.input, { flex: 1, backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                value={dislikedInput}
                                onChangeText={setDislikedInput}
                                placeholder="Ex: Champignons, Olives..."
                                placeholderTextColor={theme.textLight}
                                onSubmitEditing={() => addFood('disliked_foods', dislikedInput, setDislikedInput)}
                            />
                            <TouchableOpacity
                                style={[styles.addFoodButton, { backgroundColor: theme.primaryLight + '30' }]}
                                onPress={() => addFood('disliked_foods', dislikedInput, setDislikedInput)}
                            >
                                <Ionicons name="add" size={24} color={theme.primary} />
                            </TouchableOpacity>
                        </View>
                        {Array.isArray(profile.disliked_foods) && profile.disliked_foods.length > 0 && (
                            <View style={styles.tagContainer}>
                                {profile.disliked_foods.map(food => (
                                    <TouchableOpacity
                                        key={food}
                                        style={[styles.tag, { backgroundColor: theme.error + '20' }]}
                                        onPress={() => toggleArrayItem('disliked_foods', food)}
                                    >
                                        <Typography variant="bodySmall">{food}</Typography>
                                        <Ionicons name="close" size={16} color={theme.textSecondary} />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        {/* Cuisines */}
                        <Typography variant="bodySmall" style={styles.label}>Cuisines préférées</Typography>
                        {renderChips(CUISINES, profile.cuisine_preferences, (item) => toggleArrayItem('cuisine_preferences', item))}

                        {/* Flavor Profile */}
                        <Typography variant="bodySmall" style={styles.label}>Profil de saveurs</Typography>
                        <View style={styles.flavorContainer}>
                            {[
                                { key: 'sweet', label: 'Sucré', icon: '🍬' },
                                { key: 'salty', label: 'Salé', icon: '🧂' },
                                { key: 'spicy', label: 'Épicé', icon: '🌶️' },
                                { key: 'sour', label: 'Acide', icon: '🍋' }
                            ].map(flavor => (
                                <View key={flavor.key} style={styles.flavorRow}>
                                    <Typography variant="bodySmall" style={styles.flavorLabel}>{flavor.icon} {flavor.label}</Typography>
                                    <Slider
                                        style={styles.slider}
                                        minimumValue={1}
                                        maximumValue={5}
                                        step={1}
                                        value={profile.flavor_profile[flavor.key as keyof FlavorProfile]}
                                        onValueChange={(v: number) => updateProfile('flavor_profile', {
                                            ...profile.flavor_profile,
                                            [flavor.key]: v
                                        })}
                                        minimumTrackTintColor={theme.primary}
                                        maximumTrackTintColor={theme.border}
                                        thumbTintColor={theme.primary}
                                    />
                                    <Typography variant="body" color={theme.primary} align="center" style={[styles.flavorValue, { fontWeight: '600' }]}>
                                        {profile.flavor_profile[flavor.key as keyof FlavorProfile]}
                                    </Typography>
                                </View>
                            ))}
                        </View>

                        {/* Cooking Skill */}
                        <Typography variant="bodySmall" style={styles.label}>Niveau de cuisine</Typography>
                        <View style={styles.optionsRow}>
                            {COOKING_SKILLS.map(skill => {
                                const isSelected = profile.cooking_skill === skill.value;
                                return (
                                    <TouchableOpacity
                                        key={skill.value}
                                        style={[
                                            styles.optionButton,
                                            { backgroundColor: theme.background, borderColor: theme.border },
                                            isSelected && { borderColor: theme.primary, backgroundColor: theme.primaryLight + '30' }
                                        ]}
                                        onPress={() => updateProfile('cooking_skill', skill.value as any)}
                                    >
                                        <Typography variant="heading" style={styles.optionIcon}>{skill.icon}</Typography>
                                        <Typography variant="caption" color={isSelected ? theme.primary : theme.textSecondary} style={isSelected ? { fontWeight: '600' } : undefined} align="center">
                                            {skill.label}
                                        </Typography>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Max Cooking Time */}
                        <Typography variant="bodySmall" style={styles.label}>Temps de préparation max</Typography>
                        <View style={styles.sliderContainer}>
                            <Slider
                                style={styles.fullSlider}
                                minimumValue={15}
                                maximumValue={120}
                                step={15}
                                value={profile.max_cooking_time}
                                onValueChange={(v: number) => updateProfile('max_cooking_time', v)}
                                minimumTrackTintColor={theme.primary}
                                maximumTrackTintColor={theme.border}
                                thumbTintColor={theme.primary}
                            />
                            <Typography variant="body" color={theme.primary} style={[styles.sliderValue, { fontWeight: '600' }]}>
                                {profile.max_cooking_time} min
                            </Typography>
                        </View>
                    </View>
                )}

                {/* Section 3: Restrictions */}
                {renderSectionHeader('Restrictions alimentaires', '⚠️', 'restrictions')}
                {expandedSection === 'restrictions' && (
                    <View style={[styles.sectionContent, { backgroundColor: theme.surface }]}>
                        {/* Dietary Restrictions */}
                        <Typography variant="bodySmall" style={styles.label}>Régimes alimentaires</Typography>
                        {renderChips(
                            DIETARY_OPTIONS.map(d => d.label),
                            profile.dietary_restrictions.map(r => DIETARY_OPTIONS.find(d => d.value === r)?.label || r),
                            (label) => {
                                const opt = DIETARY_OPTIONS.find(d => d.label === label);
                                if (opt) toggleArrayItem('dietary_restrictions', opt.value);
                            }
                        )}

                        {/* Allergies */}
                        <Typography variant="bodySmall" style={styles.label}>Allergies</Typography>
                        {renderChips(COMMON_ALLERGIES, profile.allergies, (item) => toggleArrayItem('allergies', item))}
                    </View>
                )}

                {/* Section 4: Budget & Organisation */}
                {renderSectionHeader('Budget & Organisation', '💰', 'budget')}
                {expandedSection === 'budget' && (
                    <View style={[styles.sectionContent, { backgroundColor: theme.surface }]}>
                        {/* Weekly Budget */}
                        <Typography variant="bodySmall" style={styles.label}>Budget hebdomadaire (€)</Typography>
                        <TextInput
                            style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                            value={profile.weekly_budget?.toString() || ''}
                            onChangeText={(v) => updateProfile('weekly_budget', v ? parseFloat(v) : null)}
                            keyboardType="decimal-pad"
                            placeholder="100"
                            placeholderTextColor={theme.textLight}
                        />

                        {/* Meals per day */}
                        <Typography variant="bodySmall" style={styles.label}>Repas par jour</Typography>
                        <View style={styles.mealsContainer}>
                            {[
                                { key: 'breakfast', label: 'Petit-déj', icon: '🥐' },
                                { key: 'lunch', label: 'Déjeuner', icon: '🥗' },
                                { key: 'snack', label: 'Goûter', icon: '🍪' },
                                { key: 'dinner', label: 'Dîner', icon: '🍽️' }
                            ].map(meal => {
                                const isSelected = !!profile.meals_per_day[meal.key as keyof MealsPerDay];
                                return (
                                    <TouchableOpacity
                                        key={meal.key}
                                        style={[
                                            styles.mealOption,
                                            { backgroundColor: theme.background, borderColor: theme.border },
                                            isSelected && { borderColor: theme.primary, backgroundColor: theme.primaryLight + '30' }
                                        ]}
                                        onPress={() => updateProfile('meals_per_day', {
                                            ...profile.meals_per_day,
                                            [meal.key]: !profile.meals_per_day[meal.key as keyof MealsPerDay]
                                        })}
                                    >
                                        <Typography variant="heading" style={{ fontSize: 28 }}>{meal.icon}</Typography>
                                        <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: Spacing.xs }}>{meal.label}</Typography>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Toggles */}
                        <View style={[styles.toggleRow, { borderBottomColor: theme.border }]}>
                            <View style={styles.toggleInfo}>
                                <Typography variant="body" style={{ fontWeight: '500' }}>Autoriser les répétitions</Typography>
                                <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: 2 }}>Même recette plusieurs fois/semaine</Typography>
                            </View>
                            <Switch
                                value={profile.allow_repetitions}
                                onValueChange={(v) => updateProfile('allow_repetitions', v)}
                                trackColor={{ false: theme.border, true: theme.primaryLight }}
                                thumbColor={profile.allow_repetitions ? theme.primary : theme.textLight}
                            />
                        </View>

                        <View style={[styles.toggleRow, { borderBottomColor: theme.border }]}>
                            <View style={styles.toggleInfo}>
                                <Typography variant="body" style={{ fontWeight: '500' }}>Privilégier mes favoris</Typography>
                                <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: 2 }}>Proposer plus souvent mes recettes préférées</Typography>
                            </View>
                            <Switch
                                value={profile.prefer_favorites}
                                onValueChange={(v) => updateProfile('prefer_favorites', v)}
                                trackColor={{ false: theme.border, true: theme.primaryLight }}
                                thumbColor={profile.prefer_favorites ? theme.primary : theme.textLight}
                            />
                        </View>
                    </View>
                )}

                {/* Section 5: Notes pour l'IA */}
                {renderSectionHeader('Notes pour l\'IA', '📝', 'notes')}
                {expandedSection === 'notes' && (
                    <View style={[styles.sectionContent, { backgroundColor: theme.surface }]}>
                        <Typography variant="bodySmall" color={theme.textSecondary} style={{ lineHeight: 20, marginBottom: Spacing.sm }}>
                            Écrivez ici des instructions ou préférences spéciales que l'IA prendra en compte
                            lors de la génération de vos repas.
                        </Typography>
                        <TextInput
                            style={[styles.input, styles.textArea, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                            value={profile.notes || ''}
                            onChangeText={(v) => updateProfile('notes', v || null)}
                            placeholder="Ex: Je préfère les repas simples en semaine et des recettes plus élaborées le week-end..."
                            placeholderTextColor={theme.textLight}
                            multiline
                            numberOfLines={4}
                            textAlignVertical="top"
                        />
                    </View>
                )}

                <View style={styles.bottomPadding} />
            </ScrollView>
        </KeyboardAvoidingView >
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: SemanticSpacing.ScreenPadding,
        paddingTop: Platform.OS === 'ios' ? 60 : Spacing.xl
    },
    saveButton: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm
    },
    content: {
        flex: 1
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        marginTop: Spacing.sm,
        borderRadius: BorderRadius.xl,
        marginHorizontal: SemanticSpacing.ScreenPadding
    },
    sectionIcon: {
        marginRight: Spacing.sm
    },
    sectionContent: {
        padding: SemanticSpacing.ScreenPadding,
        marginHorizontal: SemanticSpacing.ScreenPadding,
        marginTop: 2,
        borderBottomLeftRadius: BorderRadius.xl,
        borderBottomRightRadius: BorderRadius.xl
    },
    label: {
        fontWeight: '600',
        marginBottom: Spacing.xs,
        marginTop: Spacing.md
    },
    input: {
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        borderWidth: 1,
        height: 52
    },
    textArea: {
        minHeight: 100,
        height: undefined,
        textAlignVertical: 'top'
    },
    row: {
        flexDirection: 'row',
        gap: Spacing.md
    },
    macrosInlineRow: {
        flexDirection: 'row',
        gap: Spacing.xs,
        alignItems: 'flex-start'
    },
    macroInlineItem: {
        flex: 1
    },
    macroInlineInput: {
        height: 46,
        paddingHorizontal: Spacing.sm
    },
    halfInput: {
        flex: 1
    },
    optionsRow: {
        flexDirection: 'row',
        gap: Spacing.sm,
        flexWrap: 'wrap'
    },
    optionButton: {
        flex: 1,
        minWidth: 80,
        alignItems: 'center',
        padding: Spacing.sm,
        borderRadius: BorderRadius.xl,
        borderWidth: 2
    },
    optionIcon: {
        marginBottom: Spacing.xs
    },
    activityGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.sm
    },
    activityCard: {
        width: '48%',
        padding: Spacing.sm,
        borderRadius: BorderRadius.xl,
        borderWidth: 2,
        alignItems: 'center'
    },
    activityLabel: {
        marginTop: Spacing.xs
    },
    chipsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.xs
    },
    chip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.full,
        borderWidth: 1
    },
    addInputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm
    },
    addFoodButton: {
        width: 52,
        height: 52,
        borderRadius: BorderRadius.xl,
        justifyContent: 'center',
        alignItems: 'center'
    },
    tagContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.xs,
        marginTop: Spacing.sm
    },
    tag: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.full,
        gap: Spacing.xs
    },
    flavorContainer: {
        gap: Spacing.sm
    },
    flavorRow: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    flavorLabel: {
        width: 90
    },
    slider: {
        flex: 1,
        height: 40
    },
    fullSlider: {
        flex: 1,
        height: 40
    },
    flavorValue: {
        width: 30
    },
    sliderContainer: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    sliderValue: {
        width: 70,
        textAlign: 'right'
    },
    mealsContainer: {
        flexDirection: 'row',
        gap: Spacing.sm
    },
    mealOption: {
        flex: 1,
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.xl,
        borderWidth: 2
    },
    toggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: Spacing.md,
        borderBottomWidth: 1
    },
    toggleInfo: {
        flex: 1
    },
    bottomPadding: {
        height: 100
    }
});

export default EditProfileScreen;
