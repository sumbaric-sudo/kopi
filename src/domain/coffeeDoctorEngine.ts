export type DeficiencyZone = 'daun_tua' | 'daun_muda' | 'pucuk_ranting' | 'pertumbuhan';

export interface AgroChemicalProductOption {
  name: string;
  substitutes: string[];
  activeIngredient: string;
  formulationType: 'liquid' | 'powder';
  dosePerLiter: number; // g or ml per liter
  unit: 'g' | 'ml';
  householdMeasurePerLiter: string;
  householdMeasurePerTank16L: string;
  applicationMethod: string;
  intervalDays: number;
  maxApplicationsPerSeason: number;
  safetyNote: string;
}

export interface CoffeeDeficiencyItem {
  id: string;
  nutrient: string;
  symbol: string;
  title: string;
  zone: DeficiencyZone;
  zoneLabel: string;
  accentColor: string;
  imageUrl: string;
  imageCaption: string;
  summary: string;
  visualCues: string[];
  diagnosticChecklist: Array<{ id: string; label: string; weight: number }>;
  soilCorrectionDose: string;
  foliarCorrectionDose: string;
  chemicalOptions: AgroChemicalProductOption[];
  cautionNote: string;
}

export interface CoffeeOptItem {
  id: string;
  name: string;
  latinName: string;
  category: 'hama' | 'penyakit';
  zone: 'buah' | 'daun' | 'batang_cabang' | 'akar_pangkal';
  zoneLabel: string;
  severityPotential: 'Tinggi' | 'Sedang' | 'Rendah';
  imageUrl: string;
  imageCaption: string;
  summary: string;
  symptoms: string[];
  evidenceChecklist: Array<{ id: string; label: string; weight: number }>;
  conservativePhtActions: string[];
  chemicalUnlockMode: 'Kontak / Protektan' | 'Sistemik / Kuratif';
  chemicalProducts: AgroChemicalProductOption[];
  recheckDays: number;
}

export const FARMING_MEASURES_GUIDE = [
  '1 sendok teh (sdt) rata ≈ 5 ml (cairan) atau 3–4 g (serbuk/tepung WP/kristal).',
  '1 sendok makan (sdm) rata ≈ 15 ml (cairan) atau 10–12 g (serbuk; munjung ≈ 15 g).',
  '1 tutup botol produk cair standar (kemasan 100–500 ml) ≈ 10 ml (gunakan hanya untuk formulasi cair).',
];

function formatCompactCount(val: number): string {
  if (val < 0.3) return '±1/4';
  if (val < 0.45) return '±1/3';
  if (val < 0.65) return '±1/2';
  if (val < 0.85) return '±3/4';
  if (val < 1.2) return '1';
  return val.toFixed(1).replace(/\.0$/, '').replace('.', ',');
}

export function formatPracticalTankMeasure(
  tankVolumeLiters: 14 | 16 | 20,
  dosePerLiter: number,
  unit: 'g' | 'ml',
  formulationType: 'liquid' | 'powder'
): string {
  const total = tankVolumeLiters * dosePerLiter;
  if (formulationType === 'liquid' || unit === 'ml') {
    const caps = total / 10;
    const sdm = total / 15;
    const sdt = total / 5;
    if (total < 15) {
      return `±${formatCompactCount(caps)} tutup botol (≈ ${formatCompactCount(sdt)} sdt) / tangki ${tankVolumeLiters}L`;
    }
    return `±${formatCompactCount(caps)} tutup botol (≈ ${formatCompactCount(sdm)} sdm / ${formatCompactCount(sdt)} sdt) / tangki ${tankVolumeLiters}L`;
  }
  const sdm = total / 11;
  const sdt = total / 3.5;
  if (total < 15) {
    return `±${formatCompactCount(sdt)} sdt rata (serbuk; timbang bila perlu) / tangki ${tankVolumeLiters}L`;
  }
  return `±${formatCompactCount(sdm)} sdm rata (≈ ${formatCompactCount(sdt)} sdt) / tangki ${tankVolumeLiters}L`;
}

