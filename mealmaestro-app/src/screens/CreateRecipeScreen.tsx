import React, { useState, useEffect } from 'react';
import {
    View, StyleSheet, ScrollView, TextInput,
    TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
    Modal, Image
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants';
import { Typography } from '../components';
import { recipeService, ingredientService } from '../services';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRecipeGenerationStore } from '../stores/recipeGenerationStore';
import { Ingredient, Recipe } from '../types';
import { useTheme, useToast } from '../contexts';
import { logger } from '../utils/logger';
import { formatMacros } from '../utils/nutrition';
import { convertUnit, REFERENCE_UNIT_GROUPS, normalizeUnit } from '../utils/units';
import { BasicInfoForm } from '../components/CreateRecipe/BasicInfoForm';
import { IngredientsForm } from '../components/CreateRecipe/IngredientsForm';
import { StepsForm } from '../components/CreateRecipe/StepsForm';
import { ImagePickerSection } from '../components/CreateRecipe/ImagePickerSection';

type Step = 'info' | 'ingredients' | 'steps' | 'review';

interface RecipeIngredientForm {
    ingredient_id: string;
    ingredient_name: string;
    quantity: number;
    unit: string;
    is_optional: boolean;
    calories?: number; // Per 100g
    nutrition?: { // Per 100g
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fiber_g?: number;
    } | null;
}

interface RecipeStepForm {
    instruction: string;
    duration_min: number | null;
}

interface RouteParams {
    recipeId?: string;
    aiData?: any;
    imageUri?: string;
}

