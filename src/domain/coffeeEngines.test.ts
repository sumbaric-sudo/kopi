import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { assessElevationSuitability, getCultivarById } from './coffeeCultivars';
import {
  calculatePrecisionCoffeeDose,
  checkFertilizerIncompatibility,
  convertNutrientToKioskProduct,
  estimateCoffeeRab,
} from './fertilizerEngine';
import {
  COFFEE_DEFICIENCIES,
  COFFEE_OPTS,
  calculateEvidenceGate,
  calculateSprayTankMix,
  formatPracticalTankMeasure,
} from './coffeeDoctorEngine';
import { convertCoffeeHarvest, summarizeBlockFinancials } from './harvestCashbookEngine';
import { buildDuesCsv, buildResearchBenchmark, evaluateMemberDues } from './coopAnalyticsEngine';
import {
  COFFEE_REGION_PRESETS,
  buildGoogleMapsExternalUrl,
  buildGoogleMapsSatelliteEmbedUrl,
  isShortGoogleMapsUrl,
  latLngToTileFraction,
  parseCoordinatesInput,
  tileFractionToLatLng,
} from './locationUtils';
import {
  mapBmkgSlotsToDaily,
  mergeHybrid5DayForecast,
  normalizeBmkgAdm4,
} from './weatherHybrid';
import { DEMO_BLOCKS, DEMO_CASHBOOK_ENTRIES, DEMO_DUES_RECORDS, DEMO_HARVEST_LOGS, DEMO_USERS } from '../data/demoSeedData';
import { sanitizeFirestorePayload } from '../lib/firestoreSanitize';

test('cultivar elevation suitability checks arabika vs robusta', () => {
  const s795 = getCultivarById('arabika_s795');
  assert.equal(assessElevationSuitability(s795, 1350).status, 'optimal');
  assert.equal(assessElevationSuitability(s795, 900).status, 'marginal');
  assert.equal(assessElevationSuitability(s795, 300).status, 'unsuitable');
});

test('precision fertilizer engine scales by tree count, soil, and leaf test', () => {
  const block = DEMO_BLOCKS[0];
  const res = calculatePrecisionCoffeeDose(block, 2026);
  assert.equal(res.ageYears, 7);
  assert.equal(res.ageClass.code, 'TM_PRIMA');
  assert.equal(res.splitsPerYear, 3);
  assert.ok(res.annualTotalBlockKg.urea > 0);
  assert.ok(res.grandTotalSacks50kg > 0);
  assert.equal(res.stageBreakdown.length, 3);

  const acidBlock = { ...block, soilPh: 4.5 };
  const neutralBlock = { ...block, soilPh: 7.0 };
  const acidDose = calculatePrecisionCoffeeDose(acidBlock, 2026);
  const neutralDose = calculatePrecisionCoffeeDose(neutralBlock, 2026);
  assert.ok(acidDose.annualPerTreeGram.dolomit > neutralDose.annualPerTreeGram.dolomit);
});

test('fertilizer incompatibility guard blocks Dolomit within 21 days of Urea and 14 days of SP-36', () => {
  const logs = [
    {
      id: 'l1',
      ownerUid: 'u1',
      blockId: 'b1',
      date: '2026-11-01',
      stageCode: 'AWAL_HUJAN',
      fertilizerType: 'Dolomit (18% MgO)',
      totalKg: 200,
      totalCostIdr: 220000,
    },
  ];
  const ureaConflict = checkFertilizerIncompatibility('Urea (46% N)', '2026-11-15', logs);
  assert.equal(ureaConflict.hasConflict, true);
  assert.equal(ureaConflict.requiredGapDays, 21);

  const spConflict = checkFertilizerIncompatibility('SP-36', '2026-11-10', logs);
  assert.equal(spConflict.hasConflict, true);
  assert.equal(spConflict.requiredGapDays, 14);

  const safeUrea = checkFertilizerIncompatibility('Urea (46% N)', '2026-11-25', logs);
  assert.equal(safeUrea.hasConflict, false);
});