export const COFFEE_DEFICIENCIES: CoffeeDeficiencyItem[] = [
  {
    id: 'def_n',
    nutrient: 'Nitrogen',
    symbol: 'N',
    title: 'Defisiensi Nitrogen (N)',
    zone: 'daun_tua',
    zoneLabel: 'Daun Tua / Bawah',
    accentColor: '#D97706',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_faac74863c7e7535_7359a2c9.jpeg',
    imageCaption: 'Daun tua kopi menguning pucat merata hingga ke tulang daun akibat kekurangan Nitrogen (N).',
    summary: 'Klorosis merata kuning pucat dimulai dari daun tua bagian bawah tajuk, pertumbuhan tunas terhambat, dan buah muda mudah rontok.',
    visualCues: [
      'Daun tua menguning merata termasuk tulang daun (berbeda dengan defisiensi Mg yang tulang daunnya tetap hijau).',
      'Tajuk tampak jarang, panjang ruas cabang pendek, dan ukuran cherry mengecil.',
      'Sering muncul pada kebun tanpa pohon penaung legum (Lamtoro/Dadap) atau saat curah hujan tinggi mencuci nitrat.',
    ],
    diagnosticChecklist: [
      { id: 'n_1', label: 'Daun tua/bawah menguning seragam sampai tulang daun', weight: 35 },
      { id: 'n_2', label: 'Pertumbuhan tunas ortotrop/plagiotrop melambat & daun mengecil', weight: 25 },
      { id: 'n_3', label: 'Tidak ada bekas tusukan serangga atau spora oranye di balik daun', weight: 20 },
      { id: 'n_4', label: 'Riwayat pupuk Urea/ZA tertunda > 4 bulan atau naungan legum minim', weight: 20 },
    ],
    soilCorrectionDose: 'Urea 80–120 g/pohon atau ZA 150–200 g/pohon (ditugal/piringan saat tanah lembap, jeda ≥ 21 hari dari Dolomit).',
    foliarCorrectionDose: 'Semprot pupuk daun tinggi Nitrogen (Bayfolan Cair / Gandasil D 2 ml–2 g/L) 2× interval 10 hari sebagai pemulihan cepat.',
    chemicalOptions: [
      {
        name: 'Bayfolan (Pupuk Daun Cair NPK 11-8-6 + Mikro)',
        substitutes: ['Vitabloom 30-10-10', 'Sampurna D', 'Mamigro 25-6-6'],
        activeIngredient: 'Nitrogen 11% + P₂O₅ 8% + K₂O 6% + Unsur Mikro',
        formulationType: 'liquid',
        dosePerLiter: 2.0,
        unit: 'ml',
        householdMeasurePerLiter: '2 ml/L = ±1/5 tutup botol atau ±2/5 sdt per 1 L air',
        householdMeasurePerTank16L: '±3,2 tutup botol (≈ 2 sdm) per tangki 16L',
        applicationMethod: 'Semprot Merata Permukaan & Balik Daun (Pagi ≤ 09.00)',
        intervalDays: 10,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Utamakan koreksi tanah Urea/ZA sebagai sumber N utama; jangan campur dengan fungisida tembaga (Nordox).',
      },
      {
        name: 'Gandasil D (Pupuk Daun Kristal Tinggi N)',
        substitutes: ['Growmore 32-10-10', 'NPK Kristal Hijau 20-10-10', 'Urea Foliar 5 g/L'],
        activeIngredient: 'N 20% + P₂O₅ 15% + K₂O 15% + Mg & Mikro',
        formulationType: 'powder',
        dosePerLiter: 2.0,
        unit: 'g',
        householdMeasurePerLiter: '2 g/L = ±1/2 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±3 sdm rata (32 g) per tangki 16L',
        applicationMethod: 'Semprot Tajuk & Kocor Ringan Pupuk Tanah Urea/ZA',
        intervalDays: 10,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Untuk aplikasi tanah langsung: larutkan Urea/Nitrea atau ZA 10–15 g/L (±1–1,5 sdm/L) dikocor 2 L/pohon bila kemarau ringan.',
      },
    ],
    cautionNote: 'Jangan beri N berlebih di awal kemarau atau saat naungan > 45% karena memicu cabang air lunak dan rentan karat daun.',
  },
  {
    id: 'def_p',
    nutrient: 'Fosfor',
    symbol: 'P',
    title: 'Defisiensi Fosfor (P)',
    zone: 'daun_tua',
    zoneLabel: 'Daun Tua / Bawah',
    accentColor: '#7C3AED',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_5856164b2bf71fbc_0ed18aae.jpeg',
    imageCaption: 'Daun tua kopi hijau kusam dengan semburat keunguan-cokelat akibat defisiensi Fosfor (P).',
    summary: 'Daun tua hijau gelap kusam dengan semburat keunguan/perunggu di tepi daun, pembungaan serempak berkurang, dan akar serabut lemah.',
    visualCues: [
      'Tepi dan ujung daun tua berwarna cokelat keunguan atau perunggu kusam.',
      'Daun tua rontok lebih cepat dan jumlah dompolan bunga per ruas sedikit.',
      'Sangat umum pada tanah Andisol vulkanik atau Podsolik masam (pH < 5,2) akibat fiksasi Al/Fe.',
    ],
    diagnosticChecklist: [
      { id: 'p_1', label: 'Daun tua menunjukkan warna hijau gelap kusam atau semburat ungu-perunggu', weight: 35 },
      { id: 'p_2', label: 'Tanah Andisol/Podsolik dengan pH < 5,4', weight: 25 },
      { id: 'p_3', label: 'Pembentukan akar serabut dangkal lemah & bunga sedikit', weight: 20 },
      { id: 'p_4', label: 'Tidak ditemukan bercak nekrotik mata ayam', weight: 20 },
    ],
    soilCorrectionDose: 'SP-36 70–100 g/pohon (atau TSP / Rock Phosphate) dibenamkan di alur rorak piringan bersama kompos kulit kopi 5–10 kg/pohon.',
    foliarCorrectionDose: 'Semprot MerokeMKP (0-52-34) 2,5–3 g/L atau pupuk cair tinggi P (2 ml/L) saat inisiasi bunga sore hari.',
    chemicalOptions: [
      {
        name: 'MerokeMKP (Mono Kalium Fosfat 0-52-34)',
        substitutes: ['Pak Tani MKP', 'Saprodap (16-20-0 + S)', 'Gandasil B'],
        activeIngredient: 'Fosfat (P₂O₅) 52% + Kalium (K₂O) 34% Larut Air 100%',
        formulationType: 'powder',
        dosePerLiter: 3.0,
        unit: 'g',
        householdMeasurePerLiter: '3 g/L = ±3/4–1 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±4,5 sdm rata (48 g) per tangki 16L',
        applicationMethod: 'Semprot Daun Sore Hari & Kocor Piringan',
        intervalDays: 14,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Sangat aman tanpa klor; jangan dicampur langsung dengan pupuk berkalsium tinggi (CaNO₃/CalsiBor) dalam 1 tangki pekat karena mengendap.',
      },
      {
        name: 'Nutri-P / Fosfat Cair Konsentrat (Suplemen P Cair)',
        substitutes: ['Growmore 10-55-10', 'NPK Phonska Plus 15-15-15 (Kocor)', 'SP-36 Petrokimia (Tabur Tanah)'],
        activeIngredient: 'Fosfat Mudah Tersedia (P₂O₅ 30–55%)',
        formulationType: 'liquid',
        dosePerLiter: 2.0,
        unit: 'ml',
        householdMeasurePerLiter: '2 ml/L = ±1/5 tutup botol atau ±2/5 sdt per 1 L air',
        householdMeasurePerTank16L: '±3,2 tutup botol (≈ 2 sdm) per tangki 16L',
        applicationMethod: 'Semprot Daun & Rangsang Akar / Bunga',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Wajib kombinasikan dengan pengapuran Dolomit dan kompos di tanah masam pH < 5,3 agar Fosfor tidak diikat Aluminium.',
      },
    ],
    cautionNote: 'Wajib jeda ≥ 14 hari dari aplikasi Dolomit agar fosfat tidak terikat menjadi kalsium fosfat tak larut.',
  },
  {
    id: 'def_k',
    nutrient: 'Kalium',
    symbol: 'K',
    title: 'Defisiensi Kalium (K)',
    zone: 'daun_tua',
    zoneLabel: 'Daun Tua / Bawah',
    accentColor: '#DC2626',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_499cf6485b55df65_efbdbec7.jpeg',
    imageCaption: 'Ujung dan tepi daun tua kopi mengering cokelat gosong (leaf scorch) khas defisiensi Kalium (K).',
    summary: 'Tepi daun tua menguning lalu mengering kecokelatan (leaf scorch), biji kopi kempos/hampa meningkat, dan cabang mudah mati pucuk (dieback).',
    visualCues: [
      'Nekrosis (gosong cokelat tua) mulai dari ujung dan tepi daun tua, bagian tengah daun tetap hijau.',
      'Buah kopi rentan rontok saat pengisian biji dan rendemen green bean turun drastis.',
      'Paling sering muncul setelah panen raya berat (overbearing dieback) pada klon produktivitas tinggi.',
    ],
    diagnosticChecklist: [
      { id: 'k_1', label: 'Tepi dan ujung daun tua gosong cokelat kering dengan batas kuning jelas', weight: 35 },
      { id: 'k_2', label: 'Muncul bersamaan dengan beban buah lebat atau pasca-panen raya', weight: 25 },
      { id: 'k_3', label: 'Biji kopi banyak yang ringan/hampa atau kulit buah keriput', weight: 20 },
      { id: 'k_4', label: 'Cabang primer mulai mengering dari ujung (dieback)', weight: 20 },
    ],
    soilCorrectionDose: 'KCl (MOP 60% K₂O) 100–150 g/pohon pada tahap pembesaran buah dan pasca-panen + mulsa kulit cherry terkompos.',
    foliarCorrectionDose: 'Semprot Krista-K (KNO₃ 13-0-46) 3 g/L atau Kalinet Cair 2,5 ml/L pada fase pentil hingga pemasakan cherry.',
    chemicalOptions: [
      {
        name: 'Krista-K (KNO₃ Putih 13-0-46)',
        substitutes: ['KNO₃ CPN Putih Prill/Crystal', 'MerokeMKP (0-52-34)', 'ZK / Kalium Sulfat Larut'],
        activeIngredient: 'Kalium Oksida (K₂O) 46% + Nitrogen Nitrat 13%',
        formulationType: 'powder',
        dosePerLiter: 3.0,
        unit: 'g',
        householdMeasurePerLiter: '3 g/L = ±3/4–1 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±4,5 sdm rata (48 g) per tangki 16L',
        applicationMethod: 'Semprot Tajuk Buah & Kocor Perakaran',
        intervalDays: 14,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Memperbesar ukuran bean, menaikkan rendemen, dan mengurangi mati pucuk setelah panen lebat.',
      },
      {
        name: 'Kalinet Cair / Pupuk Kalium Cair Tinggi K',
        substitutes: ['KCl Mahkota / MOP 60% (Benam Tanah)', 'NPK Mutiara Grower 15-09-20+TE', 'K-Bioboost'],
        activeIngredient: 'Kalium Larut Tinggi (K₂O 15–30% Cair)',
        formulationType: 'liquid',
        dosePerLiter: 2.5,
        unit: 'ml',
        householdMeasurePerLiter: '2,5 ml/L = ±1/4 tutup botol atau ±1/2 sdt per 1 L air',
        householdMeasurePerTank16L: '±4 tutup botol (40 ml ≈ 2,5 sdm) per tangki 16L',
        applicationMethod: 'Semprot Daun & Dompolan Buah (Pagi / Sore)',
        intervalDays: 14,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Untuk suplai jangka panjang di tanah miring, wajib benam KCl 100–150 g/pohon di rorak agar tidak hanyut air hujan.',
      },
    ],
    cautionNote: 'Pada lahan miring, wajib benam KCl atau beri mulsa agar kalium tidak hilang terbawa aliran permukaan.',
  },
  {
    id: 'def_mg',
    nutrient: 'Magnesium',
    symbol: 'Mg',
    title: 'Defisiensi Magnesium (Mg)',
    zone: 'daun_tua',
    zoneLabel: 'Daun Tua / Bawah',
    accentColor: '#EA580C',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_d810189182471fb2_6347713a.jpeg',
    imageCaption: 'Pola klorosis tulang ikan kuning-oranye antar tulang daun tua dengan tulang daun tetap hijau (defisiensi Mg).',
    summary: 'Klorosis antar-tulang daun (pola tulang ikan / herring-bone) kuning-oranye pada daun tua, sementara tulang daun tetap hijau.',
    visualCues: [
      'Pola garis kuning di antara tulang daun sejajar membentuk motif tulang ikan khas.',
      'Umum terjadi pada tanah masam tercuci atau akibat aplikasi KCl dosis tinggi terus-menerus (antagonisme K–Mg).',
    ],
    diagnosticChecklist: [
      { id: 'mg_1', label: 'Daun tua kuning di antara tulang daun, tulang daun utama tetap hijau', weight: 40 },
      { id: 'mg_2', label: 'Gejala mulai dari pangkal cabang berbuah bagian bawah', weight: 25 },
      { id: 'mg_3', label: 'pH tanah < 5,5 atau aplikasi KCl tinggi tanpa Dolomit', weight: 20 },
      { id: 'mg_4', label: 'Tidak ada spora karat oranye di permukaan bawah daun', weight: 15 },
    ],
    soilCorrectionDose: 'Dolomit 250–350 g/pohon (jika pH < 5,5) atau Kieserite 80–120 g/pohon (jika pH sudah ≥ 5,8).',
    foliarCorrectionDose: 'Semprot Magnesium Sulfat larut (MerokeMAG-S 3 g/L) atau pupuk cair Mg 2 ml/L untuk pemulihan hijau daun cepat.',
    chemicalOptions: [
      {
        name: 'MerokeMAG-S (Magnesium Sulfat Heptahidrat)',
        substitutes: ['Pak Tani MgSO₄', 'Kieserite 27% MgO (Tabur Tanah)', 'Pupuk Epsom Salt Pertanian'],
        activeIngredient: 'Magnesium Oksida (MgO) 16% + Sulfur (S) 13% Larut Air',
        formulationType: 'powder',
        dosePerLiter: 3.0,
        unit: 'g',
        householdMeasurePerLiter: '3 g/L = ±3/4–1 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±4,5 sdm rata (48 g) per tangki 16L',
        applicationMethod: 'Semprot Daun & Kocor Daerah Perakaran (Piringan)',
        intervalDays: 14,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Tidak menaikkan pH tanah sehingga aman di tanah ber-pH netral maupun masam; hindari pencampuran dengan Kalsium pekat.',
      },
      {
        name: 'Dolomit Super / Kebomas Dolomit (Amelioran Tanah + Mg Cair)',
        substitutes: ['Kieserite Mutiara', 'CalMag Cair (2 ml/L)', 'NPK Mutiara Profesional 9-25-25+Mg'],
        activeIngredient: 'CaMg(CO₃)₂ (MgO 18–22% + CaO 30%) / CalMag Cair',
        formulationType: 'liquid',
        dosePerLiter: 2.0,
        unit: 'ml',
        householdMeasurePerLiter: 'Bila CalMag cair: 2 ml/L (±1/5 tutup botol). Bila Dolomit tabur: 250–350 g/pohon',
        householdMeasurePerTank16L: 'CalMag cair: ±3,2 tutup botol / tangki 16L (Dolomit: tabur melingkar piringan)',
        applicationMethod: 'Semprot Daun (CalMag Cair) & Tabur Piringan (Dolomit)',
        intervalDays: 21,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Wajib jeda ≥ 21 hari antara aplikasi Dolomit tabur dengan Urea/ZA agar N tidak menguap sebagai amonia.',
      },
    ],
    cautionNote: 'Perhatikan jeda ≥ 21 hari jika menggunakan Dolomit terhadap Urea/ZA.',
  },
  {
    id: 'def_b',
    nutrient: 'Boron',
    symbol: 'B',
    title: 'Defisiensi Boron (B)',
    zone: 'pucuk_ranting',
    zoneLabel: 'Pucuk & Bunga / Buah',
    accentColor: '#0284C7',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_5a9ebc66310af643_68b27e89.jpeg',
    imageCaption: 'Daun muda kopi di pucuk mengeriting asimetris, tebal rapuh dan kuncup mati akibat defisiensi Boron (B).',
    summary: 'Daun muda di ujung tunas mengeriting, menebal rapuh, berbentuk asimetris seperti sendok/kipas, serta bunga rontok sebelum jadi pentil.',
    visualCues: [
      'Tunas pucuk pendek memadat (roset), daun muda keriput dan kaku mudah patah.',
      'Kegagalan penyerbukan bunga (fruit set rendah) meski pembungaan awal tampak lebat.',
    ],
    diagnosticChecklist: [
      { id: 'b_1', label: 'Daun muda pucuk melengkung/asimetris, tebal dan rapuh saat diremas', weight: 35 },
      { id: 'b_2', label: 'Ruas pucuk memendek membentuk roset atau tunas samping bercabang banyak', weight: 25 },
      { id: 'b_3', label: 'Bunga banyak gugur sebelum menjadi pentil buah (fruit set buruk)', weight: 25 },
      { id: 'b_4', label: 'Tanah berpasir atau habis musim kemarau panjang', weight: 15 },
    ],
    soilCorrectionDose: 'Borate / HGFB 46% 10–15 g/pohon dicampur rata dengan kompos di piringan (jangan melebihi dosis karena rentan keracunan B).',
    foliarCorrectionDose: 'Semprot Solubor / Meroke BORON 0,75–1 g/L atau Boron Cair 1,5 ml/L tepat menjelang bunga mekar.',
    chemicalOptions: [
      {
        name: 'Solubor / Meroke BORON (Disodium Octaborate 20,5% B)',
        substitutes: ['Borax / HGFB 46% B₂O₃ (Tabur Tanah)', 'Fertibor 15% B', 'Microbion Boron'],
        activeIngredient: 'Boron (B) 20,5% Larut Air Penuh',
        formulationType: 'powder',
        dosePerLiter: 0.75,
        unit: 'g',
        householdMeasurePerLiter: '0,75–1 g/L = ±1/4 sdt rata per 1 L air (dosis rendah presisi)',
        householdMeasurePerTank16L: '±3,5 sdt rata (≈ 1 sdm rata = 12 g) per tangki 16L',
        applicationMethod: 'Semprot Pucuk & Bakal Bunga (Sebelum Anthesis)',
        intervalDays: 21,
        maxApplicationsPerSeason: 2,
        safetyNote: 'DILARANG melebihi dosis anjuran! Kelebihan Boron menyebabkan tepi daun terbakar dan rontok.',
      },
      {
        name: 'CalsiBor Cair / Boron+Ca Cair (Pupuk Cair Anti-Rontok Bunga)',
        substitutes: ['Manohara Cair', 'Nutri-B Liquid', 'Calboron Saprotan'],
        activeIngredient: 'Boron 2–5% + Kalsium Kompleks Cair',
        formulationType: 'liquid',
        dosePerLiter: 1.5,
        unit: 'ml',
        householdMeasurePerLiter: '1,5 ml/L = ±1/3 sdt atau ±1/7 tutup botol per 1 L air',
        householdMeasurePerTank16L: '±2,4 tutup botol (24 ml ≈ 1,5 sdm) per tangki 16L',
        applicationMethod: 'Semprot Pagi Hari Sebelum Bunga Mekar & Fase Pentil',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Jangan mencampur pupuk cair berkalsium (CalsiBor) langsung dengan MKP/SP-36 berkonsentrat tinggi dalam satu tangki.',
      },
    ],
    cautionNote: 'Jarak batas aman antara defisiensi dan toksisitas Boron sangat sempit; wajib ditakar cermat tanpa melebihi dosis.',
  },
  {
    id: 'def_zn',
    nutrient: 'Seng (Zinc)',
    symbol: 'Zn',
    title: 'Defisiensi Seng (Zn)',
    zone: 'daun_muda',
    zoneLabel: 'Daun Muda / Pucuk',
    accentColor: '#0D9488',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_d70c94dd5527d980_33a592e7.jpeg',
    imageCaption: 'Daun muda kopi sempit memanjang ("little leaf"), klorosis belang & ruas roset akibat defisiensi Seng (Zn).',
    summary: 'Daun muda sempit memanjang seperti pita ("little leaf"), ruas sangat pendek (roset), dan muncul klorosis belang hijau-kuning.',
    visualCues: [
      'Ukuran daun muda jauh lebih kecil, sempit, dan runcing dibanding daun normal.',
      'Sering muncul pada kebun kopi dataran tinggi ber-pH > 6,5 atau tanah dengan P terlalu tinggi.',
    ],
    diagnosticChecklist: [
      { id: 'zn_1', label: 'Daun muda sempit kecil-kecil ("little leaf") bergerombol di pucuk', weight: 40 },
      { id: 'zn_2', label: 'Tulang daun muda hijau sementara helai daun menguning belang', weight: 25 },
      { id: 'zn_3', label: 'Ruas cabang ujung memendek tidak normal', weight: 20 },
      { id: 'zn_4', label: 'Tidak ditemukan koloni kutu hijau atau thrips pada pucuk', weight: 15 },
    ],
    soilCorrectionDose: 'ZnSO₄ 15–20 g/pohon ditabur melingkar bersama kompos matang.',
    foliarCorrectionDose: 'Semprot MerokeZnSO4 (2–2,5 g/L) atau Zn-EDTA / Mikro Cair (1,5 ml/L) pada tunas muda di pagi hari.',
    chemicalOptions: [
      {
        name: 'MerokeZnSO4 / Zinc Sulfate Heptahidrat (21–35% Zn)',
        substitutes: ['Librel Zn (Zn-EDTA 14%)', 'Meroke FLEX-G Mikro Majemuk', 'Vitagrow Zn'],
        activeIngredient: 'Seng Sulfat (ZnSO₄) 21%–35% Zn Larut Air',
        formulationType: 'powder',
        dosePerLiter: 2.0,
        unit: 'g',
        householdMeasurePerLiter: '2 g/L = ±1/2 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±3 sdm rata (32 g) per tangki 16L',
        applicationMethod: 'Semprot Pucuk Daun Muda (Pagi Hari + Perekat)',
        intervalDays: 14,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Aplikasi semprot daun jauh lebih cepat diserap dibanding tabur tanah pada kebun dataran tinggi ber-pH > 6,5.',
      },
      {
        name: 'Bayfolan / Fitomic Zn-Chelate Cair (Mikro Cair Cepat Serap)',
        substitutes: ['Mikrosil Zn Cair', 'Zintrac 700 (YaraVita)', 'Metalik Mikro Cair'],
        activeIngredient: 'Zinc Chelate EDTA + Unsur Mikro Pelengkap',
        formulationType: 'liquid',
        dosePerLiter: 1.5,
        unit: 'ml',
        householdMeasurePerLiter: '1,5 ml/L = ±1/3 sdt atau ±1/7 tutup botol per 1 L air',
        householdMeasurePerTank16L: '±2,4 tutup botol (24 ml ≈ 1,5 sdm) per tangki 16L',
        applicationMethod: 'Semprot Tunas Pucuk & Daun Muda',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Gunakan Zintrac atau Zn-Chelate bila air pelarut di kebun cenderung sadah/kapur tinggi.',
      },
    ],
    cautionNote: 'Aplikasi daun lebih efektif dibanding tabur tanah pada tanah tinggi fosfat atau pH > 6,5.',
  },
];

