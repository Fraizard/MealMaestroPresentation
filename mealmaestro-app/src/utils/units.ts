/**
 * Smart Units & Portions — Service d'unités
 *
 * @created Phase 7A — Conversion, arrondi intelligent, mise en forme
 */

// --- Unités de référence (liste fermée pour les sélecteurs) ---
export const REFERENCE_UNIT_GROUPS = [
    { label: 'Masse', units: ['g', 'kg'] as const },
    { label: 'Volume', units: ['ml', 'cl', 'L'] as const },
    { label: 'Cuisine', units: ['c.à.s', 'c.à.c', 'pincée'] as const },
    { label: 'Pièce', units: ['pièce', 'tranche', 'gousse', 'oeuf', 'filet', 'brin', 'feuille'] as const },
] as const;

export const REFERENCE_UNITS_FLAT: string[] = REFERENCE_UNIT_GROUPS.flatMap(g => [...g.units]);

const UNIT_ALIASES: Record<string, string> = {
    gram: 'g', grams: 'g', gramme: 'g', grammes: 'g',
    kilogram: 'kg', kilograms: 'kg', kilogramme: 'kg', kilogrammes: 'kg',
    milliliter: 'ml', millilitre: 'ml', millilitres: 'ml', milliliters: 'ml',
    centiliter: 'cl', centilitre: 'cl', centilitres: 'cl',
    liter: 'L', litre: 'L', litres: 'L', liters: 'L', l: 'L',
    tablespoon: 'c.à.s', tbsp: 'c.à.s', cas: 'c.à.s',
    'cuillère à soupe': 'c.à.s', 'cuillere a soupe': 'c.à.s',
    teaspoon: 'c.à.c', tsp: 'c.à.c', cac: 'c.à.c',
    'cuillère à café': 'c.à.c', 'cuillere a cafe': 'c.à.c',
    piece: 'pièce', pieces: 'pièce', pièces: 'pièce',
    unite: 'pièce', unité: 'pièce', unites: 'pièce', unités: 'pièce', unit: 'pièce',
    slice: 'tranche', slices: 'tranche', tranches: 'tranche',
    clove: 'gousse', cloves: 'gousse', gousses: 'gousse',
    egg: 'oeuf', eggs: 'oeuf', oeufs: 'oeuf', œuf: 'oeuf', œufs: 'oeuf',
    sprig: 'brin', brins: 'brin',
    leaf: 'feuille', feuilles: 'feuille',
    drizzle: 'filet', filets: 'filet',
};

/** Normalise une unité libre vers la plus proche de la liste de référence */
export const normalizeUnit = (unit: string, fallback = 'g'): string => {
    if (!unit) return fallback;
    const trimmed = unit.trim();
    if (REFERENCE_UNITS_FLAT.includes(trimmed)) return trimmed;
    const mapped = UNIT_ALIASES[trimmed.toLowerCase()];
    if (mapped) return mapped;
    return fallback;
};

// --- Unités discrètes (pas de fractions) ---
const DISCRETE_UNITS_SET = new Set([
    'pièce', 'pièces', 'piece', 'pieces',
    'unité', 'unités', 'unite', 'unites',
    'oeuf', 'oeufs', 'œuf', 'œufs',
    'gousse', 'gousses',
    'tranche', 'tranches',
    'feuille', 'feuilles',
    'brin', 'brins',
    'filet', 'filets',
]);

// --- Conversions d'unités ---
interface ConversionRule {
    from: string;
    to: string;
    factor: number;
}

const UNIT_CONVERSIONS: ConversionRule[] = [
    { from: 'g', to: 'kg', factor: 0.001 },
    { from: 'kg', to: 'g', factor: 1000 },
    { from: 'ml', to: 'L', factor: 0.001 },
    { from: 'L', to: 'ml', factor: 1000 },
    { from: 'cl', to: 'ml', factor: 10 },
    { from: 'ml', to: 'cl', factor: 0.1 },
    { from: 'cl', to: 'L', factor: 0.01 },
    { from: 'L', to: 'cl', factor: 100 },
    { from: 'c.à.s', to: 'ml', factor: 15 },
    { from: 'c.à.c', to: 'ml', factor: 5 },
    { from: 'cas', to: 'ml', factor: 15 },
    { from: 'cac', to: 'ml', factor: 5 },
];