test('kiosk fertilizer converter handles matching, mismatched, and RAB calculations', () => {
  const conv = convertNutrientToKioskProduct('N', 46, 'urea');
  assert.equal(conv.requiredKg, 100);
  assert.equal(conv.requiredSacks50kg, 2);

  const spConv = convertNutrientToKioskProduct('P2O5', 36, 'sp36');
  assert.equal(spConv.requiredKg, 100);

  const mismatch = convertNutrientToKioskProduct('P2O5', 36, 'urea');
  assert.equal(mismatch.requiredKg, 0);
  assert.equal(mismatch.estimatedCostIdr, 0);

  const rab = estimateCoffeeRab(1, 1600, 10000);
  assert.equal(rab.seedlingsNeeded, 1760);
  assert.ok(rab.totalEstimatedCapexIdr > 0);
});

test('Dokter Kopi Evidence Gate unlocks chemical PHT only at >= 75%', () => {
  const pbko = COFFEE_OPTS.find((o) => o.id === 'pbko')!;
  const locked = calculateEvidenceGate(pbko.evidenceChecklist, ['pbko_1', 'pbko_2']);
  assert.equal(locked.score, 60);
  assert.equal(locked.unlockedChemicalPht, false);

  const unlocked = calculateEvidenceGate(pbko.evidenceChecklist, ['pbko_1', 'pbko_2', 'pbko_3']);
  assert.equal(unlocked.score, 85);
  assert.equal(unlocked.unlockedChemicalPht, true);

  const tank = calculateSprayTankMix(16, 1.5, 'ml', 400);
  assert.equal(tank.dosePerTank, 24);
  assert.equal(tank.estimatedTanksPerHa, 25);
});

test('all 6 OPTs and 6 Deficiencies have existing images, brand substitutes, and practical spoon/cap measures', () => {
  assert.equal(COFFEE_OPTS.length, 6);
  assert.equal(COFFEE_DEFICIENCIES.length, 6);

  const checkItem = (id: string, imageUrl: string, products: typeof COFFEE_OPTS[number]['chemicalProducts']) => {
    assert.ok(imageUrl.startsWith('/assets/aistudio/'), `${id} imageUrl invalid`);
    const diskPath = path.resolve(process.cwd(), 'public', imageUrl.slice(1));
    assert.ok(fs.existsSync(diskPath), `Missing image asset on disk for ${id}: ${diskPath}`);
    assert.ok(products.length >= 1, `${id} must have at least 1 chemical product option`);

    for (const prod of products) {
      assert.ok(prod.substitutes.length >= 2, `${id}/${prod.name} needs >= 2 substitutes`);
      assert.match(prod.householdMeasurePerLiter, /(sdm|sdt|tutup botol)/i, `${id}/${prod.name} missing household measure`);
      assert.match(prod.householdMeasurePerTank16L, /(sdm|sdt|tutup botol)/i, `${id}/${prod.name} missing 16L tank measure`);

      const m16 = formatPracticalTankMeasure(16, prod.dosePerLiter, prod.unit, prod.formulationType);
      assert.ok(m16.includes('tangki 16L'));
      if (prod.formulationType === 'liquid') {
        assert.ok(m16.includes('tutup botol'), `${id}/${prod.name} liquid option must show tutup botol`);
      } else {
        assert.match(m16, /(sdm|sdt)/i, `${id}/${prod.name} powder option must show sdm/sdt`);
      }
    }
  };

  for (const opt of COFFEE_OPTS) {
    checkItem(opt.id, opt.imageUrl, opt.chemicalProducts);
  }
  for (const def of COFFEE_DEFICIENCIES) {
    checkItem(def.id, def.imageUrl, def.chemicalOptions);
  }
});