export const COFFEE_OPTS: CoffeeOptItem[] = [
  {
    id: 'pbko',
    name: 'Penggerek Buah Kopi (PBKo)',
    latinName: 'Hypothenemus hampei',
    category: 'hama',
    zone: 'buah',
    zoneLabel: 'Buah / Cherry Kopi',
    severityPotential: 'Tinggi',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_efa39bb1fdfbd7d5_d910046e.jpeg',
    imageCaption: 'Lubang gerek ~1 mm tepat di pusar (diskus) cherry kopi & belahan biji rusak kehitaman akibat PBKo.',
    summary: 'Hama utama kopi di Indonesia. Kumbang betina melubangi ujung (diskus) buah kopi untuk bertelur dan memakan endosperm biji.',
    symptoms: [
      'Lubang kecil berdiameter ~1 mm tepat di ujung pusar (diskus) buah hijau maupun merah.',
      'Buah muda menjadi kuning kemerahan prematur dan gugur; biji di dalam berlubang hitam bertepung.',
      'Tingkat serangan > 5% buah terserang menurunkan mutu fisik dan cita rasa green bean secara drastis.',
    ],
    evidenceChecklist: [
      { id: 'pbko_1', label: 'Ditemukan lubang gerek khas di ujung/diskus cherry kopi (diameter ~1 mm)', weight: 30 },
      { id: 'pbko_2', label: 'Dibelah 10 cherry berlubang dan ditemukan kumbang hitam kecil / larva putih di dalam biji', weight: 30 },
      { id: 'pbko_3', label: 'Sensus acak 20 pohon per blok menunjukkan intensitas serangan ≥ 5% buah', weight: 25 },
      { id: 'pbko_4', label: 'Terdapat buah kering sisa panen (racutan) dan lelesan di tanah yang belum dibersihkan', weight: 15 },
    ],
    conservativePhtActions: [
      'Lelesan & Racutan: kumpulkan seluruh buah gugur di tanah dan buah hitam tertinggal di pohon pasca-panen, lalu rendam air panas ≥ 55°C atau kubur > 20 cm.',
      'Pasang perangkap atraktan Brocap Trap / Hypotan (etanol:metanol 1:1) sebanyak 20–24 botol/ha pada tinggi 1,2–1,5 m sejak buah seukuran pentil kedelai.',
      'Semprot agens hayati Beauveria bassiana (Bassikoka / BVR 2–3 g/L) pada sore hari lembap tepat mengenai dompolan buah.',
    ],
    chemicalUnlockMode: 'Kontak / Protektan',
    chemicalProducts: [
      {
        name: 'Prevathon 50 SC (Klorantraniliprol)',
        substitutes: ['Vayego 200 SC', 'Benevia 100 OD', 'Coragen 200 SC'],
        activeIngredient: 'Klorantraniliprol 50 g/L',
        formulationType: 'liquid',
        dosePerLiter: 1.5,
        unit: 'ml',
        householdMeasurePerLiter: '1,5 ml/L = ±1/3 sdt atau ±1/7 tutup botol per 1 L air',
        householdMeasurePerTank16L: '±2,4 tutup botol (24 ml ≈ 1,5 sdm) per tangki 16L',
        applicationMethod: 'Semprot Terarah ke Dompolan Buah (Pagi / Sore)',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Patuhi PHI ≥ 21 hari sebelum panen & BMR ekspor. Hentikan penyemprotan saat bunga mekar untuk lindungi lebah.',
      },
      {
        name: 'Sevin 85 SP (Karbaril — Terdaftar Kementan untuk Bubuk Buah Kopi)',
        substitutes: ['Petrovin 85 WP', 'Sanvin 88 SP', 'Dursban / Cypermethrin HANYA jika non-ekspor EU'],
        activeIngredient: 'Karbaril 85% (Karbamat)',
        formulationType: 'powder',
        dosePerLiter: 2.0,
        unit: 'g',
        householdMeasurePerLiter: '2 g/L = ±1/2 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±3 sdm rata (32 g) per tangki 16L',
        applicationMethod: 'Semprot Spot Dompolan Buah Muda Terserang',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Cek standar pembeli/eksportir (BMR kopi EU sangat ketat); hindari chlorpyrifos/endosulfan dan hentikan minimal 21–30 hari sebelum petik.',
      },
      {
        name: 'Decis 25 EC (Deltametrin — Opsi Spot Serangan Berat)',
        substitutes: ['Matador 25 EC', 'Alika 247 ZC', 'Regent 50 SC'],
        activeIngredient: 'Deltametrin 25 g/L (Piretroid)',
        formulationType: 'liquid',
        dosePerLiter: 1.0,
        unit: 'ml',
        householdMeasurePerLiter: '1 ml/L = ±1/5 sdt atau ±1/10 tutup botol per 1 L air',
        householdMeasurePerTank16L: '±1,6 tutup botol (16 ml ≈ 3 sdt) per tangki 16L',
        applicationMethod: 'Semprot Spot Hotspot Saja',
        intervalDays: 14,
        maxApplicationsPerSeason: 1,
        safetyNote: 'Gunakan terbatas hanya di titik hotspot agar musuh alami semut hitam (Dolichoderus) dan parasitoid Prorops nasuta tidak punah.',
      },
    ],
    recheckDays: 14,
  },
  {
    id: 'karat_daun',
    name: 'Penyakit Karat Daun Kopi',
    latinName: 'Hemileia vastatrix',
    category: 'penyakit',
    zone: 'daun',
    zoneLabel: 'Permukaan Bawah Daun',
    severityPotential: 'Tinggi',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_3f753b11af3a86d4_a64d9a4e.jpeg',
    imageCaption: 'Bercak kuning bagian atas daun & serbuk spora oranye-karat khas Hemileia vastatrix di balik daun.',
    summary: 'Penyakit jamur paling merugikan terutama pada Arabika di ketinggian < 1.200 mdpl; menyebabkan gugur daun massal dan mati ranting.',
    symptoms: [
      'Bercak kuning pucat pada permukaan atas daun, diikuti serbuk spora berwarna oranye-karat di bagian bawah daun.',
      'Pada serangan lanjut, bercak menyatu menjadi cokelat nekrotik dan daun rontok menyisakan ranting gundul.',
    ],
    evidenceChecklist: [
      { id: 'kd_1', label: 'Terlihat serbuk spora oranye-kuning khas menempel di balik daun (meninggalkan noda di jari saat disentuh)', weight: 35 },
      { id: 'kd_2', label: 'Daun bagian tengah dan bawah mulai menguning dan rontok tidak normal', weight: 25 },
      { id: 'kd_3', label: 'Persentase daun bergejala pada pohon sampel mencapai ≥ 20%', weight: 25 },
      { id: 'kd_4', label: 'Kondisi tajuk terlalu rapat / lembap atau naungan tidak teratur', weight: 15 },
    ],
    conservativePhtActions: [
      'Pangkas cabang sakit berat, wiwilan air, dan atur pohon penaung (30–40%) agar sirkulasi udara dan cahaya matahari masuk merata.',
      'Tingkatkan pemupukan KCl + kompos kulit kopi agar kutikula daun tebal dan tahan infeksi.',
      'Petik/sanitasi daun berbercak berat dan aplikasikan fungisida protektan tembaga sebelum puncak musim hujan.',
    ],
    chemicalUnlockMode: 'Sistemik / Kuratif',
    chemicalProducts: [
      {
        name: 'Nordox 56 WP (Tembaga Oksida — Protektan Standar Puslitkoka)',
        substitutes: ['Cupravit OB 21 / 85 WP', 'Kocide 54 WDG / 101 WP', 'Funguran-OH 50 WP'],
        activeIngredient: 'Tembaga Oksida (Cu₂O) 56%',
        formulationType: 'powder',
        dosePerLiter: 2.0,
        unit: 'g',
        householdMeasurePerLiter: '2 g/L = ±1/2 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±3 sdm rata (32 g) per tangki 16L',
        applicationMethod: 'Semprot Arah BAWAH Daun (Nosel Mengarah Ke Atas)',
        intervalDays: 14,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Arahkan nosel ke permukaan BAWAH daun tempat spora berada. Aman untuk kopi sertifikasi bila sesuai batas residu Cu.',
      },
      {
        name: 'Amistar Top 325 SC (Sistemik Kuratif Ganda)',
        substitutes: ['Score 250 EC', 'Tilt 250 EC', 'Bayleton 250 EC'],
        activeIngredient: 'Azoksistrobin 200 g/L + Difenokonazol 125 g/L',
        formulationType: 'liquid',
        dosePerLiter: 1.0,
        unit: 'ml',
        householdMeasurePerLiter: '1 ml/L = ±1/5 sdt atau ±1/10 tutup botol per 1 L air',
        householdMeasurePerTank16L: '±1,6 tutup botol (16 ml ≈ 3 sdt) per tangki 16L',
        applicationMethod: 'Semprot Merata Atas & Bawah Tajuk + Perekat',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Rotasi dengan Nordox 56 WP (kontak) untuk cegah resistensi jamur; patuhi masa tunggu panen (PHI) minimal 21 hari.',
      },
    ],
    recheckDays: 14,
  },
  {
    id: 'cercospora',
    name: 'Bercak Daun & Buah Mata Ayam',
    latinName: 'Cercospora coffeicola',
    category: 'penyakit',
    zone: 'daun',
    zoneLabel: 'Daun & Buah Muda',
    severityPotential: 'Sedang',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_3764558fda379ba8_181862da.jpeg',
    imageCaption: 'Bercak bundar mata ayam berpusat putih keabuan dengan cincin kuning pada daun serta bercak hitam cekung pada buah kopi.',
    summary: 'Bercak bulat cokelat dengan pusat putih keabuan dan cincin kuning menyerupai mata ayam; sering dipicu kurang naungan dan defisiensi N/K.',
    symptoms: [
      'Bercak bundar cokelat tua dengan titik pusat putih keabuan di tengah dan halo kuning.',
      'Pada buah muda, menyebabkan bercak hitam cekung mengeras sehingga kulit buah lengket saat dikupas.',
    ],
    evidenceChecklist: [
      { id: 'cer_1', label: 'Bercak bundar cokelat berpusat putih keabuan + pinggir halo kuning ("mata ayam") pada daun', weight: 35 },
      { id: 'cer_2', label: 'Ditemukan bercak gelap cekung pada sisi buah kopi yang terpapar matahari langsung', weight: 25 },
      { id: 'cer_3', label: 'Naungan kebun < 20% (terlalu terbuka) atau tanaman mengalami stres hara N/K', weight: 25 },
      { id: 'cer_4', label: 'Tidak terdapat serbuk oranye di balik daun', weight: 15 },
    ],
    conservativePhtActions: [
      'Perbaiki naungan (tanam/atur Lamtoro atau Dadap 30–35%) karena Cercospora dipicu sengatan matahari berlebih.',
      'Koreksi pemupukan N dan K berimbang serta pasang mulsa organik di piringan untuk jaga kelembapan akar.',
    ],
    chemicalUnlockMode: 'Kontak / Protektan',
    chemicalProducts: [
      {
        name: 'Dithane M-45 80 WP (Mankozeb — Kontak)',
        substitutes: ['Antracol 70 WP', 'Penncozeb 80 WP', 'Daconil 75 WP'],
        activeIngredient: 'Mankozeb 80%',
        formulationType: 'powder',
        dosePerLiter: 2.5,
        unit: 'g',
        householdMeasurePerLiter: '2,5 g/L = ±2/3 sdt rata per 1 L air',
        householdMeasurePerTank16L: '±3,5 sdm rata (40 g) per tangki 16L',
        applicationMethod: 'Semprot Tajuk Daun & Buah Muda (Sore Hari)',
        intervalDays: 10,
        maxApplicationsPerSeason: 3,
        safetyNote: 'Gunakan bila bercak > 15% tajuk atau di pembibitan; patuhi PHI 21 hari & standar pembeli.',
      },
      {
        name: 'Score 250 EC (Difenokonazol — Kuratif)',
        substitutes: ['Amistar Top 325 SC', 'Derosal 500 SC', 'Bavistin 50 WP'],
        activeIngredient: 'Difenokonazol 250 g/L',
        formulationType: 'liquid',
        dosePerLiter: 1.0,
        unit: 'ml',
        householdMeasurePerLiter: '1 ml/L = ±1/5 sdt atau ±1/10 tutup botol per 1 L air',
        householdMeasurePerTank16L: '±1,6 tutup botol (16 ml ≈ 3 sdt) per tangki 16L',
        applicationMethod: 'Semprot Merata Seluruh Tajuk + Perekat',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Wajib disandingkan dengan pemupukan N/K + penaungan karena fungisida saja tidak menyembuhkan stres matahari.',
      },
    ],
    recheckDays: 10,
  },
  {
    id: 'jamur_upas',
    name: 'Jamur Upas pada Cabang',
    latinName: 'Upasia salmonicolor',
    category: 'penyakit',
    zone: 'batang_cabang',
    zoneLabel: 'Batang & Cabang Primer',
    severityPotential: 'Tinggi',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_c48f60ff1a8a9969_744f9e8b.jpeg',
    imageCaption: 'Kerak merah jambu (salmon) & anyaman benang jamur putih pada percabangan kopi dengan daun di atasnya mengering.',
    summary: 'Infeksi kulit batang/cabang (sin. Erythricium salmonicolor) membentuk kerak merah jambu dan benang putih keperakan pada kelembapan tinggi; memutus aliran hara ke ujung ranting.',
    symptoms: [
      'Lapisan miselium putih keperakan berubah menjadi kerak merah jambu (salmon) pada percabangan.',
      'Daun pada cabang di atas titik infeksi layu serentak lalu mengering cokelat dan tetap menempel di ranting.',
    ],
    evidenceChecklist: [
      { id: 'ju_1', label: 'Terlihat kerak merah jambu atau benang jamur putih seperti sarang laba-laba pada kulit cabang', weight: 40 },
      { id: 'ju_2', label: 'Cabang yang terinfeksi layu dan daunnya mengering di atas bagian berkulit kerak', weight: 25 },
      { id: 'ju_3', label: 'Lingkungan kebun sangat lembap / tajuk dan penaung terlalu rimbun', weight: 20 },
      { id: 'ju_4', label: 'Tidak ada lubang gerek besar berlubang-serbuk kayu di batang', weight: 15 },
    ],
    conservativePhtActions: [
      'Pangkas cabang terinfeksi berat 30–50 cm di bawah batas kerak merah jambu lalu bakar/kubur di luar blok.',
      'Kurangi kerimbunan pohon penaung & wiwilan agar kelembapan di dalam tajuk cepat turun.',
      'Pada infeksi awal di batang utama, kerok ringan kerak jamur lalu oles pasta Trichoderma atau bubur Bordeaux.',
    ],
    chemicalUnlockMode: 'Kontak / Protektan',
    chemicalProducts: [
      {
        name: 'Nordox 56 WP (Olesan / Pasta Kuas Batang)',
        substitutes: ['Kocide 54 WDG / 101 WP', 'Cupravit OB 21', 'Bubur Bordeaux (CuSO₄ + Kapur)'],
        activeIngredient: 'Tembaga Oksida 56%',
        formulationType: 'powder',
        dosePerLiter: 40,
        unit: 'g',
        householdMeasurePerLiter: 'Pasta kuas: 40 g/L = ±3,5 sdm rata per 1 L air (bila semprot cabang: 3 g/L = ±1 sdt/L)',
        householdMeasurePerTank16L: 'Olesan kuas batang per 1 L air (tidak untuk semprot buah); bila semprot batang 16L pakai 48 g (±4,5 sdm)',
        applicationMethod: 'Kerok Kulit Berkerak → Oles Pasta Kuas pada Cabang/Batang',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Aduk kental untuk dioles dengan kuas tepat pada pangkal percabangan sakit & luka pangkasan (jangan mengenai cherry merah).',
      },
      {
        name: 'Derosal 500 SC (Karbendazim — Sistemik Semprot/Oles Cabang)',
        substitutes: ['Calixin 750 EC (Tridemorf)', 'Anvil 50 SC', 'Bavistin 50 WP'],
        activeIngredient: 'Karbendazim 500 g/L',
        formulationType: 'liquid',
        dosePerLiter: 2.0,
        unit: 'ml',
        householdMeasurePerLiter: '2 ml/L = ±1/5 tutup botol atau ±2/5 sdt per 1 L air',
        householdMeasurePerTank16L: '±3,2 tutup botol (32 ml ≈ 2 sdm) per tangki 16L',
        applicationMethod: 'Semprot Terarah ke Percabangan & Batang Lembap',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Semprot hanya terarah pada rangka batang dan percabangan utama di kebun dengan kelembapan tinggi; patuhi PHI 21 hari.',
      },
    ],
    recheckDays: 14,
  },
  {
    id: 'nematoda',
    name: 'Nematoda Parasit Akar & Busuk Pangkal',
    latinName: 'Pratylenchus coffeae / Rosellinia',
    category: 'penyakit',
    zone: 'akar_pangkal',
    zoneLabel: 'Akar & Pangkal Batang',
    severityPotential: 'Tinggi',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_1cdaba39842bc3c2_26d48f11.jpeg',
    imageCaption: 'Tanaman kopi muda menguning kerdil dengan akar serabut membusuk rusak/hilang akibat nematoda akar.',
    summary: 'Kerusakan akar serabut menyebabkan pohon kerdil, daun menguning pucat seperti defisiensi hara berat namun tidak merespon pemupukan.',
    symptoms: [
      'Tanaman tampak kerdil berkelompok (spot), daun kuning pucat dan layu di siang terik.',
      'Bila akar digali, akar serabut membusuk cokelat kehitaman dan mudah putus atau berpuru.',
    ],
    evidenceChecklist: [
      { id: 'nem_1', label: 'Pohon menguning kerdil berkelompok meski sudah diberi pupuk sesuai dosis', weight: 30 },
      { id: 'nem_2', label: 'Pemeriksaan akar menunjukkan akar serabut busuk hitam/cokelat dan hampir habis', weight: 35 },
      { id: 'nem_3', label: 'Pohon mudah goyang saat diguncang ringan karena akar tunggang/lateral rusak', weight: 20 },
      { id: 'nem_4', label: 'Drainase lahan tergenang atau bekas kebun kopi tua tanpa rotasi', weight: 15 },
    ],
    conservativePhtActions: [
      'Tandai titik pohon di Peta Hotspot OPT Kronis; buat parit isolasi sedalam 40–50 cm mengelilingi pohon sakit berat.',
      'Aplikasikan kompos matang 10–15 kg/pohon + agens hayati Puslitkoka Dermakoka (Trichoderma spp.) + Paecilomyces lilacinus (50–100 g/pohon).',
      'Perbaiki drainase, tanam Tagetes (bunga tahi kotok) di sela lorong, dan wajib pakai batang bawah Robusta BP 308 saat sulam/replanting.',
    ],
    chemicalUnlockMode: 'Kontak / Protektan',
    chemicalProducts: [
      {
        name: 'Dermakoka / Trichoderma + Paecilomyces Kocor (Hayati Utama)',
        substitutes: ['Prima-B Hayati', 'Glio / Trichoderma Harzianum', 'Nema-Plus Hayati'],
        activeIngredient: 'Trichoderma spp. + Paecilomyces lilacinus',
        formulationType: 'powder',
        dosePerLiter: 5.0,
        unit: 'g',
        householdMeasurePerLiter: '5 g/L = ±1,5 sdt rata (≈ 1/2 sdm) per 1 L air',
        householdMeasurePerTank16L: '±7,5 sdm rata (80 g) per tangki/gembor 16L → kocor 3–5 L/pohon',
        applicationMethod: 'Kocor Area Perakaran Piringan Saat Tanah Lembap',
        intervalDays: 21,
        maxApplicationsPerSeason: 4,
        safetyNote: 'Aman bagi cacing & kopi ekspor. JANGAN dicampur bersamaan dengan fungisida kimia agar spora hayati tidak mati.',
      },
      {
        name: 'Velum Prime 400 SC (Fluopiram — Nematisida Cair Terarah)',
        substitutes: ['Furadan 3 GR / Curaterr 3 GR (Karbofuran — HANYA TBM/pembibitan 30–50 g/pohon tabur)', 'Petrofur 3 GR'],
        activeIngredient: 'Fluopiram 400 g/L (atau Karbofuran 3% khusus non-panen)',
        formulationType: 'liquid',
        dosePerLiter: 1.5,
        unit: 'ml',
        householdMeasurePerLiter: '1,5 ml/L = ±1/3 sdt atau ±1/7 tutup botol per 1 L air (kocor 2–3 L/pohon)',
        householdMeasurePerTank16L: '±2,4 tutup botol (24 ml ≈ 1,5 sdm) per 16L larutan kocor',
        applicationMethod: 'Kocor Spot Pangkal Akar Pohon Terisolasi',
        intervalDays: 30,
        maxApplicationsPerSeason: 1,
        safetyNote: 'Khusus spot kritis. Jika memakai granul karbofuran (Furadan/Curaterr), DILARANG pada tanaman yang akan dipanen dalam 6 bulan (BMR ekspor ketat).',
      },
    ],
    recheckDays: 21,
  },
  {
    id: 'kutu_hijau',
    name: 'Kutu Hijau & Kutu Putih Dompolan',
    latinName: 'Coccus viridis / Planococcus citri',
    category: 'hama',
    zone: 'buah',
    zoneLabel: 'Tunas Muda & Dompolan Buah',
    severityPotential: 'Sedang',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_0f0918e2533fbfbc_1ed19c23.jpeg',
    imageCaption: 'Koloni kutu putih bertepung & kutu hijau di dompolan buah disertai semut penjaga serta embun jelaga hitam pada daun.',
    summary: 'Serangga pengisap cairan tanaman di pucuk dan pangkal dompolan buah, memicu embun jelaga hitam dan bersimbiosis dengan semut.',
    symptoms: [
      'Koloni kutu hijau pipih atau kutu putih bertepung menempel padat di tangkai buah dan daun muda.',
      'Daun atas tertutup lapisan jelaga hitam (sooty mold) sehingga fotosintesis terhambat.',
    ],
    evidenceChecklist: [
      { id: 'kh_1', label: 'Terlihat koloni kutu hijau atau kutu putih di tangkai dompolan buah dan pucuk', weight: 35 },
      { id: 'kh_2', label: 'Ada kerumunan semut yang menjaga koloni kutu + lapisan embun jelaga hitam di daun', weight: 30 },
      { id: 'kh_3', label: 'Terjadi pada musim kemarau atau tunas air rimbun', weight: 20 },
      { id: 'kh_4', label: 'Persentase dompolan buah terserang ≥ 10% pada pohon sampel', weight: 15 },
    ],
    conservativePhtActions: [
      'Pangkas tunas air dan putus jalur semut dari tanah ke batang (oles lem/kapur semut di pangkal batang & bersihkan gulma merambat).',
      'Semprot sabun kalium / minyak mimba (Neem Oil) 3–5 ml/L ditambah sedikit surfaktan untuk meluruhkan lapisan lilin kutu putih.',
    ],
    chemicalUnlockMode: 'Sistemik / Kuratif',
    chemicalProducts: [
      {
        name: 'Confidor 200 SL / Actara 25 WG (Neonicotinoid + Perekat)',
        substitutes: ['Mipcyn 50 WP (Isoprokarb — Terdaftar Kementan)', 'Pegasus 500 SC', 'Avidor 25 WP'],
        activeIngredient: 'Imidakloprid 200 g/L / Tiametoksam 25%',
        formulationType: 'liquid',
        dosePerLiter: 1.0,
        unit: 'ml',
        householdMeasurePerLiter: 'Confidor cair: 1 ml/L (±1/5 sdt atau ±1/10 tutup botol). Bila Actara bubuk: 0,5 g/L (±1/8 sdt)',
        householdMeasurePerTank16L: 'Confidor: ±1,6 tutup botol (16 ml ≈ 3 sdt) + perekat 1 tutup/16L; Actara: ±2 sdt rata (8 g)/16L',
        applicationMethod: 'Semprot Spot Dompolan & Pucuk + Wajib Perekat/Perata',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Wajib tambahkan perekat/penembus (Agristik/Besmor) agar menembus lapisan tepung kutu putih. Hentikan minimal 21 hari sebelum panen & jangan semprot saat bunga mekar.',
      },
      {
        name: 'Applaud 100 EC (Buprofezin — Pengatur Pertumbuhan Serangga)',
        substitutes: ['Curacron 500 EC (Profenofos — Spot Kemarau)', 'Minyak Mimba / Pestona Organik (4 ml/L)', 'Kanons 400 EC'],
        activeIngredient: 'Buprofezin 100 g/L (Relatif Ramah Musuh Alami)',
        formulationType: 'liquid',
        dosePerLiter: 2.0,
        unit: 'ml',
        householdMeasurePerLiter: '2 ml/L = ±1/5 tutup botol atau ±2/5 sdt per 1 L air',
        householdMeasurePerTank16L: '±3,2 tutup botol (32 ml ≈ 2 sdm) per tangki 16L',
        applicationMethod: 'Semprot Tangkai Dompolan Buah & Balik Daun Muda',
        intervalDays: 14,
        maxApplicationsPerSeason: 2,
        safetyNote: 'Lebih aman bagi predator kumbang koksi (Cryptolaemus); wajib kombinasikan dengan pengendalian semut penjaga.',
      },
    ],
    recheckDays: 14,
  },
];

