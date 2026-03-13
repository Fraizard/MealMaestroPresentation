/**
 * seed_ciqual.js
 *
 * Importe les données CIQUAL (table de composition nutritionnelle française)
 * depuis data.gouv.fr dans la table ingredients.
 *
 * - CIQUAL est prioritaire : si un ingrédient existe déjà (OFF), on met à jour les macros
 * - On insère tout ce qui a des macros valides (skip si aucune donnée nutrition)
 * - Les noms sont en français natif (source CIQUAL)
 *
 * Usage:
 *   node scripts/seed_ciqual.js --dry-run     # Simulation
 *   node scripts/seed_ciqual.js --apply        # Insertion réelle
 */

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { sequelize } = require('../src/config/database');
const { Ingredient } = require('../src/models');
const { v4: uuidv4 } = require('uuid');

// ─── Configuration ──────────────────────────────────────────────

const CIQUAL_URL = 'https://ciqual.anses.fr/cms/sites/default/files/inline-files/Table%20Ciqual%202020_FR_2020%2007%2007.xls';
const TEMP_FILE = path.join(__dirname, 'ciqual_data.xls');

// ─── Mapping catégories CIQUAL → catégories app ─────────────────

const CATEGORY_MAPPING = {
    'entrees et plats composes': 'other',
    'fruits, legumes, legumineuses et oleagineux': 'vegetable',
    'viandes, oeufs, poissons et assimiles': 'meat',
    'produits laitiers et assimiles': 'dairy',
    'produits cerealiers': 'grain',
    'aides culinaires et ingredients divers': 'condiment',
    'boissons': 'beverage',
    'produits sucres': 'other',
    'glaces et sorbets': 'other',
    'matieres grasses': 'condiment',
    'aliments infantiles': 'other',
};

function refineCategory(grp, sousGrp, name) {
    const g = (grp || '').toLowerCase();
    const sg = (sousGrp || '').toLowerCase();
    const n = (name || '').toLowerCase();

    // Fruits vs Légumes
    if (g.includes('fruits') || g.includes('legumes') || g.includes('legumineuses')) {
        if (sg.includes('fruits') || n.includes('pomme') || n.includes('poire') || n.includes('banane') ||
            n.includes('orange') || n.includes('fraise') || n.includes('cerise') || n.includes('raisin') ||
            n.includes('abricot') || n.includes('melon') || n.includes('kiwi') || n.includes('mangue') ||
            n.includes('ananas') || n.includes('citron') || n.includes('prune')) {
            return 'fruit';
        }
        if (sg.includes('legumineuses') || n.includes('lentille') || n.includes('pois chiche') ||
            n.includes('haricot sec')) {
            return 'vegetable';
        }
        if (sg.includes('oleagineux') || n.includes('noix') || n.includes('amande') ||
            n.includes('noisette') || n.includes('cacahu')) {
            return 'other';
        }
        return 'vegetable';
    }

    // Viandes / Poissons / Œufs
    if (g.includes('viandes') || g.includes('poissons')) {
        if (sg.includes('poisson') || n.includes('thon') || n.includes('saumon') ||
            n.includes('cabillaud') || n.includes('sardine') || n.includes('crevette') ||
            n.includes('moule') || n.includes('truite') || n.includes('maquereau') ||
            n.includes('crustac') || n.includes('fruits de mer')) {
            return 'fish';
        }
        if (n.includes('oeuf') || n.includes('œuf')) return 'dairy';
        return 'meat';
    }

    // Boissons
    if (g.includes('boissons')) return 'beverage';

    // Laitiers
    if (g.includes('lait') || g.includes('laitier')) return 'dairy';

    // Céréales
    if (g.includes('cerealier') || n.includes('pain') || n.includes('riz') ||
        n.includes('pâte') || n.includes('farine') || n.includes('semoule')) {
        return 'grain';
    }

    // Épices
    if (n.includes('sel ') || n.includes('poivre') || n.includes('épice') ||
        n.includes('epice') || n.includes('cumin') || n.includes('curry') ||
        n.includes('cannelle') || n.includes('thym') || n.includes('basilic')) {
        return 'spice';
    }

    // Matières grasses → condiment
    if (g.includes('matieres grasses') || g.includes('matières grasses')) return 'condiment';

    // Fallback via mapping
    const normalize = g.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (const [key, cat] of Object.entries(CATEGORY_MAPPING)) {
        if (normalize.includes(key)) return cat;
    }

    return 'other';
}