test('locationUtils parses raw coordinates, Google Maps URLs, and slippy tiles accurately', () => {
  assert.deepEqual(parseCoordinatesInput('-7.2465, 110.0954'), { lat: -7.2465, lng: 110.0954 });
  assert.deepEqual(
    parseCoordinatesInput('https://www.google.com/maps/place/Aceh/@4.5972,96.8195,14z'),
    { lat: 4.5972, lng: 96.8195 }
  );
  assert.deepEqual(
    parseCoordinatesInput('https://maps.google.com/?q=-8.2542,115.3274'),
    { lat: -8.2542, lng: 115.3274 }
  );
  assert.deepEqual(
    parseCoordinatesInput('https://www.google.com/maps/place/Test/data=!3d-2.9718!4d119.9035'),
    { lat: -2.9718, lng: 119.9035 }
  );
  assert.deepEqual(parseCoordinatesInput('geo:-7.2465,110.0954?q=-7.2465,110.0954'), {
    lat: -7.2465,
    lng: 110.0954,
  });
  assert.deepEqual(parseCoordinatesInput('4°35\'49.9"N 96°49\'10.2"E'), {
    lat: 4.5972,
    lng: 96.8195,
  });
  assert.deepEqual(parseCoordinatesInput('https://www.google.com/maps/search/?api=1&query=-8.2542%2C115.3274'), {
    lat: -8.2542,
    lng: 115.3274,
  });
  assert.equal(isShortGoogleMapsUrl('https://maps.app.goo.gl/abc123XYZ'), true);
  assert.equal(isShortGoogleMapsUrl('https://www.google.com/maps/@-7.2,110.1,15z'), false);
  assert.equal(parseCoordinatesInput('bukan koordinat valid'), null);
  assert.equal(parseCoordinatesInput('120.5, 210.2'), null);

  const mapsUrl = buildGoogleMapsExternalUrl(4.5972, 96.8195);
  assert.ok(mapsUrl.startsWith('https://www.google.com/maps/search/'));
  assert.ok(mapsUrl.includes('4.59720'));

  const frac = latLngToTileFraction(-7.2465, 110.0954, 12);
  const back = tileFractionToLatLng(frac.x, frac.y, 12);
  assert.ok(Math.abs(back.lat - -7.2465) < 0.001);
  assert.ok(Math.abs(back.lng - 110.0954) < 0.001);
});

test('coffee harvest conversion and cashbook summary calculate SNI 12.5% green bean, HPP, and negative profit', () => {
  const conv = convertCoffeeHarvest({
    species: 'arabika',
    cherryKg: 1000,
    redCherryPercent: 95,
    processMethod: 'full_washed',
    defectPercent: 4,
    moisturePercent: 12.5,
    pricePerKgIdr: 100000,
    priceUnit: 'green_bean',
  });
  assert.ok(conv.greenBeanKg > 170 && conv.greenBeanKg < 195);
  assert.equal(conv.qualityTier, 'Specialty / Petik Merah');
  assert.equal(conv.grossRevenueIdr, Math.round(conv.greenBeanKg * 100000));

  const blockHarvests = DEMO_HARVEST_LOGS.filter((h) => h.blockId === 'block-gayo-s795');
  const blockCash = DEMO_CASHBOOK_ENTRIES.filter((c) => c.blockId === 'block-gayo-s795');
  const summary = summarizeBlockFinancials(1.5, blockHarvests, blockCash);
  assert.ok(summary.netProfitIdr > 0);
  assert.ok(summary.hppPerKgGreenBean > 0);

  const deficitSummary = summarizeBlockFinancials(
    1.0,
    [],
    [
      {
        id: 'c_exp',
        ownerUid: 'u1',
        blockId: 'b1',
        date: '2026-02-10',
        type: 'expense',
        category: 'Pemupukan & Amelioran',
        description: 'Pupuk awal tahun',
        amountIdr: 1250000,
      },
    ]
  );
  assert.equal(deficitSummary.netProfitIdr, -1250000);
  assert.equal(deficitSummary.monthlySeries[0].netProfitIdr, -1250000);
});

