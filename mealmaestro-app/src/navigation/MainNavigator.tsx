import React, { useEffect, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';
import { useAuthStore } from '../stores';
import { usePlanningStore } from '../stores/planningStore';
import { useRecipeGenerationStore } from '../stores/recipeGenerationStore';
import { planningService } from '../services/planning.service';
import { useToast } from '../contexts';
import CustomTabBar from '../components/CustomTabBar';
import { AIResultModal } from '../components';
import { Modal, View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import Typography from '../components/Typography';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Spacing, Shadows } from '../constants/theme';

// Import screens
import HomeScreen from '../screens/HomeScreen';
import RecipesScreen from '../screens/RecipesScreen';
import RecipeDetailScreen from '../screens/RecipeDetailScreen';
import CreateRecipeScreen from '../screens/CreateRecipeScreen';
import PlanningScreen from '../screens/PlanningScreen';
import ShoppingScreen from '../screens/ShoppingScreen';
import StockScreen from '../screens/StockScreen';
import ProfileScreen from '../screens/ProfileScreen';
import LoginScreen from '../screens/LoginScreen';
import HouseholdScreen from '../screens/HouseholdScreen';
import ScannerScreen from '../screens/ScannerScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import ShoppingListDetailScreen from '../screens/ShoppingListDetailScreen';
import ScanListResultScreen from '../screens/ScanListResultScreen';
import ScanStockResultScreen from '../screens/ScanStockResultScreen';
import HelpCenterScreen from '../screens/HelpCenterScreen';
import ContactScreen from '../screens/ContactScreen';
import TermsScreen from '../screens/TermsScreen';
import FriendsScreen from '../screens/FriendsScreen';

// Types de navigation
export type RootStackParamList = {
    Login: undefined;
    MainTabs: undefined;
    RecipeDetail: { recipeId: string };
    CreateRecipe: { recipeId?: string; aiData?: any; imageUri?: string } | undefined;
    Household: undefined;
    Stock: { openAddModal?: boolean } | undefined;
    Scanner: undefined;
    ShoppingListDetail: { listId: string };
    EditProfile: undefined;
    ScanListResult: { items: any[] };
    ScanStockResult: { analysisResult: any, imageUri: string };
    Friends: undefined;
    HelpCenter: undefined;
    Contact: undefined;
    Terms: undefined;
};

export type MainTabParamList = {
    Home: undefined;
    Recipes: {
        returnTo?: 'Planning';
        date?: string;
        mealType?: string;
        initialTab?: 'all' | 'favorites' | 'discover' | 'received';
    } | undefined;
    Planning: undefined;
    Shopping: undefined;
    Stock: { openAddModal?: boolean } | undefined;
    Profile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const GlobalRecipeResultModal = () => {
    const { generatedData, generatedImageUri, generationError, isGenerating, clearResult } = useRecipeGenerationStore();
    const { showError } = useToast();
    const { theme } = useTheme();
    const navigation = useNavigation<any>();

    // Afficher l'erreur via toast quand elle apparaît
    React.useEffect(() => {
        if (generationError) {
            showError(generationError);
            clearResult();
        }
    }, [generationError]);

    if (!generatedData) return null;

    const handleAccept = () => {
        const data = generatedData;
        const imageUri = generatedImageUri;
        clearResult();
        // GlobalRecipeResultModal vit dans le Tab Navigator — il faut remonter au Stack Navigator parent
        const parent = navigation.getParent();
        const target = parent ?? navigation;
        target.navigate('CreateRecipe', { aiData: data, imageUri });
    };

    return (
        <Modal visible transparent animationType="fade" onRequestClose={clearResult}>
            <View style={recipeModalStyles.overlay}>
                <View style={[recipeModalStyles.card, { backgroundColor: theme.surface, ...Shadows.lg }]}>
                    <View style={[recipeModalStyles.iconContainer, { backgroundColor: theme.primary + '15' }]}>
                        <Ionicons name="sparkles" size={32} color={theme.primary} />
                    </View>
                    <Typography variant="heading" align="center" style={recipeModalStyles.title}>
                        Recette générée !
                    </Typography>
                    <Typography variant="body" color={theme.textSecondary} align="center" style={recipeModalStyles.subtitle}>
                        {generatedData.title || 'Nouvelle recette'}
                    </Typography>
                    {generatedData.description ? (
                        <Typography variant="bodySmall" color={theme.textLight} align="center" style={recipeModalStyles.description} numberOfLines={3}>
                            {generatedData.description}
                        </Typography>
                    ) : null}
                    <View style={recipeModalStyles.actions}>
                        <TouchableOpacity
                            style={[recipeModalStyles.btn, { backgroundColor: theme.border }]}
                            onPress={clearResult}
                        >
                            <Typography variant="body" color={theme.text}>Ignorer</Typography>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[recipeModalStyles.btn, { backgroundColor: theme.primary }]}
                            onPress={handleAccept}
                        >
                            <Ionicons name="create-outline" size={18} color={theme.onPrimary} />
                            <Typography variant="body" color={theme.onPrimary} style={{ marginLeft: 6 }}>Ouvrir</Typography>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const recipeModalStyles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    card: {
        width: '100%',
        maxWidth: 360,
        borderRadius: BorderRadius.xl,
        padding: Spacing.xl,
        alignItems: 'center',
    },
    iconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    title: {
        marginBottom: Spacing.xs,
    },
    subtitle: {
        fontWeight: '600' as const,
        marginBottom: Spacing.sm,
    },
    description: {
        marginBottom: Spacing.lg,
    },
    actions: {
        flexDirection: 'row' as const,
        gap: Spacing.md,
        width: '100%',
        marginTop: Spacing.md,
    },
    btn: {
        flex: 1,
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.xl,
    },
});

const GlobalAIResultModal = () => {
    const { generatedData, generationStartDate, clearResult } = usePlanningStore();
    const { showSuccess, showError } = useToast();
    const navigation = useNavigation<any>();
    const [applying, setApplying] = useState(false);

    const handleAccept = async () => {
        if (!generatedData) return;
        try {
            setApplying(true);
            const result = await planningService.applyGeneratedPlanning(generatedData, generationStartDate || undefined);
            if (result.success) {
                showSuccess(`Planning appliqué ! ${result.data?.count || ''} repas planifiés.`);
                clearResult();
                navigation.navigate('MainTabs', { screen: 'Planning' });
            } else {
                showError(result.message || 'Erreur lors de la sauvegarde du planning');
            }
        } catch (error: any) {
            showError(error?.response?.data?.message || 'Erreur lors de la sauvegarde');
        } finally {
            setApplying(false);
        }
    };

    if (!generatedData) return null;

    return (
        <AIResultModal
            visible={true}
            generatedData={generatedData}
            onAccept={handleAccept}
            onDecline={clearResult}
        />
    );
};

const MainTabs = () => {
    const { theme } = useTheme();

    return (
        <>
        <Tab.Navigator
            tabBar={(props) => <CustomTabBar {...props} />}
            screenOptions={{
                headerStyle: {
                    backgroundColor: theme.surface,
                },
                headerTintColor: theme.text,
                headerTitleStyle: {
                    fontWeight: '600' as const,
                },
                tabBarHideOnKeyboard: true,
            }}
        >
            <Tab.Screen
                name="Home"
                component={HomeScreen}
                options={{ title: 'Accueil', headerShown: false }}
            />
            <Tab.Screen
                name="Recipes"
                component={RecipesScreen}
                options={{ title: 'Recettes', headerShown: false }}
            />
            <Tab.Screen
                name="Planning"
                component={PlanningScreen}
                options={{ title: 'Planning', headerShown: false }}
            />
            <Tab.Screen
                name="Shopping"
                component={ShoppingScreen}
                options={{ title: 'Courses', headerShown: false }}
            />
            <Tab.Screen
                name="Stock"
                component={StockScreen}
                options={{ title: 'Aliments', headerShown: false }}
            />
            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{ title: 'Profil', headerShown: false }}
            />
        </Tab.Navigator>
        <GlobalAIResultModal />
        <GlobalRecipeResultModal />
        </>
    );
};