export interface EvidenceGateResult {
  score: number;
  unlockedChemicalPht: boolean;
  gateTier: string;
  tierSummary: string;
}

export function calculateEvidenceGate(
  checklist: Array<{ id: string; weight: number }>,
  checkedIds: string[]
): EvidenceGateResult {
  const checkedSet = new Set(checkedIds);
  const rawScore = checklist.reduce(
    (sum, item) => (checkedSet.has(item.id) ? sum + item.weight : sum),
    0
  );
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  if (score >= 75) {
    return {
      score,
      unlockedChemicalPht: true,
      gateTier: 'Tervalidasi (≥75%) · PHT Terarah Terbuka',
      tierSummary:
        'Bukti lapangan mencukupi untuk intervensi terpadu (PHT) termasuk opsi aplikasi terarah sesuai ambang kendali.',
    };
  }
  if (score >= 45) {
    return {
      score,
      unlockedChemicalPht: false,
      gateTier: 'Dugaan Kuat (45–74%) · Mode Konservatif',
      tierSummary:
        'Terapkan pengendalian mekanis, sanitasi, dan agens hayati terlebih dahulu. Lengkapi bukti sensus hingga ≥ 75% sebelum obat kimia.',
    };
  }
  return {
    score,
    unlockedChemicalPht: false,
    gateTier: 'Bukti Awal (<45%) · Gembok Kimiawi Aktif',
    tierSummary:
      'Gejala belum spesifik. Periksa ulang zona tanaman (daun tua vs pucuk vs akar) dan verifikasi minimal 20 pohon sampel.',
  };
}