test('cooperative dues evaluator and research benchmark year filter work accurately', () => {
  const evalGayo = evaluateMemberDues(DEMO_USERS[0].uid, DEMO_DUES_RECORDS, 2026, 50000, 2026, 12);
  assert.equal(evalGayo.paidMonthsCount, 11);
  assert.deepEqual(evalGayo.overdueMonths, [12]);
  assert.equal(evalGayo.isArrears, true);

  const csv = buildDuesCsv(DEMO_USERS, DEMO_DUES_RECORDS, 2026, 50000, 2026, 12);
  assert.ok(csv.includes('Hendra Saputra'));
  assert.ok(csv.includes('Lunas'));

  const b = DEMO_BLOCKS[0];
  const harvestsByBlock = {
    [b.id]: [
      {
        id: 'h25',
        ownerUid: b.ownerUid,
        blockId: b.id,
        date: '2025-07-10',
        cherryKg: 500,
        redCherryPercent: 90,
        processMethod: 'full_washed' as const,
        greenBeanKg: 90,
        grossRevenueIdr: 9000000,
      },
      {
        id: 'h26',
        ownerUid: b.ownerUid,
        blockId: b.id,
        date: '2026-07-10',
        cherryKg: 800,
        redCherryPercent: 94,
        processMethod: 'full_washed' as const,
        greenBeanKg: 145,
        grossRevenueIdr: 14500000,
      },
    ],
  };
  const benchAll = buildResearchBenchmark([b], harvestsByBlock, {}, {}, 'all');
  assert.equal(benchAll.rows[0].totalGreenBeanKg, 235);
  const bench2026 = buildResearchBenchmark([b], harvestsByBlock, {}, {}, 2026);
  assert.equal(bench2026.rows[0].totalGreenBeanKg, 145);
  const bench2024 = buildResearchBenchmark([b], harvestsByBlock, {}, {}, 2024);
  assert.equal(bench2024.rows[0].totalGreenBeanKg, 0);
});

test('sanitizeFirestorePayload strips undefined, NaN, and Infinity while preserving zero and booleans', () => {
  const cleaned = sanitizeFirestorePayload({
    blockName: 'Blok A',
    soilPh: Number.NaN,
    elevationMdpl: Number.POSITIVE_INFINITY,
    shadePercent: 0,
    isArchived: false,
    notes: undefined,
    kioskPrices: {
      urea: 135000,
      dolomit: Number.NaN,
      kompos: undefined,
    },
    tags: ['arabika', undefined, Number.NaN],
  });
  assert.deepEqual(cleaned, {
    blockName: 'Blok A',
    shadePercent: 0,
    isArchived: false,
    kioskPrices: { urea: 135000 },
    tags: ['arabika'],
  });
});