const CreateRecipeScreen = () => {
    const navigation = useNavigation();
    const route = useRoute();
    const { theme } = useTheme();
    const { showSuccess, showError, showWarning } = useToast();
    const insets = useSafeAreaInsets();
    const params = route.params as RouteParams | undefined;
    const isEditMode = !!params?.recipeId;
    const { startGeneration, startImageGeneration, isGenerating: isAIGenerating } = useRecipeGenerationStore();

    const safeParseNutrition = (data: any) => {
        if (!data) return null;
        if (typeof data === 'string') {
            try {
                return JSON.parse(data);
            } catch (e) {
                logger.error('Failed to parse nutrition JSON:', e);
                return null;
            }
        }
        return data;
    };

    const [currentStep, setCurrentStep] = useState<Step>('info');
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(isEditMode);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<Ingredient[]>([]);
    const [searching, setSearching] = useState(false);

    // Sélecteur d'unité
    const [unitPickerIndex, setUnitPickerIndex] = useState<number | null>(null);

    // IA Import State
    const [aiLoading, setAiLoading] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [importUrl, setImportUrl] = useState('');

    // Données du formulaire
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('plat');
    const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('easy');
    const [prepTime, setPrepTime] = useState('15');
    const [cookTime, setCookTime] = useState('30');
    const [servings, setServings] = useState('1');
    const [ingredients, setIngredients] = useState<RecipeIngredientForm[]>([]);
    const [steps, setSteps] = useState<RecipeStepForm[]>([{ instruction: '', duration_min: null }]);
    const [recipeImage, setRecipeImage] = useState<string | null>(params?.imageUri ?? null);
    const [videoUrl, setVideoUrl] = useState('');

    // ======= Image Processing Helper =======
    const processImage = async (uri: string): Promise<string> => {
        try {
            // Resize to max width 1080px and compress to 70% quality JPEG
            // This significantly reduces payload size for base64 uploads
            const manipResult = await manipulateAsync(
                uri,
                [{ resize: { width: 1080 } }],
                { compress: 0.7, format: SaveFormat.JPEG }
            );
            return manipResult.uri;
        } catch (error) {
            logger.error('Error manipulating image:', error);
            return uri; // Return original if manipulation fails
        }
    };

    // ======= AI Import Functions =======
    const analyzeImage = async (uri: string) => {
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        // Lance l'analyse en arrière-plan via le store global
        startImageGeneration(uri);
        // Ferme l'écran pour permettre à l'utilisateur de naviguer librement
        navigation.goBack();
    };

    const handleImportFromImage = async () => {
        const options: ImagePicker.ImagePickerOptions = {
            mediaTypes: ['images'],
            quality: 0.8,
        };

        const handleResult = async (result: ImagePicker.ImagePickerResult) => {
            if (!result.canceled && result.assets[0]) {
                const processedUri = await processImage(result.assets[0].uri);
                analyzeImage(processedUri);
            }
        };

        if (Platform.OS === 'web') {
            const result = await ImagePicker.launchImageLibraryAsync(options);
            handleResult(result);
            return;
        }

        Alert.alert(
            "Importer une recette",
            "Choisissez la source de l'image",
            [
                { text: "Annuler", style: "cancel" },
                {
                    text: "Caméra 📸",
                    onPress: async () => {
                        try {
                            const result = await ImagePicker.launchCameraAsync(options);
                            handleResult(result);
                        } catch (e) {
                            logger.error('Camera Error:', e);
                            showError('Impossible d\'ouvrir la caméra');
                        }
                    }
                },
                {
                    text: "Galerie 🖼️",
                    onPress: async () => {
                        const result = await ImagePicker.launchImageLibraryAsync(options);
                        handleResult(result);
                    }
                }
            ]
        );
    };

    const handleGenerateFromText = async () => {
        if (!importUrl.trim() || importUrl.trim().length < 3) {
            showError('Décrivez votre recette (ex: poulet curry 3 personnes)');
            return;
        }

        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }

        const prompt = importUrl.trim();
        setImportUrl('');
        setShowImportModal(false);

        // Lance la génération en arrière-plan via le store global
        startGeneration(prompt);

        // Ferme l'écran pour que l'utilisateur puisse naviguer librement
        navigation.goBack();
    };

    // Fonction pour choisir une image de couverture manuellement
    // Fonction pour choisir une image de couverture manuellement
    const pickRecipeImage = async () => {
        const options: ImagePicker.ImagePickerOptions = {
            mediaTypes: ['images'],
            quality: 0.8,
        };

        const handleResult = async (result: ImagePicker.ImagePickerResult) => {
            if (!result.canceled && result.assets[0]) {
                const processedUri = await processImage(result.assets[0].uri);
                setRecipeImage(processedUri);
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        };

        if (Platform.OS === 'web') {
            try {
                const result = await ImagePicker.launchImageLibraryAsync(options);
                handleResult(result);
            } catch (error) {
                logger.error('Image Picker Error:', error);
                showError('Erreur lors de la sélection de l\'image');
            }
            return;
        }

        Alert.alert(
            "Photo de couverture",
            "Choisissez la source de l'image",
            [
                { text: "Annuler", style: "cancel" },
                {
                    text: "Caméra 📸",
                    onPress: async () => {
                        try {
                            const result = await ImagePicker.launchCameraAsync(options);
                            handleResult(result);
                        } catch (e) {
                            logger.error('Camera Error:', e);
                            showError('Impossible d\'ouvrir la caméra');
                        }
                    }
                },
                {
                    text: "Galerie 🖼️",
                    onPress: async () => {
                        try {
                            const result = await ImagePicker.launchImageLibraryAsync(options);
                            handleResult(result);
                        } catch (e) {
                            logger.error('Gallery Error:', e);
                        }
                    }
                }
            ]
        );
    };

    const VALID_CATEGORIES = ['plat', 'entree', 'dessert', 'breakfast', 'drink', 'snack'];

    const normalizeCategory = (cat: string): string => {
        if (!cat) return 'plat';
        const c = cat.toLowerCase().trim();
        if (VALID_CATEGORIES.includes(c)) return c;
        const map: Record<string, string> = {
            'entrée': 'entree', 'entree': 'entree', 'starter': 'entree', 'appetizer': 'entree',
            'petit-déjeuner': 'breakfast', 'petit déjeuner': 'breakfast', 'brunch': 'breakfast',
            'boisson': 'drink', 'boissons': 'drink', 'beverage': 'drink',
            'en-cas': 'snack', 'encas': 'snack', 'goûter': 'snack',
            'lunch': 'plat', 'dinner': 'plat', 'diner': 'plat', 'dîner': 'plat',
            'main': 'plat', 'main course': 'plat', 'plat principal': 'plat',
        };
        return map[c] || 'plat';
    };

    const normalizeDifficulty = (diff: string): 'easy' | 'medium' | 'hard' => {
        if (!diff) return 'easy';
        const d = diff.toLowerCase().trim();
        if (['easy', 'medium', 'hard'].includes(d)) return d as 'easy' | 'medium' | 'hard';
        const map: Record<string, 'easy' | 'medium' | 'hard'> = {
            'facile': 'easy', 'simple': 'easy',
            'moyen': 'medium', 'moyenne': 'medium', 'intermédiaire': 'medium', 'intermediate': 'medium',
            'difficile': 'hard', 'complexe': 'hard', 'advanced': 'hard',
        };
        return map[d] || 'easy';
    };

    const fillFormFromAI = async (data: any) => {
        // Fill basic info
        if (data.title) setTitle(data.title);
        if (data.description) setDescription(data.description);
        if (data.prep_time_min) setPrepTime(String(data.prep_time_min));
        if (data.cook_time_min) setCookTime(String(data.cook_time_min));
        if (data.servings) setServings(String(data.servings));
        if (data.category) setCategory(normalizeCategory(data.category));
        if (data.difficulty) setDifficulty(normalizeDifficulty(data.difficulty));

        // Fill ingredients (try to resolve with DB)
        if (data.ingredients && Array.isArray(data.ingredients)) {
            const resolvedIngredients: RecipeIngredientForm[] = await Promise.all(
                data.ingredients.map(async (ing: any, index: number) => {
                    const name = ing.ingredient_name || ing.name || 'Ingrédient';

                    try {
                        // Chercher une correspondance exacte ou proche
                        const searchRes = await ingredientService.search(name, 1);
                        const match = searchRes.data.find(i =>
                            i.name.toLowerCase() === name.toLowerCase() ||
                            i.name.toLowerCase().includes(name.toLowerCase())
                        );

                        if (match) {
                            const nutrition = safeParseNutrition(match.nutrition_per_100g);
                            const rawUnit = ing.unit || match.default_unit || 'g';
                            return {
                                ingredient_id: match.id,
                                ingredient_name: match.name,
                                quantity: parseFloat(String(ing.quantity)) || 1,
                                unit: normalizeUnit(rawUnit, normalizeUnit(match.default_unit || 'g')),
                                is_optional: false,
                                calories: nutrition?.calories,
                                nutrition: nutrition
                            };
                        }
                    } catch (e) {
                        logger.info('Could not resolve ingredient:', name);
                    }

                    return {
                        ingredient_id: `temp_${index}`,
                        ingredient_name: name,
                        quantity: parseFloat(String(ing.quantity)) || 1,
                        unit: normalizeUnit(ing.unit || 'g'),
                        is_optional: false
                    };
                })
            );
            setIngredients(resolvedIngredients);

            // Avertir si des ingrédients n'ont pas été trouvés dans la BD
            const unresolvedCount = resolvedIngredients.filter(i => i.ingredient_id.startsWith('temp_')).length;
            if (unresolvedCount > 0) {
                showWarning(`${unresolvedCount} ingrédient(s) non trouvé(s) dans la base. Remplacez-les ou retirez-les avant de sauvegarder.`);
            }
        }

        // Fill steps
        if (data.steps && Array.isArray(data.steps)) {
            const mappedSteps: RecipeStepForm[] = data.steps.map((step: any) => ({
                instruction: step.instruction || step,
                duration_min: step.duration_min || null
            }));
            setSteps(mappedSteps);
        }
    };

    // Charger la recette en mode édition, ou pré-remplir depuis les données IA
    useEffect(() => {
        if (isEditMode && params?.recipeId) {
            loadRecipe(params.recipeId);
        } else if (params?.aiData) {
            fillFormFromAI(params.aiData);
        }
    }, [isEditMode, params?.recipeId, params?.aiData]);

    const loadRecipe = async (recipeId: string) => {
        try {
            setInitialLoading(true);
            const response = await recipeService.getById(recipeId);
            const recipe = response.data;

            setTitle(recipe.title);
            setDescription(recipe.description || '');
            setCategory(recipe.category || 'plat');
            setDifficulty(recipe.difficulty || 'easy');
            setPrepTime(String(recipe.prep_time_min || 15));
            setCookTime(String(recipe.cook_time_min || 30));
            setServings(String(recipe.servings || 4));
            if (recipe.video_url) setVideoUrl(recipe.video_url);

            const recipeIngredients = recipe.ingredients;
            if (recipeIngredients && recipeIngredients.length > 0) {
                setIngredients(recipeIngredients.map((ing: any) => {
                    const nutrition = safeParseNutrition(ing.ingredient?.nutrition_per_100g);
                    return {
                        ingredient_id: ing.ingredient_id || ing.ingredient?.id || '',
                        ingredient_name: ing.ingredient?.name || ing.name || '',
                        quantity: ing.quantity || 1,
                        unit: normalizeUnit(ing.unit || 'pièce'),
                        is_optional: ing.is_optional || false,
                        calories: nutrition?.calories,
                        nutrition: nutrition
                    };
                }));
            }

            if (recipe.steps && recipe.steps.length > 0) {
                setSteps(recipe.steps.map((step: any) => ({
                    instruction: step.instruction || '',
                    duration_min: step.duration_min || null
                })));
            }
        } catch (error) {
            logger.error('Error loading recipe:', error);
        } finally {
            setInitialLoading(false);
        }
    };

    const categories = [
        { id: 'plat', label: '🍽️ Plat' },
        { id: 'entree', label: '🥗 Entrée' },
        { id: 'dessert', label: '🍰 Dessert' },
        { id: 'breakfast', label: '🥐 Petit-déj' },
        { id: 'drink', label: '🥤 Boisson' },
        { id: 'snack', label: '🍿 Snack' }
    ];

    const difficulties = [
        { id: 'easy', label: '🟢 Facile' },
        { id: 'medium', label: '🟡 Moyen' },
        { id: 'hard', label: '🔴 Difficile' }
    ];

    // Recherche d'ingrédients
    useEffect(() => {
        const searchIngredients = async () => {
            if (searchQuery.length < 2) {
                setSearchResults([]);
                return;
            }
            try {
                setSearching(true);
                const response = await ingredientService.search(searchQuery, 10);
                setSearchResults(response.data);
            } catch (error) {
                logger.info('Error searching ingredients:', error);
            } finally {
                setSearching(false);
            }
        };

        const debounce = setTimeout(searchIngredients, 300);
        return () => clearTimeout(debounce);
    }, [searchQuery]);

    const addIngredient = (ingredient: Ingredient) => {
        const nutrition = safeParseNutrition(ingredient.nutrition_per_100g);
        const defaultUnit = normalizeUnit(ingredient.default_unit || 'g');
        setIngredients([...ingredients, {
            ingredient_id: ingredient.id,
            ingredient_name: ingredient.name,
            quantity: 1,
            unit: defaultUnit,
            is_optional: false,
            calories: nutrition?.calories,
            nutrition: nutrition
        }]);
        setSearchQuery('');
        setSearchResults([]);
    };

    const updateIngredient = (index: number, field: string, value: any) => {
        const updated = [...ingredients];
        (updated[index] as any)[field] = value;
        setIngredients(updated);
    };

    /** Change l'unité d'un ingrédient en convertissant la quantité si possible */
    const handleUnitChange = (index: number, newUnit: string) => {
        const ing = ingredients[index];
        const converted = convertUnit(ing.quantity, ing.unit, newUnit);
        const updated = [...ingredients];
        updated[index] = {
            ...updated[index],
            unit: newUnit,
            quantity: converted !== null ? parseFloat(converted.toFixed(4)) : ing.quantity,
        };
        setIngredients(updated);
        setUnitPickerIndex(null);
    };

    const removeIngredient = (index: number) => {
        setIngredients(ingredients.filter((_, i) => i !== index));
    };

    const addStep = () => {
        setSteps([...steps, { instruction: '', duration_min: null }]);
    };

    const updateStep = (index: number, field: string, value: any) => {
        const updated = [...steps];
        (updated[index] as any)[field] = value;
        setSteps(updated);
    };

    const removeStep = (index: number) => {
        if (steps.length > 1) {
            setSteps(steps.filter((_, i) => i !== index));
        }
    };

    const validateStep = (): boolean => {
        switch (currentStep) {
            case 'info':
                return title.trim().length >= 3;
            case 'ingredients':
                return ingredients.length >= 1;
            case 'steps':
                return steps.some(s => s.instruction.trim().length > 0);
            default:
                return true;
        }
    };

    const nextStep = () => {
        if (!validateStep()) {
            Alert.alert('Attention', 'Veuillez remplir les champs obligatoires');
            return;
        }
        const stepOrder: Step[] = ['info', 'ingredients', 'steps', 'review'];
        const currentIndex = stepOrder.indexOf(currentStep);
        if (currentIndex < stepOrder.length - 1) {
            setCurrentStep(stepOrder[currentIndex + 1]);
        }
    };

    const prevStep = () => {
        const stepOrder: Step[] = ['info', 'ingredients', 'steps', 'review'];
        const currentIndex = stepOrder.indexOf(currentStep);
        if (currentIndex > 0) {
            setCurrentStep(stepOrder[currentIndex - 1]);
        } else {
            navigation.goBack();
        }
    };

    // Fonction utilitaire pour convertir URI en Base64 (Compatible Web & Native)
    const uriToBase64 = async (uri: string): Promise<string | null> => {
        try {
            const response = await fetch(uri);
            const blob = await response.blob();
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (error) {
            logger.error('Error converting image to base64:', error);
            return null;
        }
    };

    const handleSubmit = async () => {
        try {
            setLoading(true);
            logger.info(`=== ${isEditMode ? 'Mise à jour' : 'Création'} recette ===`);

            let finalImage = recipeImage;
            // Convertir image locale en base64 pour envoi si ce n'est pas déjà une URL distante
            if (recipeImage && !recipeImage.startsWith('http') && !recipeImage.startsWith('/')) {
                const base64 = await uriToBase64(recipeImage);
                if (base64) {
                    finalImage = base64;
                    logger.info('Image convertie avec succès (taille: ' + finalImage.length + ')');
                }
            }

            // Calculer la nutrition totale
            let computedNutrition = null;
            if (ingredients.some(i => i.nutrition)) {
                let totalCals = 0, totalP = 0, totalC = 0, totalF = 0, totalFiber = 0;

                const getGramFactor = (unit: string): number => {
                    const u = unit.toLowerCase().trim();
                    if (['g', 'gr', 'gramme', 'grammes'].includes(u)) return 1;
                    if (['kg', 'kilo', 'kilogramme'].includes(u)) return 1000;
                    if (['ml', 'millilitre'].includes(u)) return 1;
                    if (['cl', 'centilitre'].includes(u)) return 10;
                    if (['l', 'litre'].includes(u)) return 1000;
                    if (['c.à.s', 'cas', 'cuillère à soupe', 'cs'].includes(u)) return 15;
                    if (['c.à.c', 'cac', 'cuillère à café', 'cc'].includes(u)) return 5;
                    if (['pincée'].includes(u)) return 1;
                    return 0; // Unknown (piece, tranche, etc.) -> ignored for now
                };

                ingredients.forEach(ing => {
                    if (ing.nutrition) {
                        // Si l'unité est inconnue (ex: pièce), on assume 100g par défaut pour l'instant OU on ignore ?
                        // Pour le MVP, on ignore si pas de conversion
                        const weightInGrams = ing.quantity * getGramFactor(ing.unit);
                        if (weightInGrams > 0) {
                            const ratio = weightInGrams / 100;
                            totalCals += (ing.nutrition.calories || 0) * ratio;
                            totalP += (ing.nutrition.protein_g || 0) * ratio;
                            totalC += (ing.nutrition.carbs_g || 0) * ratio;
                            totalF += (ing.nutrition.fat_g || 0) * ratio;
                            totalFiber += (ing.nutrition.fiber_g || 0) * ratio;
                        }
                    }
                });

                const serv = parseInt(servings) || 1;
                computedNutrition = {
                    calories: totalCals / serv,
                    protein_g: totalP / serv,
                    carbs_g: totalC / serv,
                    fat_g: totalF / serv,
                    fiber_g: totalFiber / serv
                };
            }

            const recipeData = {
                title,
                description: description || undefined,
                image_url: finalImage || undefined,
                video_url: videoUrl.trim() || undefined,
                category,
                difficulty,
                prep_time_min: parseInt(prepTime) || 0,
                cook_time_min: parseInt(cookTime) || 0,
                servings: parseInt(servings) || 1,
                nutrition_per_serving: computedNutrition,
                is_public: false,
                ingredients: ingredients
                    .filter(ing => !ing.ingredient_id?.startsWith('temp_'))
                    .map(ing => ({
                        ingredient_id: ing.ingredient_id,
                        ingredient_name: ing.ingredient_name,
                        quantity: parseFloat(String(ing.quantity)) || 0,
                        unit: ing.unit,
                        is_optional: ing.is_optional
                    })),
                steps: steps
                    .filter(s => s.instruction.trim())
                    .map((s, index) => ({
                        step_number: index + 1,
                        instruction: s.instruction,
                        duration_min: s.duration_min || undefined
                    }))
            };

            logger.info('Données à envoyer:', JSON.stringify(recipeData, null, 2));

            if (isEditMode && params?.recipeId) {
                await recipeService.update(params.recipeId, recipeData);
                logger.info('Recette mise à jour');
            } else {
                await recipeService.create(recipeData);
                logger.info('Recette créée');
            }

            const successMessage = isEditMode ? 'Recette modifiée avec succès !' : 'Recette créée avec succès !';

            if (Platform.OS === 'web') {
                window.alert(successMessage);
                navigation.goBack();
            } else {
                Alert.alert('Succès', successMessage, [
                    { text: 'OK', onPress: () => navigation.goBack() }
                ]);
            }
        } catch (error: any) {
            logger.error('Error saving recipe:', error);
            logger.error('Error response:', error.response?.data);

            const errorMessage = error.response?.data?.error?.message || 'Impossible de sauvegarder la recette';

            if (Platform.OS === 'web') {
                window.alert('Erreur: ' + errorMessage);
            } else {
                Alert.alert('Erreur', errorMessage);
            }
        } finally {
            setLoading(false);
            logger.info('=== Fin opération ===');
        }
    };

    const renderStepIndicator = () => (
        <View style={[styles.stepIndicator, { backgroundColor: theme.surface }]}>
            {['info', 'ingredients', 'steps', 'review'].map((step, index) => (
                <View key={step} style={styles.stepItem}>
                    <View style={[
                        styles.stepBubble,
                        { backgroundColor: theme.border },
                        currentStep === step && { backgroundColor: theme.primary },
                        ['info', 'ingredients', 'steps', 'review'].indexOf(currentStep) > index && { backgroundColor: theme.success }
                    ]}>
                        <Typography
                            variant="label"
                            color={
                                (currentStep === step || ['info', 'ingredients', 'steps', 'review'].indexOf(currentStep) > index)
                                    ? theme.onPrimary
                                    : theme.textSecondary
                            }
                            style={{ textTransform: 'none', letterSpacing: 0 }}
                        >
                            {index + 1}
                        </Typography>
                    </View>
                    {index < 3 && <View style={[
                        styles.stepLine,
                        { backgroundColor: theme.border },
                        ['info', 'ingredients', 'steps', 'review'].indexOf(currentStep) > index && { backgroundColor: theme.success }
                    ]} />}
                </View>
            ))}
        </View>
    );

    const renderInfoStep = () => (
        <View>
            <ImagePickerSection
                recipeImage={recipeImage}
                setRecipeImage={setRecipeImage}
                aiLoading={aiLoading || isAIGenerating}
                handleImportFromImage={handleImportFromImage}
                setShowImportModal={setShowImportModal}
                pickRecipeImage={pickRecipeImage}
                theme={theme}
            />
            <BasicInfoForm
                title={title}
                setTitle={setTitle}
                description={description}
                setDescription={setDescription}
                videoUrl={videoUrl}
                setVideoUrl={setVideoUrl}
                category={category}
                setCategory={setCategory}
                categories={categories}
                difficulty={difficulty}
                setDifficulty={setDifficulty}
                difficulties={difficulties}
                prepTime={prepTime}
                setPrepTime={setPrepTime}
                cookTime={cookTime}
                setCookTime={setCookTime}
                servings={servings}
                setServings={setServings}
                theme={theme}
            />
        </View>
    );

    const renderIngredientsStep = () => (
        <IngredientsForm
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            searching={searching}
            searchResults={searchResults}
            addIngredient={addIngredient}
            ingredients={ingredients}
            updateIngredient={updateIngredient}
            setUnitPickerIndex={setUnitPickerIndex}
            removeIngredient={removeIngredient}
            theme={theme}
        />
    );

    const renderStepsStep = () => (
        <StepsForm
            steps={steps}
            updateStep={updateStep}
            removeStep={removeStep}
            addStep={addStep}
            theme={theme}
        />
    );

    const renderReviewStep = () => (
        <View style={styles.formSection}>
            <Typography variant="heading" style={{ marginBottom: Spacing.lg }}>{'📋 Récapitulatif'}</Typography>
            <View style={[styles.reviewCard, { backgroundColor: theme.surface }]}>
                <Typography variant="heading" style={{ marginBottom: Spacing.xs }}>{title}</Typography>
                {description ? <Typography variant="body" color={theme.textSecondary} style={{ marginBottom: Spacing.md }}>{description}</Typography> : null}
                <View style={styles.reviewMeta}>
                    <Typography variant="bodySmall" color={theme.textSecondary}>{'📁 '}{category}</Typography>
                    <Typography variant="bodySmall" color={theme.textSecondary}>{'⏱️ '}{parseInt(prepTime) + parseInt(cookTime)}{' min'}</Typography>
                    <Typography variant="bodySmall" color={theme.textSecondary}>{'👥 '}{servings}{' pers.'}</Typography>
                </View>
            </View>
            {ingredients.some(ing => ing.ingredient_id?.startsWith('temp_')) && (
                <View style={[styles.warningBanner, { backgroundColor: theme.warning + '15', borderColor: theme.warning }]}>
                    <Ionicons name="warning" size={18} color={theme.warning} />
                    <Typography variant="bodySmall" color={theme.warning} style={{ flex: 1 }}>
                        {ingredients.filter(ing => ing.ingredient_id?.startsWith('temp_')).length} ingrédient(s) seront ignorés à la sauvegarde
                    </Typography>
                </View>
            )}
            <View style={styles.reviewSection}>
                <Typography variant="subheading" style={{ marginBottom: Spacing.sm }}>{'🥕 '}{ingredients.length}{' ingrédient(s)'}</Typography>
                {ingredients.map((ing, i) => (
                    <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xs }}>
                        {ing.ingredient_id?.startsWith('temp_') && (
                            <Ionicons name="warning" size={12} color={theme.warning} style={{ marginRight: 4 }} />
                        )}
                        <Typography
                            variant="bodySmall"
                            color={ing.ingredient_id?.startsWith('temp_') ? theme.warning : theme.textSecondary}
                        >
                            {'• '}{ing.quantity}{' '}{ing.unit}{' '}{ing.ingredient_name}
                        </Typography>
                    </View>
                ))}
            </View>
            <View style={styles.reviewSection}>
                <Typography variant="subheading" style={{ marginBottom: Spacing.sm }}>{'👨‍🍳 '}{steps.filter(s => s.instruction).length}{' étape(s)'}</Typography>
                {steps.filter(s => s.instruction).map((step, i) => (
                    <Typography key={i} variant="bodySmall" color={theme.textSecondary} style={{ marginBottom: Spacing.xs }}>{i + 1}{'. '}{step.instruction.length > 50 ? step.instruction.substring(0, 50) + '...' : step.instruction}</Typography>
                ))}
            </View>
        </View>
    );

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: theme.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            {/* Header */}
            <View style={[styles.header, { backgroundColor: theme.surface }]}>
                <TouchableOpacity onPress={prevStep} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={theme.text} />
                </TouchableOpacity>
                <Typography variant="heading">Nouvelle recette</Typography>
                <View style={{ width: 40 }} />
            </View>

            {renderStepIndicator()}

            <ScrollView style={[styles.content]} showsVerticalScrollIndicator={false}>
                {currentStep === 'info' && renderInfoStep()}
                {currentStep === 'ingredients' && renderIngredientsStep()}
                {currentStep === 'steps' && renderStepsStep()}
                {currentStep === 'review' && renderReviewStep()}
            </ScrollView>

            {/* Footer avec boutons */}
            <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 16) }]}>
                {currentStep !== 'review' ? (
                    <TouchableOpacity
                        style={[styles.nextButton, { backgroundColor: theme.primary }, !validateStep() && styles.buttonDisabled]}
                        onPress={nextStep}
                        disabled={!validateStep()}
                    >
                        <Typography variant="body" color={theme.onPrimary} style={{ fontWeight: '600' }}>Continuer</Typography>
                        <Ionicons name="arrow-forward" size={20} color={theme.onPrimary} />
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity
                        style={[styles.submitButton, { backgroundColor: theme.success }, loading && styles.buttonDisabled]}
                        onPress={handleSubmit}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color={theme.onPrimary} />
                        ) : (
                            <>
                                <Ionicons name="checkmark-circle" size={20} color={theme.onPrimary} />
                                <Typography variant="body" color={theme.onPrimary} style={{ fontWeight: '600' }}>Créer la recette</Typography>
                            </>
                        )}
                    </TouchableOpacity>
                )}
            </View>

            {/* Text Generation Modal */}
            <Modal
                visible={showImportModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowImportModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
                        <Typography variant="subheading" align="center" style={{ marginBottom: Spacing.md }}>{'🪄 Générer une recette'}</Typography>
                        <TextInput
                            style={[styles.modalInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                            value={importUrl}
                            onChangeText={setImportUrl}
                            placeholder="Ex: poulet curry 3 personnes sportives"
                            placeholderTextColor={theme.textLight}
                            autoCapitalize="none"
                            autoCorrect={false}
                        />
                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalCancelButton, { backgroundColor: theme.border }]}
                                onPress={() => {
                                    setShowImportModal(false);
                                    setImportUrl('');
                                }}
                            >
                                <Typography variant="body" color={theme.text} style={{ fontWeight: '500' }}>Annuler</Typography>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalConfirmButton, { backgroundColor: theme.primary }]}
                                onPress={handleGenerateFromText}
                            >
                                <Typography variant="body" color={theme.onPrimary} style={{ fontWeight: '500' }}>Générer</Typography>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Sélecteur d'unité */}
            <Modal
                visible={unitPickerIndex !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setUnitPickerIndex(null)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setUnitPickerIndex(null)}
                >
                    <TouchableOpacity activeOpacity={1} onPress={e => e.stopPropagation()}>
                        <View style={[styles.unitPickerModal, { backgroundColor: theme.surface }]}>
                            <Typography variant="subheading" align="center" style={{ marginBottom: Spacing.lg }}>
                                Choisir une unité
                            </Typography>
                            {REFERENCE_UNIT_GROUPS.map(group => (
                                <View key={group.label} style={{ marginBottom: Spacing.md }}>
                                    <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.sm }}>
                                        {group.label.toUpperCase()}
                                    </Typography>
                                    <View style={styles.unitChipRow}>
                                        {(group.units as unknown as string[]).map(unit => {
                                            const isSelected = unitPickerIndex !== null && ingredients[unitPickerIndex]?.unit === unit;
                                            return (
                                                <TouchableOpacity
                                                    key={unit}
                                                    style={[
                                                        styles.unitChip,
                                                        {
                                                            backgroundColor: isSelected ? theme.primary : theme.background,
                                                            borderColor: isSelected ? theme.primary : theme.border,
                                                        }
                                                    ]}
                                                    onPress={() => unitPickerIndex !== null && handleUnitChange(unitPickerIndex, unit)}
                                                    accessibilityLabel={unit}
                                                    accessibilityState={{ selected: isSelected }}
                                                >
                                                    <Typography
                                                        variant="body"
                                                        color={isSelected ? theme.onPrimary : theme.text}
                                                        style={{ fontWeight: isSelected ? '600' : '400', fontSize: 14 }}
                                                    >
                                                        {unit}
                                                    </Typography>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            ))}
                            <TouchableOpacity
                                style={[styles.modalCancelButton, { backgroundColor: theme.border, marginTop: Spacing.sm }]}
                                onPress={() => setUnitPickerIndex(null)}
                            >
                                <Typography variant="body" color={theme.text} style={{ fontWeight: '500' }}>Annuler</Typography>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: SemanticSpacing.ScreenPadding,
        paddingTop: 50,
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    stepIndicator: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: Spacing.md,
    },
    stepItem: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    stepBubble: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    stepLine: {
        width: 40,
        height: 2,
        marginHorizontal: Spacing.xs,
    },
    content: {
        flex: 1,
        padding: SemanticSpacing.ScreenPadding,
    },
    formSection: {
        marginBottom: SemanticSpacing.SectionGap,
    },
    input: {
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        height: 52,
        borderWidth: 1,
    },
    textArea: {
        minHeight: 80,
        height: undefined,
        textAlignVertical: 'top',
        borderRadius: BorderRadius.xl,
    },


    unitPickerModal: {
        borderRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
        width: 300,
        maxWidth: '90%',
    },
    unitChipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.sm,
    },
    unitChip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.xl,
        borderWidth: 1,
    },

    reviewCard: {
        borderRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
        marginBottom: Spacing.lg,
        ...Shadows.sm,
    },
    reviewMeta: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.md,
    },
    reviewSection: {
        marginBottom: Spacing.lg,
    },
    footer: {
        padding: SemanticSpacing.ScreenPadding,
        borderTopWidth: 1,
    },
    nextButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: Spacing.md,
        height: 52,
        borderRadius: BorderRadius.xl,
        gap: Spacing.sm,
    },
    submitButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: Spacing.md,
        height: 52,
        borderRadius: BorderRadius.xl,
        gap: Spacing.sm,
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.lg,
    },
    modalContent: {
        borderRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
        width: '100%',
        maxWidth: 400,
    },
    modalInput: {
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        height: 52,
        borderWidth: 1,
        marginBottom: Spacing.md,
    },
    modalButtons: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    modalCancelButton: {
        flex: 1,
        padding: Spacing.md,
        height: 52,
        borderRadius: BorderRadius.xl,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalConfirmButton: {
        flex: 1,
        padding: Spacing.md,
        height: 52,
        borderRadius: BorderRadius.xl,
        alignItems: 'center',
        justifyContent: 'center',
    },
    warningBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: BorderRadius.xl,
        borderWidth: 1,
        marginBottom: Spacing.md,
    },
});

export default CreateRecipeScreen;
