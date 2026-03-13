import React, { useState, useEffect } from 'react';
import {
    View, StyleSheet, TouchableOpacity, ActivityIndicator,
    TextInput, Image, Platform, Modal, ScrollView
} from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants/theme';
import { useTheme, useToast } from '../contexts';
import { useHouseholdStore } from '../stores';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openFoodFactsService, ProductInfo } from '../services/openfoodfacts.service';
import { stockService, ingredientService } from '../services';
import { logger } from '../utils/logger';
import Typography from '../components/Typography';
import { formatMacros } from '../utils/nutrition';
import { convertUnit, REFERENCE_UNIT_GROUPS, normalizeUnit } from '../utils/units';

const LOCATIONS = [
    { value: 'fridge', label: 'Frigo', icon: 'snow-outline' },
    { value: 'pantry', label: 'Placard', icon: 'file-tray-stacked-outline' },
    { value: 'freezer', label: 'Congélateur', icon: 'cube-outline' },
    { value: 'other', label: 'Autre', icon: 'archive-outline' },
] as const;

type Candidate = { id: string; name: string; category: string; default_unit?: string };

const ScannerScreen = () => {
    const navigation = useNavigation();
    const { theme } = useTheme();
    const { showSuccess, showError, showWarning } = useToast();
    const { activeHousehold } = useHouseholdStore();
    const insets = useSafeAreaInsets();

    const [permission, requestPermission] = useCameraPermissions();
    const [scanned, setScanned] = useState(false);
    const [loading, setLoading] = useState(false);
    const [product, setProduct] = useState<ProductInfo | null>(null);
    const [manualBarcode, setManualBarcode] = useState('');
    const [quantity, setQuantity] = useState('1');
    const [showManualInput, setShowManualInput] = useState(false);

    // Sheet de sélection d'ingrédient — 2 étapes
    const [showSheet, setShowSheet] = useState(false);
    const [candidates, setCandidates] = useState<Candidate[]>([]);
    const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
    const [unit, setUnit] = useState('g');
    const [location, setLocation] = useState<'fridge' | 'pantry' | 'freezer' | 'other'>('fridge');
    const [showUnitPicker, setShowUnitPicker] = useState(false);
    const [adding, setAdding] = useState(false);

    // Animation ligne de scan
    const scanLineY = useSharedValue(0);

    useEffect(() => {
        scanLineY.value = withRepeat(
            withTiming(250, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
            -1,
            true
        );
    }, []);

    const scanLineStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: scanLineY.value }],
    }));

    const isWeb = Platform.OS === 'web';

    const resetSheet = () => {
        setShowSheet(false);
        setSelectedCandidate(null);
        setCandidates([]);
        setUnit('g');
        setLocation('fridge');
        setShowUnitPicker(false);
    };

    const resetScan = () => {
        setScanned(false);
        setProduct(null);
        setQuantity('1');
        resetSheet();
    };

    const handleBarCodeScanned = async ({ data }: { data: string }) => {
        if (scanned || loading) return;
        setScanned(true);
        if (Platform.OS !== 'web') {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        await searchProduct(data);
    };

    const searchProduct = async (barcode: string) => {
        setLoading(true);
        try {
            const result = await openFoodFactsService.getByBarcode(barcode);
            if (result) {
                setProduct(result);
            } else {
                showWarning('Produit non trouvé dans OpenFoodFacts');
                setScanned(false);
            }
        } catch {
            showError('Erreur lors de la recherche');
            setScanned(false);
        } finally {
            setLoading(false);
        }
    };

    const handleManualSearch = () => {
        if (manualBarcode.length > 0) searchProduct(manualBarcode);
    };

    // Étape 1 : recherche dans la DB d'ingrédients par nom du produit
    const searchAndShowCandidates = async () => {
        if (!product || !activeHousehold) return;
        setLoading(true);
        try {
            const response = await ingredientService.search(product.name, 8);
            if (response.success && response.data && response.data.length > 0) {
                setCandidates(response.data.map((i: any) => ({
                    id: i.id,
                    name: i.name,
                    category: i.category,
                    default_unit: i.default_unit,
                })));
                setShowSheet(true);
            } else {
                showWarning(`Aucun ingrédient correspondant trouvé pour "${product.name}"`);
            }
        } catch {
            showError('Erreur lors de la recherche d\'ingrédients');
        } finally {
            setLoading(false);
        }
    };

    // Étape 1 → 2 : l'utilisateur choisit le bon ingrédient
    const handleSelectCandidate = (candidate: Candidate) => {
        setSelectedCandidate(candidate);
        setUnit(normalizeUnit(candidate.default_unit || 'g'));
    };

    // Changement d'unité avec conversion automatique de la quantité
    const handleUnitSelect = (newUnit: string) => {
        const qty = parseFloat(quantity.replace(',', '.'));
        if (!isNaN(qty) && qty > 0) {
            const converted = convertUnit(qty, unit, newUnit);
            if (converted !== null) {
                setQuantity(String(parseFloat(converted.toFixed(4))));
            }
        }
        setUnit(newUnit);
        setShowUnitPicker(false);
    };

    // Étape 2 : confirmer l'ajout avec unité + emplacement choisis
    const handleConfirmAdd = async () => {
        if (!product || !activeHousehold || !selectedCandidate) return;
        const qty = parseFloat(quantity.replace(',', '.'));
        if (isNaN(qty) || qty <= 0) {
            showError('Quantité invalide');
            return;
        }
        setAdding(true);
        try {
            const response = await stockService.addItem(activeHousehold.id, {
                ingredient_id: selectedCandidate.id,
                quantity: qty,
                unit,
                location,
            });
            if (response.success) {
                if (Platform.OS !== 'web') {
                    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }
                showSuccess(response.message || `${selectedCandidate.name} ajouté au stock`);
                navigation.goBack();
            } else {
                showError(response.message || 'Erreur lors de l\'ajout au stock');
                resetScan();
            }
        } catch (error: any) {
            logger.info('Add to stock error:', error);
            showError(error.response?.data?.message || 'Erreur lors de l\'ajout au stock');
        } finally {
            setAdding(false);
        }
    };

    // ─── Sheet commune (web + native) ────────────────────────────────────────
    const renderIngredientSheet = () => (
        <Modal visible={showSheet} transparent animationType="slide" onRequestClose={resetSheet}>
            <View style={styles.sheetOverlay}>
                <View style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: Spacing.xl + insets.bottom }]}>

                    {/* ── Étape 1 : choisir l'ingrédient ── */}
                    {!selectedCandidate && (
                        <>
                            <Typography variant="subheading" color={theme.text} style={{ marginBottom: Spacing.xs }}>
                                Quel ingrédient avez-vous scanné ?
                            </Typography>
                            <Typography variant="bodySmall" color={theme.textSecondary} style={{ marginBottom: Spacing.md }}>
                                {product?.name}
                            </Typography>
                            <ScrollView keyboardShouldPersistTaps="handled">
                                {candidates.map(c => (
                                    <TouchableOpacity
                                        key={c.id}
                                        style={[styles.candidateItem, { borderColor: theme.border }]}
                                        onPress={() => handleSelectCandidate(c)}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Typography variant="body" color={theme.text}>{c.name}</Typography>
                                            <Typography variant="caption" color={theme.textSecondary}>{c.category}</Typography>
                                        </View>
                                        <Ionicons name="chevron-forward" size={16} color={theme.textLight} />
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                            <TouchableOpacity onPress={resetSheet} style={{ marginTop: Spacing.md, alignItems: 'center' }}>
                                <Typography variant="bodySmall" color={theme.textSecondary}>Annuler</Typography>
                            </TouchableOpacity>
                        </>
                    )}

                    {/* ── Étape 2 : quantité + unité + emplacement ── */}
                    {selectedCandidate && (
                        <>
                            {/* Header avec retour */}
                            <View style={styles.sheetHeader}>
                                <TouchableOpacity onPress={() => setSelectedCandidate(null)}>
                                    <Ionicons name="arrow-back" size={22} color={theme.text} />
                                </TouchableOpacity>
                                <Typography variant="subheading" color={theme.text} style={{ flex: 1, marginLeft: Spacing.sm }}>
                                    {selectedCandidate.name}
                                </Typography>
                                <TouchableOpacity onPress={resetSheet}>
                                    <Ionicons name="close" size={22} color={theme.textSecondary} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView keyboardShouldPersistTaps="handled">
                                {/* Quantité + unité */}
                                <Typography variant="label" color={theme.textSecondary} style={styles.sectionLabel}>
                                    QUANTITÉ
                                </Typography>
                                <View style={styles.qtyRow}>
                                    <TextInput
                                        style={[styles.qtyInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                                        value={quantity}
                                        onChangeText={setQuantity}
                                        keyboardType="numeric"
                                        placeholder="1"
                                        placeholderTextColor={theme.textLight}
                                    />
                                    <TouchableOpacity
                                        style={[styles.unitBtn, { backgroundColor: theme.background, borderColor: showUnitPicker ? theme.primary : theme.border }]}
                                        onPress={() => setShowUnitPicker(v => !v)}
                                    >
                                        <Typography variant="body" color={theme.text}>{unit}</Typography>
                                        <Ionicons name={showUnitPicker ? 'chevron-up' : 'chevron-down'} size={14} color={theme.textSecondary} />
                                    </TouchableOpacity>
                                </View>

                                {/* Emplacement */}
                                <Typography variant="label" color={theme.textSecondary} style={[styles.sectionLabel, { marginTop: Spacing.lg }]}>
                                    EMPLACEMENT
                                </Typography>
                                <View style={styles.locationGrid}>
                                    {LOCATIONS.map(loc => (
                                        <TouchableOpacity
                                            key={loc.value}
                                            style={[
                                                styles.locationCard,
                                                { backgroundColor: theme.background, borderColor: theme.border },
                                                location === loc.value && { backgroundColor: theme.primary + '15', borderColor: theme.primary },
                                            ]}
                                            onPress={() => setLocation(loc.value)}
                                        >
                                            <Ionicons
                                                name={loc.icon as any}
                                                size={20}
                                                color={location === loc.value ? theme.primary : theme.textSecondary}
                                            />
                                            <Typography
                                                variant="caption"
                                                color={location === loc.value ? theme.primary : theme.textSecondary}
                                                align="center"
                                                style={{ marginTop: 2, fontSize: 10 }}
                                            >
                                                {loc.label}
                                            </Typography>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </ScrollView>

                            {/* Bouton confirmer */}
                            <TouchableOpacity
                                style={[styles.confirmBtn, { backgroundColor: theme.primary }]}
                                onPress={handleConfirmAdd}
                                disabled={adding}
                            >
                                {adding ? (
                                    <ActivityIndicator color="#FFF" size="small" />
                                ) : (
                                    <>
                                        <Ionicons name="add-circle" size={20} color="#FFF" />
                                        <Typography variant="body" color="#FFF" style={{ fontWeight: '600' }}>
                                            Ajouter au stock
                                        </Typography>
                                    </>
                                )}
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </View>

            {/* Picker d'unité — modal superposé */}
            <Modal
                visible={showUnitPicker}
                transparent
                animationType="fade"
                onRequestClose={() => setShowUnitPicker(false)}
            >
                <TouchableOpacity
                    style={styles.unitPickerOverlay}
                    activeOpacity={1}
                    onPress={() => setShowUnitPicker(false)}
                >
                    <TouchableOpacity activeOpacity={1} onPress={e => e.stopPropagation()}>
                        <Animated.View entering={FadeIn.duration(150)} style={[styles.unitPickerPanel, { backgroundColor: theme.surface, ...Shadows.xl }]}>
                            <Typography variant="subheading" align="center" style={{ marginBottom: Spacing.lg }}>
                                Choisir une unité
                            </Typography>
                            {REFERENCE_UNIT_GROUPS.map(group => (
                                <View key={group.label} style={{ marginBottom: Spacing.md }}>
                                    <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs }}>
                                        {group.label.toUpperCase()}
                                    </Typography>
                                    <View style={styles.unitChipRow}>
                                        {(group.units as unknown as string[]).map(u => {
                                            const isSelected = unit === u;
                                            return (
                                                <TouchableOpacity
                                                    key={u}
                                                    style={[
                                                        styles.unitChip,
                                                        {
                                                            backgroundColor: isSelected ? theme.primary : theme.background,
                                                            borderColor: isSelected ? theme.primary : theme.border,
                                                        }
                                                    ]}
                                                    onPress={() => handleUnitSelect(u)}
                                                >
                                                    <Typography
                                                        variant="body"
                                                        color={isSelected ? theme.onPrimary : theme.text}
                                                        style={{ fontWeight: isSelected ? '600' : '400', fontSize: 13 }}
                                                    >
                                                        {u}
                                                    </Typography>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            ))}
                        </Animated.View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>
        </Modal>
    );

    // ─── Carte produit ────────────────────────────────────────────────────────
    const renderProductCard = () => (
        <View style={[styles.productCard, { backgroundColor: theme.surface }]}>
            {product!.image_url && (
                <Image source={{ uri: product!.image_url }} style={styles.productImage} />
            )}
            <Typography variant="subheading" color={theme.text} align="center">{product!.name}</Typography>
            {product!.brand && (
                <Typography variant="body" color={theme.textSecondary} style={{ marginTop: Spacing.xs }}>{product!.brand}</Typography>
            )}
            {formatMacros(product!.nutrition) && (
                <Typography variant="caption" color={theme.primary} style={{ marginTop: Spacing.xs }}>
                    {formatMacros(product!.nutrition)}
                </Typography>
            )}

            <View style={styles.quantityRow}>
                <Typography variant="body" color={theme.textSecondary}>Quantité :</Typography>
                <TouchableOpacity
                    style={[styles.quantityButton, { backgroundColor: theme.border }]}
                    onPress={() => setQuantity(Math.max(1, parseInt(quantity) - 1).toString())}
                >
                    <Typography variant="heading">-</Typography>
                </TouchableOpacity>
                <TextInput
                    style={[styles.quantityInput, { color: theme.text, borderColor: theme.border }]}
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="numeric"
                    accessibilityLabel="Quantité"
                />
                <TouchableOpacity
                    style={[styles.quantityButton, { backgroundColor: theme.border }]}
                    onPress={() => setQuantity((parseInt(quantity) + 1).toString())}
                >
                    <Typography variant="heading">+</Typography>
                </TouchableOpacity>
            </View>

            <TouchableOpacity
                style={[styles.addButton, { backgroundColor: theme.primary }]}
                onPress={searchAndShowCandidates}
                disabled={loading}
                accessibilityLabel="Choisir l'ingrédient et ajouter au stock"
                accessibilityRole="button"
            >
                {loading ? (
                    <ActivityIndicator color="#FFF" size="small" />
                ) : (
                    <>
                        <Ionicons name="add-circle" size={20} color="#FFF" />
                        <Typography variant="body" color="#FFF" style={{ fontWeight: '600' }}>Ajouter au stock</Typography>
                    </>
                )}
            </TouchableOpacity>

            <TouchableOpacity onPress={resetScan} accessibilityLabel="Scanner un autre produit" accessibilityRole="button">
                <Typography variant="bodySmall" color={theme.primary} style={{ marginTop: Spacing.md }}>Scanner un autre produit</Typography>
            </TouchableOpacity>
        </View>
    );

    // ─── Version web ──────────────────────────────────────────────────────────
    if (isWeb) {
        return (
            <View style={[styles.container, { backgroundColor: theme.background }]}>
                <View style={[styles.header, { backgroundColor: theme.surface }]}>
                    <TouchableOpacity onPress={() => navigation.goBack()}>
                        <Ionicons name="close" size={28} color={theme.text} />
                    </TouchableOpacity>
                    <Typography variant="heading" color={theme.text}>Scanner</Typography>
                    <View style={{ width: 28 }} />
                </View>

                <View style={styles.webContent}>
                    <Ionicons name="barcode-outline" size={80} color={theme.textLight} />
                    <Typography variant="heading" color={theme.text} style={{ marginTop: Spacing.lg }}>
                        Scan non disponible sur le web
                    </Typography>
                    <Typography variant="body" color={theme.textSecondary} style={{ marginTop: Spacing.sm, marginBottom: Spacing.xl }}>
                        Entrez le code-barres manuellement
                    </Typography>

                    <View style={[styles.manualInputRow, { backgroundColor: theme.surface }]}>
                        <TextInput
                            style={[styles.barcodeInput, { color: theme.text, backgroundColor: 'rgba(255,255,255,0.1)' }]}
                            placeholder="Ex: 3017620422003"
                            placeholderTextColor={theme.textLight}
                            value={manualBarcode}
                            onChangeText={setManualBarcode}
                            keyboardType="numeric"
                            accessibilityLabel="Code-barres"
                        />
                        <TouchableOpacity
                            style={[styles.searchButton, { backgroundColor: theme.primary }]}
                            onPress={handleManualSearch}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#FFF" size="small" />
                            ) : (
                                <Ionicons name="search" size={24} color="#FFF" />
                            )}
                        </TouchableOpacity>
                    </View>

                    {product && renderProductCard()}
                </View>

                {renderIngredientSheet()}
            </View>
        );
    }

    // ─── Permissions caméra ───────────────────────────────────────────────────
    if (!permission) {
        return <View style={styles.container}><ActivityIndicator /></View>;
    }

    if (!permission.granted) {
        return (
            <View style={[styles.container, styles.centered, { backgroundColor: theme.background }]}>
                <Ionicons name="camera-outline" size={64} color={theme.textLight} />
                <Typography variant="subheading" color={theme.text} align="center" style={{ marginTop: Spacing.lg }}>
                    Permission caméra requise
                </Typography>
                <TouchableOpacity
                    style={[styles.permissionButton, { backgroundColor: theme.primary }]}
                    onPress={requestPermission}
                >
                    <Typography variant="body" color="#FFF" style={{ fontWeight: '600' }}>Autoriser la caméra</Typography>
                </TouchableOpacity>
            </View>
        );
    }

    // ─── Version native ───────────────────────────────────────────────────────
    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {renderIngredientSheet()}

            {/* Scanner */}
            {!product && (
                <CameraView
                    style={StyleSheet.absoluteFillObject}
                    barcodeScannerSettings={{
                        barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39']
                    }}
                    onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                />
            )}

            <View style={styles.overlay}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()}>
                        <Ionicons name="close" size={28} color="#FFF" />
                    </TouchableOpacity>
                    <Typography variant="heading" color="#FFF">Scanner</Typography>
                    <TouchableOpacity onPress={() => setShowManualInput(!showManualInput)}>
                        <Ionicons name="keypad" size={24} color="#FFF" />
                    </TouchableOpacity>
                </View>

                {!product && (
                    <View style={styles.scanArea}>
                        <View style={styles.scanFrame}>
                            <View style={[styles.corner, styles.cornerTL]} />
                            <View style={[styles.corner, styles.cornerTR]} />
                            <View style={[styles.corner, styles.cornerBL]} />
                            <View style={[styles.corner, styles.cornerBR]} />
                        </View>
                        <Typography variant="body" color="#FFF" style={{ marginTop: Spacing.lg }}>
                            {loading ? 'Recherche...' : 'Placez le code-barres dans le cadre'}
                        </Typography>
                    </View>
                )}

                {showManualInput && !product && (
                    <View style={[styles.manualSection, { backgroundColor: 'rgba(0,0,0,0.8)' }]}>
                        <Typography variant="bodySmall" color="#FFF" style={{ marginBottom: Spacing.sm }}>Entrer le code manuellement</Typography>
                        <View style={styles.manualInputRow}>
                            <TextInput
                                style={[styles.barcodeInput, { backgroundColor: 'rgba(255,255,255,0.1)', color: '#FFF' }]}
                                placeholder="Code-barres..."
                                placeholderTextColor="#999"
                                value={manualBarcode}
                                onChangeText={setManualBarcode}
                                keyboardType="numeric"
                            />
                            <TouchableOpacity
                                style={[styles.searchButton, { backgroundColor: theme.primary }]}
                                onPress={handleManualSearch}
                            >
                                <Ionicons name="search" size={24} color="#FFF" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {product && renderProductCard()}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    centered: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    overlay: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: SemanticSpacing.ScreenPadding,
        paddingTop: Spacing.xl,
    },
    scanArea: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scanFrame: {
        width: 280,
        height: 180,
        position: 'relative',
    },
    corner: {
        position: 'absolute',
        width: 30,
        height: 30,
        borderColor: 'rgba(255,255,255,1)',
        borderWidth: 3,
    },
    cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
    cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
    cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
    cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
    manualSection: {
        padding: SemanticSpacing.ScreenPadding,
        borderTopLeftRadius: BorderRadius.xl,
        borderTopRightRadius: BorderRadius.xl,
    },
    manualInputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
    },
    barcodeInput: {
        flex: 1,
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        height: 52,
    },
    searchButton: {
        width: 52,
        height: 52,
        borderRadius: BorderRadius.xl,
        justifyContent: 'center',
        alignItems: 'center',
    },
    productCard: {
        margin: Spacing.lg,
        padding: SemanticSpacing.CardPadding,
        borderRadius: BorderRadius.xl,
        alignItems: 'center',
    },
    productImage: {
        width: 100,
        height: 100,
        borderRadius: BorderRadius.md,
        marginBottom: Spacing.md,
    },
    quantityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: Spacing.lg,
        gap: Spacing.sm,
    },
    quantityButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    quantityInput: {
        width: 60,
        textAlign: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        padding: Spacing.sm,
    },
    addButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.xl,
        borderRadius: BorderRadius.xl,
        marginTop: Spacing.lg,
    },
    permissionButton: {
        marginTop: Spacing.lg,
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.xl,
        borderRadius: BorderRadius.xl,
    },
    webContent: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    // ── Sheet ──
    sheetOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    sheet: {
        borderTopLeftRadius: BorderRadius.xl,
        borderTopRightRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
        maxHeight: '80%',
    },
    sheetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.lg,
    },
    candidateItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.sm,
        borderBottomWidth: 1,
    },
    sectionLabel: {
        marginBottom: Spacing.xs,
    },
    qtyRow: {
        flexDirection: 'row',
        gap: Spacing.md,
        marginBottom: Spacing.sm,
    },
    qtyInput: {
        flex: 1,
        height: 48,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        paddingHorizontal: Spacing.md,
    },
    unitBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        height: 48,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        paddingHorizontal: Spacing.md,
    },
    locationGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.xs,
        marginBottom: Spacing.lg,
    },
    locationCard: {
        width: '48%',
        height: 72,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    confirmBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.xl,
        marginTop: Spacing.sm,
    },
    // ── Unit picker ──
    unitPickerOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.md,
    },
    unitPickerPanel: {
        width: 300,
        borderRadius: BorderRadius.xl,
        padding: Spacing.lg,
    },
    unitChipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.xs,
    },
    unitChip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.xl,
        borderWidth: 1,
    },
});

export default ScannerScreen;