test('weatherHybrid aggregates BMKG 3-hourly slots and merges 5-day hybrid forecast accurately', () => {
  assert.equal(normalizeBmkgAdm4('11.04.07.2001'), '11.04.07.2001');
  assert.equal(normalizeBmkgAdm4('invalid-code'), undefined);
  assert.equal(normalizeBmkgAdm4('1104072001'), undefined);

  const bmkgSlots = [
    [
      { local_datetime: '2026-12-16 09:00:00', t: 20, tp: 2.5, hu: 82, weather: 61, weather_desc: 'Hujan Ringan' },
      { local_datetime: '2026-12-16 12:00:00', t: 26, tp: 5.0, hu: 78, weather: 63, weather_desc: 'Hujan Sedang' },
      { local_datetime: '2026-12-16 15:00:00', t: 24, tp: 5.0, hu: 80, weather: 61, weather_desc: 'Hujan Ringan' },
    ],
    [
      { local_datetime: '2026-12-17 09:00:00', t: 19, tp: 0, hu: 74, weather: 1, weather_desc: 'Cerah Berawan' },
      { local_datetime: '2026-12-17 12:00:00', t: 25, tp: 0, hu: 70, weather: 1, weather_desc: 'Cerah Berawan' },
      { local_datetime: '2026-12-17 15:00:00', t: 23, tp: 0, hu: 75, weather: 2, weather_desc: 'Berawan' },
    ],
    [
      { local_datetime: '2026-12-18 09:00:00', t: 22, tp: 1.5, hu: 82, weather: 61, weather_desc: 'Hujan Ringan' },
      { local_datetime: '2026-12-18 12:00:00', t: 25, tp: 2.5, hu: 80, weather: 61, weather_desc: 'Hujan Ringan' },
      { local_datetime: '2026-12-18 15:00:00', t: 23, tp: 1.5, hu: 81, weather: 61, weather_desc: 'Hujan Ringan' },
    ],
  ];

  const bmkgDays = mapBmkgSlotsToDaily(bmkgSlots);
  assert.equal(bmkgDays.length, 3);
  assert.equal(bmkgDays[0].precipitationMm, 12.5);
  assert.equal(bmkgDays[0].slotsCount, 3);
  assert.equal(bmkgDays[0].tempMax, 26);
  assert.equal(bmkgDays[0].tempMin, 20);
  assert.equal(bmkgDays[0].weatherDesc, 'Hujan Sedang');
  assert.equal(bmkgDays[0].source, 'bmkg');

  const openMeteoDays = [
    { date: '2026-12-16', tempMax: 27, tempMin: 18, precipitationMm: 4, weatherCode: 2 },
    { date: '2026-12-17', tempMax: 27, tempMin: 18, precipitationMm: 2, weatherCode: 2 },
    { date: '2026-12-18', tempMax: 26, tempMin: 18, precipitationMm: 8, weatherCode: 61 },
    { date: '2026-12-19', tempMax: 25, tempMin: 17, precipitationMm: 60, weatherCode: 63 },
    { date: '2026-12-20', tempMax: 24, tempMin: 17, precipitationMm: 50, weatherCode: 95 },
  ];

  const hybrid = mergeHybrid5DayForecast({
    bmkgDays,
    openMeteoDays,
    latitude: 4.5972,
    longitude: 96.8195,
    adm4Code: '11.04.07.2001',
    adm4Label: 'Arul Badak, Pegasing',
    bmkgCentroid: { lat: 4.6012, lng: 96.8211 },
  });

  assert.equal(hybrid.days.length, 5);
  assert.equal(hybrid.sourceMode, 'bmkg_hybrid');
  assert.equal(hybrid.days[0].source, 'bmkg');
  assert.equal(hybrid.days[0].precipitationMm, 12.5);
  assert.equal(hybrid.days[3].source, 'open_meteo');
  assert.equal(hybrid.days[4].source, 'open_meteo');
  assert.equal(hybrid.total5DayRainMm, 128);
  assert.equal(hybrid.recommendedRegime, 'hujan_lebat');
  assert.deepEqual(hybrid.bmkgCentroid, { lat: 4.6012, lng: 96.8211 });

  // Late-evening partial BMKG day (<= 2 slots) reconciles with Open-Meteo full-day envelope
  const partialLateEvening = mergeHybrid5DayForecast({
    bmkgDays: [
      {
        date: '2026-12-16',
        tempMax: 21,
        tempMin: 19,
        precipitationMm: 0.5,
        weatherCode: 2,
        source: 'bmkg',
        slotsCount: 1,
      },
    ],
    openMeteoDays: [
      { date: '2026-12-16', tempMax: 28, tempMin: 17, precipitationMm: 14.2, weatherCode: 61 },
    ],
    latitude: 4.5972,
    longitude: 96.8195,
  });
  assert.equal(partialLateEvening.days[0].precipitationMm, 14.2);
  assert.equal(partialLateEvening.days[0].tempMax, 28);
  assert.equal(partialLateEvening.days[0].tempMin, 17);

  const fallbackOnly = mergeHybrid5DayForecast({
    bmkgDays: [],
    openMeteoDays: openMeteoDays.map((d) => ({ ...d, precipitationMm: 1 })),
    latitude: 4.5972,
    longitude: 96.8195,
  });
  assert.equal(fallbackOnly.sourceMode, 'open_meteo_only');
  assert.equal(fallbackOnly.recommendedRegime, 'kemarau');
});

