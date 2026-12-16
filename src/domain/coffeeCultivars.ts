import type { CoffeeSpecies } from '../types/coffee';

export interface CoffeeCultivar {
  id: string;
  name: string;
  species: CoffeeSpecies;
  origin: string;
  minMdpl: number;
  maxMdpl: number;
  potentialGreenBeanTonHa: number;
  recommendedSpacing: string;
  treesPerHa: number;
  cuppingScoreRange: string;
  rustResistance: 'Tinggi' | 'Sedang' | 'Rentan';
  strengths: string[];
  fieldCautions: string[];
  landRecommendation: string;
}

export const COFFEE_CULTIVARS: CoffeeCultivar[] = [
  {
    id: 'arabika_s795',
    name: 'Arabika Lini S-795 (Jember)',
    species: 'arabika',
    origin: 'Puslitkoka Indonesia',
    minMdpl: 1000,
    maxMdpl: 1650,
    potentialGreenBeanTonHa: 1.55,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '83,5 – 86,5',
    rustResistance: 'Sedang',
    strengths: [
      'Adaptasi luas di dataran tinggi Nusantara dengan profil rasa karamel, kacang, dan keasaman seimbang.',
      'Percabangan lentur dan cukup produktif dengan perawatan pangkas produksi rutin.',
    ],
    fieldCautions: [
      'Agak peka terhadap karat daun pada ketinggian < 1.000 mdpl tanpa naungan cukup.',
      'Wajib pangkas wiwilan agar kelembapan tajuk tidak memicu jamur upas.',
    ],
    landRecommendation: 'Optimal pada Andisol/Latosol subur 1.000–1.600 mdpl dengan naungan Lamtoro 30–35%.',
  },
  {
    id: 'arabika_sigarar_utang',
    name: 'Arabika Sigarar Utang',
    species: 'arabika',
    origin: 'Sumatera Utara / Puslitkoka',
    minMdpl: 1100,
    maxMdpl: 1700,
    potentialGreenBeanTonHa: 1.75,
    recommendedSpacing: '2,0 × 2,5 m (2.000 phn/ha)',
    treesPerHa: 2000,
    cuppingScoreRange: '84,0 – 87,0',
    rustResistance: 'Sedang',
    strengths: [
      'Berbuah cepat dan kontinyu sepanjang tahun sehingga arus kas petani lebih stabil.',
      'Tipe katai/kompak, memudahkan pemetikan selektif cherry merah tanpa tangga.',
    ],
    fieldCautions: [
      'Kebutuhan unsur K dan N lebih tinggi karena fase pembungaan dan pemasakan buah sering bersamaan.',
      'Rentan mati pucuk (dieback) bila berbuah lebat tanpa pupuk susulan berimbang.',
    ],
    landRecommendation: 'Cocok untuk lahan miring berteras 1.100–1.700 mdpl dengan ketersediaan KCl & kompos cukup.',
  },
  {
    id: 'arabika_gayo1',
    name: 'Arabika Gayo 1 (Timtim Aceh)',
    species: 'arabika',
    origin: 'Balitbangtan / Gayo',
    minMdpl: 1200,
    maxMdpl: 1750,
    potentialGreenBeanTonHa: 1.65,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '85,0 – 88,0',
    rustResistance: 'Tinggi',
    strengths: [
      'Ketahanan baik terhadap penyakit karat daun (Hemileia vastatrix) pada ketinggian tinggi.',
      'Body tebal dan kompleksitas aroma herbal-rempah bernilai jual specialty ekspor.',
    ],
    fieldCautions: [
      'Sensitif terhadap kekeringan ekstrem > 2 bulan; butuh rorak mulsa serasah.',
      'Mutu sangat bergantung pada petik merah ≥ 95% dan kontrol PBKo.',
    ],
    landRecommendation: 'Ideal di pegunungan vulkanik ≥ 1.200 mdpl dengan pH tanah 5,5–6,3.',
  },
  {
    id: 'arabika_andungsari1',
    name: 'Arabika Andungsari 1 (AS-1)',
    species: 'arabika',
    origin: 'Puslitkoka Jember',
    minMdpl: 950,
    maxMdpl: 1550,
    potentialGreenBeanTonHa: 1.80,
    recommendedSpacing: '2,0 × 2,0 m (2.500 phn/ha)',
    treesPerHa: 2500,
    cuppingScoreRange: '83,0 – 85,5',
    rustResistance: 'Tinggi',
    strengths: [
      'Habitus katai padat memungkinkan populasi 2.500 pohon/ha dan hasil awal tinggi.',
      'Toleransi karat daun tergolong baik untuk dataran menengah-tinggi.',
    ],
    fieldCautions: [
      'Kerapatan tajuk tinggi menuntut disiplin pangkas pemeliharaan setiap selesai panen.',
      'Waspada serangan kutu hijau pada tunas muda saat awal kemarau.',
    ],
    landRecommendation: 'Direkomendasikan untuk kebun intensif 950–1.550 mdpl dengan topografi datar–bergelombang.',
  },
  {
    id: 'robusta_bp308',
    name: 'Robusta BP 308 (Tahan Nematoda)',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 250,
    maxMdpl: 900,
    potentialGreenBeanTonHa: 2.20,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: 'Fine Robusta 80–82,5',
    rustResistance: 'Tinggi',
    strengths: [
      'Perakaran sangat kuat dan tahan terhadap serangan nematoda parasit akar (Pratylenchus coffeae).',
      'Sering digunakan juga sebagai batang bawah unggul dalam peremajaan sambung pucuk.',
    ],
    fieldCautions: [
      'Memerlukan klon penyerbuk pendamping (poliklonal dengan BP 42 / BP 358) karena sifat menyerbuk silang.',
      'Pangkas bentuk wiwilan air wajib agar cabang primer tidak terlalu tinggi.',
    ],
    landRecommendation: 'Sangat baik untuk lahan replanting endemik nematoda pada ketinggian 250–900 mdpl.',
  },
  {
    id: 'robusta_bp358',
    name: 'Robusta BP 358',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 300,
    maxMdpl: 950,
    potentialGreenBeanTonHa: 2.35,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: 'Fine Robusta 80,5–83',
    rustResistance: 'Tinggi',
    strengths: [
      'Potensi hasil green bean tinggi (2,0–2,4 ton/ha) dengan ukuran biji relatif seragam dan rendemen 22–24%.',
      'Tahan karat daun dan adaptif pada iklim kering-sedang di sentra Robusta.',
    ],
    fieldCautions: [
      'Wajib ditanam poliklonal (min. 3 klon seperti BP 42 + BP 308 + BP 358) untuk persarian optimal.',
      'Rawan PBKo bila buah sisa (racutan) pasca-panen tidak dibersihkan.',
    ],
    landRecommendation: 'Optimal pada Latosol/Podsolik 300–900 mdpl dengan naungan 25–35%.',
  },
  {
    id: 'robusta_tugusari',
    name: 'Robusta Tugusari / Lampung',
    species: 'robusta',
    origin: 'Seleksi Petani Nusantara',
    minMdpl: 350,
    maxMdpl: 950,
    potentialGreenBeanTonHa: 1.95,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '78,5 – 81,5',
    rustResistance: 'Sedang',
    strengths: [
      'Toleran terhadap periode kering 2–3 bulan dan mudah dikelola dalam sistem agroforestri.',
      'Respon baik terhadap aplikasi pupuk KCl dan bahan organik kompos kulit kopi.',
    ],
    fieldCautions: [
      'Pada kebun tua (>15 tahun), produktivitas turun drastis bila tidak dilakukan peremajaan sambung samping/pucuk.',
      'Perhatikan pengendalian kutu putih pada pangkal dompolan buah.',
    ],
    landRecommendation: 'Sesuai untuk kebun rakyat 350–950 mdpl dengan kombinasi penaung Dadap/Sengon/Glirisidia.',
  },
  {
    id: 'liberika_meranti',
    name: 'Liberika Lim 1 / Meranti (Lahan Gambut/Rendah)',
    species: 'liberika',
    origin: 'Kepulauan Meranti / Balitbangtan',
    minMdpl: 0,
    maxMdpl: 500,
    potentialGreenBeanTonHa: 1.40,
    recommendedSpacing: '3,0 × 3,0 m (1.111 phn/ha)',
    treesPerHa: 1111,
    cuppingScoreRange: 'Eksotis 81–84 (Nangka/Floral)',
    rustResistance: 'Tinggi',
    strengths: [
      'Adaptif luar biasa pada dataran rendah pasang-surut, lahan gambut masam, dan tanah mineral basah.',
      'Batang kokoh, umur ekonomis panjang, dan aroma nangka-floral khas yang diminati pasar khusus.',
    ],
    fieldCautions: [
      'Rendemen green bean dari gelondong segar lebih rendah (~13–15%) karena kulit buah tebal.',
      'Memerlukan pemangkasan topping pada tinggi 2,2–2,5 m agar panen tetap mudah.',
    ],
    landRecommendation: 'Khusus dataran rendah 0–500 mdpl, gambut/alluvial dengan tata air drainase terkendali.',
  },
];

