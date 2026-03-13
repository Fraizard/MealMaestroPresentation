/**
 * Date utilities — shared date formatting helpers
 */

export function getCurrentWeekRef(): string {
    const now = new Date();
    // ISO 8601 : chaque semaine est identifiée par son jeudi
    const thursday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    thursday.setDate(thursday.getDate() + 4 - (thursday.getDay() || 7));
    const yearStart = new Date(thursday.getFullYear(), 0, 1);
    const weekNumber = Math.ceil(
        ((thursday.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
    );
    // On utilise l'année du jeudi (gère les transitions fin décembre/début janvier)
    return `${thursday.getFullYear()}-W${String(weekNumber).padStart(2, '0')}`;
}

const MONTHS_FR = ['jan.', 'fév.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function formatWeekLabel(weekRef: string): string {
    const match = weekRef.match(/^(\d{4})-W(\d{2})$/);
    if (!match) return weekRef;
    const year = parseInt(match[1], 10);
    const week = parseInt(match[2], 10);
    const jan4 = new Date(year, 0, 4);
    const dayOfWeek = jan4.getDay() || 7;
    const monday = new Date(jan4);
    monday.setDate(jan4.getDate() - dayOfWeek + 1 + (week - 1) * 7);
    const day = monday.getDate();
    return `Semaine du ${day} ${MONTHS_FR[monday.getMonth()]}`;
}