test('keyless Google Maps satellite embed URL and coffee presets adm4 validation', () => {
  const embed = buildGoogleMapsSatelliteEmbedUrl(4.5972, 96.8195, 17, 'k');
  assert.ok(embed.startsWith('https://maps.google.com/maps?'));
  assert.ok(embed.includes('t=k'));
  assert.ok(embed.includes('z=17'));
  assert.ok(embed.includes('output=embed'));
  assert.ok(!embed.includes('key='));

  for (const preset of COFFEE_REGION_PRESETS) {
    assert.ok(normalizeBmkgAdm4(preset.adm4Code), `Invalid adm4Code on preset ${preset.label}`);
    assert.ok(preset.adm4Label.length > 5);
  }
});

import {
  calculateFertilizerCostFromSackPrice,
  getFertilizerBagWeightKg,
  inferKioskKeyFromFertilizerName,
} from './fertilizerEngine';
import { getCultivarsBySpecies } from './coffeeCultivars';
import { parseFlexibleDecimal, sanitizeDecimalDraft } from '../utils/numberInput';

test('parseFlexibleDecimal and sanitizeDecimalDraft accept Indonesian commas and dots seamlessly', () => {
  assert.equal(sanitizeDecimalDraft('12,50kg'), '12,50');
  assert.equal(sanitizeDecimalDraft('1.250,5'), '1.250,5');
  assert.equal(parseFlexibleDecimal('12,5'), 12.5);
  assert.equal(parseFlexibleDecimal('0.75'), 0.75);
  assert.equal(parseFlexibleDecimal('92,55'), 92.55);
  assert.equal(parseFlexibleDecimal('1.250,5'), 1250.5);
  assert.equal(parseFlexibleDecimal('125000'), 125000);
  assert.equal(parseFlexibleDecimal('1,250'), 1.25);
  assert.ok(Number.isNaN(parseFlexibleDecimal('')));
  assert.ok(Number.isNaN(parseFlexibleDecimal('abc')));
});

test('fertilizer sack weights use 25 kg/sak for Borate and 50 kg/sak for standard fertilizers', () => {
  assert.equal(getFertilizerBagWeightKg('borate'), 25);
  assert.equal(getFertilizerBagWeightKg('Borate / HGFB (B)'), 25);
  assert.equal(getFertilizerBagWeightKg('urea'), 50);
  assert.equal(getFertilizerBagWeightKg('NPK Phonska (15-15-15)'), 50);
  assert.equal(inferKioskKeyFromFertilizerName('Borate / HGFB (B)'), 'borate');

  const borateCost = calculateFertilizerCostFromSackPrice(37.5, 400000, 'Borate / HGFB (B)');
  assert.equal(borateCost.bagWeightKg, 25);
  assert.equal(borateCost.sacks, 1.5);
  assert.equal(borateCost.totalCostIdr, 600000);

  const ureaCost = calculateFertilizerCostFromSackPrice(125, 135000, 'Urea (46% N)');
  assert.equal(ureaCost.bagWeightKg, 50);
  assert.equal(ureaCost.sacks, 2.5);
  assert.equal(ureaCost.totalCostIdr, 337500);
});

test('tidak_diketahui species and expanded Indonesian cultivar catalog work cleanly', () => {
  const unknownCultivars = getCultivarsBySpecies('tidak_diketahui');
  assert.ok(unknownCultivars.some((c) => c.id === 'tidak_diketahui_kebun_rakyat'));
  assert.ok(getCultivarsBySpecies('arabika').length >= 8);
  assert.ok(getCultivarsBySpecies('robusta').length >= 8);

  const conv = convertCoffeeHarvest({
    species: 'tidak_diketahui',
    cherryKg: 100.5,
    redCherryPercent: 90.5,
    processMethod: 'full_washed',
    defectPercent: 3.5,
    moisturePercent: 12.5,
    pricePerKgIdr: 85000,
    priceUnit: 'green_bean',
  });
  assert.ok(conv.greenBeanKg > 15 && conv.greenBeanKg < 25);
  assert.ok(conv.grossRevenueIdr > 0);
});