// ─── Helpers ─────────────────────────────────────────────────────

function parseArgs(argv) {
    const args = { dryRun: true, help: false };
    for (let i = 2; i < argv.length; i++) {
        if (argv[i] === '--apply') args.dryRun = false;
        else if (argv[i] === '--dry-run') args.dryRun = true;
        else if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
    }
    return args;
}

function parseNum(val) {
    if (typeof val === 'number') return val;
    if (!val || val === '-' || val === 'traces') return 0;
    if (typeof val === 'string') {
        // Gérer "< 0,1", "< 1" etc.
        const cleaned = val.replace('<', '').replace(',', '.').replace(/\s/g, '').trim();
        const parsed = parseFloat(cleaned);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
}

function findColumnValue(row, keywords) {
    const key = Object.keys(row).find((k) => {
        const kLower = k.toLowerCase();
        return keywords.every((kw) => kLower.includes(kw));
    });
    return key ? row[key] : null;
}

function hasValidNutrition(nutrition) {
    if (!nutrition) return false;
    // Au moins calories > 0 OU au moins une macro > 0
    return nutrition.calories > 0 ||
        nutrition.protein_g > 0 ||
        nutrition.carbs_g > 0 ||
        nutrition.fat_g > 0;
}

// ─── Download ────────────────────────────────────────────────────

async function downloadCiqual() {
    console.log(`Téléchargement CIQUAL depuis:\n  ${CIQUAL_URL}`);

    const fetchFn = globalThis.fetch || (await import('node-fetch')).default;
    const res = await fetchFn(CIQUAL_URL, {
        headers: { 'User-Agent': 'MealMaestro/1.0 (seed script)' }
    });

    if (!res.ok) throw new Error(`HTTP ${res.status} — échec du téléchargement`);

    const buffer = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(TEMP_FILE, buffer);
    console.log(`  ✓ Fichier téléchargé (${(buffer.length / 1024 / 1024).toFixed(1)} Mo)\n`);
}

// ─── Main ────────────────────────────────────────────────────────

async function run() {
    const args = parseArgs(process.argv);

    if (args.help) {
        console.log('Usage: node scripts/seed_ciqual.js [--dry-run|--apply]');
        console.log('  --dry-run   Simulation sans écriture (défaut)');
        console.log('  --apply     Écriture en base de données');
        process.exit(0);
    }

    console.log('╔══════════════════════════════════════════════╗');
    console.log('║  CIQUAL Seed — Données nutritionnelles FR    ║');
    console.log('╚══════════════════════════════════════════════╝');
    console.log(`Mode: ${args.dryRun ? '🔍 DRY RUN' : '💾 APPLY'}\n`);

    try {
        // 1. Télécharger le fichier Excel
        await downloadCiqual();

        // 2. Parser le fichier
        console.log('Parsing du fichier Excel...');
        const workbook = XLSX.readFile(TEMP_FILE);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(sheet);
        console.log(`  ✓ ${data.length} entrées trouvées\n`);

        // Log les colonnes disponibles pour debug
        if (data.length > 0) {
            const cols = Object.keys(data[0]);
            console.log(`  Colonnes (${cols.length}): ${cols.slice(0, 5).join(', ')}...\n`);
        }

        // 3. Connexion DB
        if (!args.dryRun) {
            await sequelize.authenticate();
            console.log('✓ Connexion DB OK\n');
        }

        // 4. Traiter les données
        const counters = { created: 0, updated: 0, skippedNoName: 0, skippedNoNutrition: 0, errors: 0 };

        const transaction = args.dryRun ? null : await sequelize.transaction();

        try {
            for (const row of data) {
                const name = row['alim_nom_fr'];
                if (!name || typeof name !== 'string' || !name.trim()) {
                    counters.skippedNoName++;
                    continue;
                }

                const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 255);
                const grp = row['alim_grp_nom_fr'] || '';
                const sousGrp = row['alim_ssgrp_nom_fr'] || '';

                // Extraire les macros avec recherche fuzzy sur les noms de colonnes
                const protein = parseNum(findColumnValue(row, ['prot', 'g/100']));
                const carbs = parseNum(findColumnValue(row, ['glucid', 'g/100']));
                const fat = parseNum(findColumnValue(row, ['lipid', 'g/100']));
                const fiber = parseNum(findColumnValue(row, ['fibr', 'g/100']));
                let calories = parseNum(findColumnValue(row, ['kcal']));

                if (!calories || calories === 0) {
                    calories = Math.round((protein * 4) + (carbs * 4) + (fat * 9));
                }

                const nutrition = {
                    calories: Math.max(0, Math.round(calories)),
                    protein_g: Math.max(0, Number(protein.toFixed(1))),
                    carbs_g: Math.max(0, Number(carbs.toFixed(1))),
                    fat_g: Math.max(0, Number(fat.toFixed(1))),
                    fiber_g: Math.max(0, Number(fiber.toFixed(1)))
                };

                if (!hasValidNutrition(nutrition)) {
                    counters.skippedNoNutrition++;
                    continue;
                }

                const category = refineCategory(grp, sousGrp, cleanName);

                if (args.dryRun) {
                    // En dry-run on simule
                    if (counters.created + counters.updated < 10) {
                        console.log(`  [preview] ${cleanName} → ${category} | ${nutrition.calories} kcal | P${nutrition.protein_g} G${nutrition.carbs_g} L${nutrition.fat_g} F${nutrition.fiber_g}`);
                    }
                    counters.created++;
                    continue;
                }

                // CIQUAL prioritaire : upsert (findOrCreate + update)
                try {
                    const [ingredient, created] = await Ingredient.findOrCreate({
                        where: { name: cleanName },
                        defaults: {
                            id: uuidv4(),
                            name: cleanName,
                            category,
                            default_unit: 'g',
                            nutrition_per_100g: nutrition,
                            barcode: null,
                            image_url: null
                        },
                        transaction
                    });

                    if (created) {
                        counters.created++;
                    } else {
                        // Mettre à jour les macros avec CIQUAL (prioritaire)
                        await ingredient.update({
                            nutrition_per_100g: nutrition,
                            category
                        }, { transaction });
                        counters.updated++;
                    }
                } catch (err) {
                    // Doublon ou erreur ponctuelle — on continue
                    counters.errors++;
                }
            }

            if (transaction) {
                await transaction.commit();
            }
        } catch (err) {
            if (transaction) await transaction.rollback();
            throw err;
        }

        // 5. Résumé
        console.log('\n── Résumé ──');
        console.log(`  Créés:     ${counters.created}`);
        console.log(`  Mis à jour: ${counters.updated}`);
        console.log(`  Total:     ${counters.created + counters.updated}`);
        console.log(`  Ignorés (pas de nom):       ${counters.skippedNoName}`);
        console.log(`  Ignorés (pas de nutrition):  ${counters.skippedNoNutrition}`);
        console.log(`  Erreurs:   ${counters.errors}`);

        if (args.dryRun) {
            console.log('\n🔍 Dry-run terminé — aucune donnée écrite.');
        } else {
            console.log(`\n✅ Import CIQUAL terminé.`);
        }

        // Cleanup
        if (fs.existsSync(TEMP_FILE)) fs.unlinkSync(TEMP_FILE);

        process.exit(0);
    } catch (err) {
        console.error('\n❌ Erreur fatale:', err.message);
        console.error(err.stack);
        if (fs.existsSync(TEMP_FILE)) fs.unlinkSync(TEMP_FILE);
        process.exit(1);
    }
}

run();