export const MainNavigator = () => {
    const { isAuthenticated } = useAuthStore();

    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                animationDuration: 250
            }}
        >
            {!isAuthenticated ? (
                // Non connecté : afficher l'écran de login
                <Stack.Screen
                    name="Login"
                    component={LoginScreen}
                    options={{
                        animationTypeForReplace: 'pop',
                        animation: 'fade'
                    }}
                />
            ) : (
                // Connecté : afficher l'app principale
                <>
                    <Stack.Screen name="MainTabs" component={MainTabs} />
                    <Stack.Screen
                        name="RecipeDetail"
                        component={RecipeDetailScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                    <Stack.Screen
                        name="CreateRecipe"
                        component={CreateRecipeScreen}
                        options={{
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom'
                        }}
                    />
                    <Stack.Screen
                        name="Household"
                        component={HouseholdScreen}
                        options={{
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom'
                        }}
                    />
                    <Stack.Screen
                        name="Stock"
                        component={StockScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                    <Stack.Screen
                        name="Scanner"
                        component={ScannerScreen}
                        options={{
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom'
                        }}
                    />
                    <Stack.Screen
                        name="ShoppingListDetail"
                        component={ShoppingListDetailScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                    <Stack.Screen
                        name="EditProfile"
                        component={EditProfileScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                    <Stack.Screen
                        name="ScanListResult"
                        component={ScanListResultScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_bottom'
                        }}
                    />
                    <Stack.Screen
                        name="ScanStockResult"
                        component={ScanStockResultScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                    <Stack.Screen
                        name="HelpCenter"
                        component={HelpCenterScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                    <Stack.Screen
                        name="Contact"
                        component={ContactScreen}
                        options={{
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom'
                        }}
                    />
                    <Stack.Screen
                        name="Terms"
                        component={TermsScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                    <Stack.Screen
                        name="Friends"
                        component={FriendsScreen}
                        options={{
                            headerShown: false,
                            presentation: 'card',
                            animation: 'slide_from_right'
                        }}
                    />
                </>
            )}
        </Stack.Navigator>
    );
};