export interface SprayTankCalculation {
  tankVolumeLiters: number;
  productDosePerLiter: number;
  unit: 'g' | 'ml';
  dosePerTank: number;
  estimatedTanksPerHa: number;
  totalProductPerHa: number;
}

export function calculateSprayTankMix(
  tankVolumeLiters: 14 | 16 | 20,
  dosePerLiter: number,
  unit: 'g' | 'ml',
  sprayVolumeLitersPerHa = 400
): SprayTankCalculation {
  const dosePerTank = Number((tankVolumeLiters * dosePerLiter).toFixed(1));
  const estimatedTanksPerHa = Number((sprayVolumeLitersPerHa / tankVolumeLiters).toFixed(1));
  const totalProductPerHa = Number((sprayVolumeLitersPerHa * dosePerLiter).toFixed(0));

  return {
    tankVolumeLiters,
    productDosePerLiter: dosePerLiter,
    unit,
    dosePerTank,
    estimatedTanksPerHa,
    totalProductPerHa,
  };
}

export interface CoffeePhenologyStage {
  id: string;
  phaseLabel: string;
  monthWindow: string;
  activeMonths: number[];
  physiologicalFocus: string;
  recommendedAction: string;
}

export const COFFEE_PHENOLOGY_STAGES: CoffeePhenologyStage[] = [
  {
    id: 'stress_initiation',
    phaseLabel: '1. Stres Air & Inisiasi Kuncup Bunga',
    monthWindow: 'Juli – September',
    activeMonths: [7, 8, 9],
    physiologicalFocus: 'Penghentian pertumbuhan vegetatif dan induksi primordia bunga pada ketiak daun.',
    recommendedAction: 'Lakukan pangkas bentuk/wiwilan pasca-panen dan atur naungan agar cahaya cukup.',
  },
  {
    id: 'anthesis',
    phaseLabel: '2. Pembungaan Serempak (Anthesis)',
    monthWindow: 'Oktober – November',
    activeMonths: [10, 11],
    physiologicalFocus: 'Hujan pertama memicu mekarnya bunga putih kopi dan penyerbukan (krusial untuk jumlah dompolan).',
    recommendedAction: 'Hindari penyemprotan insektisida saat bunga mekar; beri Tahap 1 pupuk awal musim hujan.',
  },
  {
    id: 'pinhead_expansion',
    phaseLabel: '3. Pentil & Pembesaran Buah (Pinhead – Rapid Expansion)',
    monthWindow: 'Desember – Maret',
    activeMonths: [12, 1, 2, 3],
    physiologicalFocus: 'Penentuan ukuran fisik biji kopi; kebutuhan air, N, K, dan Boron memuncak.',
    recommendedAction: 'Aplikasikan pupuk Tahap 2 (Urea + SP-36 + KCl + Borate) serta pasang perangkap PBKo.',
  },
  {
    id: 'maturation_harvest',
    phaseLabel: '4. Pemasakan Cherry & Panen Selektif Petik Merah',
    monthWindow: 'April – Juni',
    activeMonths: [4, 5, 6],
    physiologicalFocus: 'Akumulasi gula & prekursor aroma dalam biji saat cherry berubah hijau → kuning → merah penuh.',
    recommendedAction: 'Terapkan petik merah ≥ 95%, ukur kadar air Green Bean 12,5% KA SNI, lalu lakukan lelesan/racutan.',
  },
];
