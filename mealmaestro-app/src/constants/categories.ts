/**
 * Mapping des catégories ENUM (BD) vers labels français + icônes
 */
export const CATEGORY_LABELS: Record<string, { label: string; icon: string }> = {
  vegetable: { label: 'Légumes', icon: '🥬' },
  fruit: { label: 'Fruits', icon: '🍎' },
  meat: { label: 'Viandes', icon: '🥩' },
  fish: { label: 'Poissons', icon: '🐟' },
  dairy: { label: 'Produits laitiers', icon: '🥛' },
  grain: { label: 'Féculents', icon: '🌾' },
  spice: { label: 'Épices', icon: '🌶️' },
  condiment: { label: 'Condiments', icon: '🫒' },
  beverage: { label: 'Boissons', icon: '🥤' },
  other: { label: 'Autres', icon: '📦' },
};

export function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category]?.label ?? category;
}

export function getCategoryIcon(category: string): string {
  return CATEGORY_LABELS[category]?.icon ?? '📦';
}