export function getCultivarById(id: string): CoffeeCultivar {
  return COFFEE_CULTIVARS.find((c) => c.id === id) || COFFEE_CULTIVARS[0];
}

export function getCultivarsBySpecies(species: CoffeeSpecies): CoffeeCultivar[] {
  return COFFEE_CULTIVARS.filter((c) => c.species === species);
}

export function assessElevationSuitability(
  cultivar: CoffeeCultivar,
  elevationMdpl: number
): { status: 'optimal' | 'marginal' | 'unsuitable'; message: string } {
  if (elevationMdpl >= cultivar.minMdpl && elevationMdpl <= cultivar.maxMdpl) {
    return {
      status: 'optimal',
      message: `Ketinggian ${elevationMdpl} mdpl berada dalam zona optimal ${cultivar.name} (${cultivar.minMdpl}–${cultivar.maxMdpl} mdpl).`,
    };
  }
  const diffLow = cultivar.minMdpl - elevationMdpl;
  const diffHigh = elevationMdpl - cultivar.maxMdpl;
  if ((diffLow > 0 && diffLow <= 150) || (diffHigh > 0 && diffHigh <= 150)) {
    return {
      status: 'marginal',
      message: `Ketinggian ${elevationMdpl} mdpl agak di luar rentang ideal (${cultivar.minMdpl}–${cultivar.maxMdpl} mdpl); perkuat manajemen naungan dan antisipasi karat daun/PBKo.`,
    };
  }
  return {
    status: 'unsuitable',
    message: `Peringatan elevasi: ${elevationMdpl} mdpl tidak sesuai rentang agronomis ${cultivar.name} (${cultivar.minMdpl}–${cultivar.maxMdpl} mdpl). Pertimbangkan kultivar lain.`,
  };
}