// Auto-upgrade thresholds: when to switch to a bigger unit
const AUTO_UPGRADE: Record<string, { threshold: number; to: string; factor: number }> = {
    g: { threshold: 1000, to: 'kg', factor: 0.001 },
    ml: { threshold: 1000, to: 'L', factor: 0.001 },
    cl: { threshold: 100, to: 'L', factor: 0.01 },
};

/**
 * Check if a unit is discrete (indivisible — eggs, cloves, slices…)
 */
export const isDiscreteUnit = (unit: string): boolean => {
    return DISCRETE_UNITS_SET.has(unit.toLowerCase().trim());
};

/**
 * Convert a quantity from one unit to another.
 * Returns null if no conversion path is found.
 */
export const convertUnit = (qty: number, from: string, to: string): number | null => {
    if (from === to) return qty;
    const rule = UNIT_CONVERSIONS.find(
        r => r.from.toLowerCase() === from.toLowerCase() && r.to.toLowerCase() === to.toLowerCase()
    );
    return rule ? qty * rule.factor : null;
};

export interface ScaleResult {
    value: string;
    wasRounded: boolean;
}

/**
 * Smart-scale a quantity by a given ratio.
 * - Discrete units are rounded up (0.5 egg → 1 egg).
 * - Large metric values are auto-upgraded (1500 g → 1.5 kg).
 * - Returns whether the value was rounded.
 */
export const smartScale = (qty: number, unit: string, ratio: number): ScaleResult => {
    const raw = qty * ratio;
    const unitLower = unit.toLowerCase().trim();

    // Discrete units: always round up
    if (isDiscreteUnit(unitLower)) {
        const rounded = Math.ceil(raw);
        return {
            value: String(rounded),
            wasRounded: rounded !== raw,
        };
    }

    // Auto-upgrade large metric values
    const upgrade = AUTO_UPGRADE[unitLower];
    if (upgrade && raw >= upgrade.threshold) {
        const converted = raw * upgrade.factor;
        const clean = Math.round(converted * 100) / 100;
        return {
            value: clean % 1 === 0 ? String(clean) : clean.toFixed(clean * 10 % 1 === 0 ? 1 : 2),
            wasRounded: false,
        };
    }

    // Normal rounding to 1 decimal
    const rounded = Math.round(raw * 10) / 10;
    return {
        value: rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1),
        wasRounded: false,
    };
};

/**
 * Format a quantity + unit for display.
 * Applies auto-upgrade (1500g → "1.5 kg").
 */
export const formatQuantity = (qty: number, unit: string): string => {
    const unitLower = unit.toLowerCase().trim();
    const upgrade = AUTO_UPGRADE[unitLower];

    if (upgrade && qty >= upgrade.threshold) {
        const converted = qty * upgrade.factor;
        const clean = Math.round(converted * 100) / 100;
        const formatted = clean % 1 === 0 ? String(clean) : clean.toFixed(clean * 10 % 1 === 0 ? 1 : 2);
        return `${formatted} ${upgrade.to}`;
    }

    const rounded = Math.round(qty * 10) / 10;
    const formatted = rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1);
    return `${formatted} ${unit}`;
};

/**
 * Get the upgraded unit label if the value was auto-upgraded, otherwise original unit.
 */
export const getDisplayUnit = (qty: number, unit: string): string => {
    const unitLower = unit.toLowerCase().trim();
    const upgrade = AUTO_UPGRADE[unitLower];
    if (upgrade && qty >= upgrade.threshold) return upgrade.to;
    return unit;
};
