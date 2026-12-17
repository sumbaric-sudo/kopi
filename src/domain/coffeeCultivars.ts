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
    id: 'arabika_gayo2',
    name: 'Arabika Gayo 2 (Borbor / P-88)',
    species: 'arabika',
    origin: 'Balitbangtan / Gayo Aceh',
    minMdpl: 1100,
    maxMdpl: 1750,
    potentialGreenBeanTonHa: 1.75,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '84,5 – 87,5',
    rustResistance: 'Tinggi',
    strengths: [
      'Buah dompolan lebat, ukuran biji besar seragam, dan ketahanan karat daun kuat.',
      'Produktif sejak tahun ke-3 dengan cita rasa floral-fruity manis khas dataran tinggi Gayo.',
    ],
    fieldCautions: [
      'Butuh pemangkasan cabang primer tua pasca-panen agar pembuahan tidak stagnan.',
      'Pastikan drainase kebun baik saat curah hujan tinggi.',
    ],
    landRecommendation: 'Optimal di pegunungan vulkanik 1.100–1.750 mdpl dengan naungan Lamtoro 30%.',
  },
  {
    id: 'arabika_gayo3',
    name: 'Arabika Gayo 3 (Ateng Super Seleksi)',
    species: 'arabika',
    origin: 'Kementan / Dataran Tinggi Gayo',
    minMdpl: 1000,
    maxMdpl: 1650,
    potentialGreenBeanTonHa: 1.85,
    recommendedSpacing: '2,0 × 2,5 m (2.000 phn/ha)',
    treesPerHa: 2000,
    cuppingScoreRange: '84,0 – 86,5',
    rustResistance: 'Sedang',
    strengths: [
      'Berbuah cepat dan lebat (genjah), cocok untuk peremajaan kebun rakyat produktif.',
      'Tajuk pendek-lebar sehingga efisien untuk pemupukan dan petik merah selektif.',
    ],
    fieldCautions: [
      'Rentan kelelahan buah (overbearing) jika dosis KCl dan kompos organik kurang.',
      'Waspada bercak daun Cercospora bila naungan terlalu terbuka.',
    ],
    landRecommendation: 'Sesuai untuk kebun intensif 1.000–1.650 mdpl dengan ketersediaan K & bahan organik tinggi.',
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
    id: 'arabika_komasti',
    name: 'Arabika Komasti (Andungsari 2K)',
    species: 'arabika',
    origin: 'Puslitkoka Jember',
    minMdpl: 900,
    maxMdpl: 1600,
    potentialGreenBeanTonHa: 1.95,
    recommendedSpacing: '2,0 × 2,0 m (2.500 phn/ha)',
    treesPerHa: 2500,
    cuppingScoreRange: '84,0 – 86,5',
    rustResistance: 'Tinggi',
    strengths: [
      'Klon unggulan Puslitkoka komposit tahan karat daun dengan potensi panen hingga >1,9 ton GB/ha.',
      'Ukuran biji besar (screen 16+) dan rendemen stabil di ketinggian menengah-tinggi.',
    ],
    fieldCautions: [
      'Memerlukan pemangkasan wiwilan teratur untuk menjaga sirkulasi udara antar tajuk rapat.',
      'Berikan Boron & KCl berimbang agar pengisian biji optimal.',
    ],
    landRecommendation: 'Ideal untuk peremajaan kebun Arabika dataran 900–1.600 mdpl.',
  },
  {
    id: 'arabika_kartika1',
    name: 'Arabika Kartika 1 (Caturra / Katai)',
    species: 'arabika',
    origin: 'Puslitkoka Jember',
    minMdpl: 1000,
    maxMdpl: 1600,
    potentialGreenBeanTonHa: 1.70,
    recommendedSpacing: '2,0 × 2,0 m (2.500 phn/ha)',
    treesPerHa: 2500,
    cuppingScoreRange: '84,5 – 87,0',
    rustResistance: 'Rentan',
    strengths: [
      'Cita rasa specialty bersih dengan keasaman sitrus cerah dan kemanisan tinggi.',
      'Pohon katai seragam memudahkan perawatan kanopi dan panen selektif.',
    ],
    fieldCautions: [
      'Peka terhadap karat daun bila ditanam < 1.100 mdpl tanpa naungan memadai.',
      'Wajib pantau gejala karat daun dan pangkas pemeliharaan ketat.',
    ],
    landRecommendation: 'Khusus dataran tinggi sejuk ≥ 1.100 mdpl dengan pengendalian naungan 35–40%.',
  },
  {
    id: 'arabika_kartika2',
    name: 'Arabika Kartika 2',
    species: 'arabika',
    origin: 'Puslitkoka Jember',
    minMdpl: 1050,
    maxMdpl: 1650,
    potentialGreenBeanTonHa: 1.72,
    recommendedSpacing: '2,0 × 2,0 m (2.500 phn/ha)',
    treesPerHa: 2500,
    cuppingScoreRange: '84,5 – 87,0',
    rustResistance: 'Rentan',
    strengths: [
      'Adaptif untuk sistem tanam rapat di lereng vulkanik dengan aroma cokelat-floral bersih.',
      'Cepat mulai berbuah pada umur 2,5–3 tahun.',
    ],
    fieldCautions: [
      'Rentan karat daun pada musim hujan panjang; butuh pengawasan daun tua rutin.',
      'Tambahkan kompos + Dolomit untuk mempertahankan pH 5,5–6,2.',
    ],
    landRecommendation: 'Optimal pada Andisol 1.050–1.650 mdpl dengan pemeliharaan naungan terukur.',
  },
  {
    id: 'arabika_usda762',
    name: 'Arabika USDA 762 (Kopi Unggul Kerinci/Ijen)',
    species: 'arabika',
    origin: 'Puslitkoka Jember',
    minMdpl: 1100,
    maxMdpl: 1700,
    potentialGreenBeanTonHa: 1.60,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '84,5 – 87,5',
    rustResistance: 'Tinggi',
    strengths: [
      'Ketahanan tinggi terhadap karat daun dan kondisi agak kering di lereng pegunungan.',
      'Banyak dibudidayakan di sentra Kerinci, Flores, dan Ijen sebagai kopi specialty.',
    ],
    fieldCautions: [
      'Tajuk melebar; perlu jarak tanam cukup lebar agar cabang tidak saling tumpang tindih.',
      'Wajib pembersihan buah racutan setelah panen untuk menekan PBKo.',
    ],
    landRecommendation: 'Optimal pada 1.100–1.700 mdpl dengan angin tidak terlalu kencang.',
  },
  {
    id: 'arabika_abesinia3',
    name: 'Arabika Abesinia 3 (AB-3)',
    species: 'arabika',
    origin: 'Puslitkoka Jember',
    minMdpl: 1200,
    maxMdpl: 1850,
    potentialGreenBeanTonHa: 1.50,
    recommendedSpacing: '2,5 × 3,0 m (1.333 phn/ha)',
    treesPerHa: 1333,
    cuppingScoreRange: '85,5 – 88,5',
    rustResistance: 'Sedang',
    strengths: [
      'Kualitas seduh premium khas dataran sangat tinggi (aroma floral-tea dan biji lonjong besar).',
      'Umur produktif sangat panjang jika pemangkasan cabang primer terjaga.',
    ],
    fieldCautions: [
      'Produktivitas awal lebih lambat dibanding tipe katai dan agak peka karat daun di bawah 1.200 mdpl.',
      'Hindari menanam di dataran rendah/menengah.',
    ],
    landRecommendation: 'Khusus dataran sangat tinggi 1.200–1.850 mdpl (Dieng, Ijen, Wamena, Gayo Atas).',
  },
  {
    id: 'arabika_lokal_campuran',
    name: 'Arabika Lokal / Campuran (Tidak Diketahui Varietasnya)',
    species: 'arabika',
    origin: 'Kebun Rakyat Nusantara',
    minMdpl: 900,
    maxMdpl: 1750,
    potentialGreenBeanTonHa: 1.35,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '82,0 – 85,5',
    rustResistance: 'Sedang',
    strengths: [
      'Cocok untuk blok campuran berbagai turunan Arabika lokal yang sudah beradaptasi di kebun petani.',
      'Dapat dikalibrasi dosis pupuknya sesuai umur tanaman dan naungan aktual.',
    ],
    fieldCautions: [
      'Keseragaman pematangan buah bervariasi; terapkan petik pilih merah secara disiplin.',
      'Tandai pohon terkuat sebagai kandidat sumber entres sambung pucuk.',
    ],
    landRecommendation: 'Dataran tinggi 900–1.750 mdpl; evaluasi pohon tua/kurang produktif secara bertahap.',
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
    id: 'robusta_bp42',
    name: 'Robusta BP 42',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 250,
    maxMdpl: 900,
    potentialGreenBeanTonHa: 2.15,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: 'Fine Robusta 80–82,5',
    rustResistance: 'Sedang',
    strengths: [
      'Klon penyerbuk utama berbuah lebat dengan ukuran biji besar dan bobot tinggi.',
      'Sangat cocok dipasangkan dalam kebun poliklonal BP 358 / BP 308.',
    ],
    fieldCautions: [
      'Agak peka terhadap kekeringan berat; pertahankan naungan dan mulsa organik.',
      'Lakukan penyambungan poliklonal min. 3 klon untuk menghindari buah hampa.',
    ],
    landRecommendation: 'Optimal pada 250–900 mdpl bercurah hujan cukup dan naungan 30%.',
  },
  {
    id: 'robusta_bp409',
    name: 'Robusta BP 409 (Klon Unggul Produktivitas Tinggi)',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 300,
    maxMdpl: 950,
    potentialGreenBeanTonHa: 2.45,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: 'Fine Robusta 80,5–83',
    rustResistance: 'Tinggi',
    strengths: [
      'Dompolan sangat rapat dengan potensi produksi tertinggi di kelas klon Puslitkoka.',
      'Toleran terhadap iklim agak kering dan cocok untuk dataran rendah-menengah.',
    ],
    fieldCautions: [
      'Wajib dikombinasikan dengan klon pasangan penyerbuk (mis. BP 534 / BP 939).',
      'Keseimbangan KCl & Boron krusial saat pengisian buah agar biji tidak mengecil.',
    ],
    landRecommendation: 'Direkomendasikan untuk intensifikasi kebun Robusta 300–950 mdpl.',
  },
  {
    id: 'robusta_bp436',
    name: 'Robusta BP 436',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 300,
    maxMdpl: 900,
    potentialGreenBeanTonHa: 2.25,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '80,0 – 82,5',
    rustResistance: 'Tinggi',
    strengths: [
      'Cabang plagiotrop kuat menopang buah lebat dan tahan patah angin.',
      'Rendemen biji kering tinggi dan cocok untuk peremajaan sambung samping.',
    ],
    fieldCautions: [
      'Perlu kombinasi minimal 3 klon dalam satu blok kebun.',
      'Rutin kendalikan tunas air (wiwilan) agar nutrisi fokus ke cabang buah.',
    ],
    landRecommendation: 'Sesuai pada lahan Latosol 300–900 mdpl di Lampung, Sumsel, dan Jawa.',
  },
  {
    id: 'robusta_bp534',
    name: 'Robusta BP 534',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 250,
    maxMdpl: 900,
    potentialGreenBeanTonHa: 2.30,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '80,0 – 82,5',
    rustResistance: 'Tinggi',
    strengths: [
      'Tahan karat daun serta relatif tahan terhadap periode kering musiman.',
      'Sangat populer untuk sambung pucuk/samping bersama BP 409 dan BP 939.',
    ],
    fieldCautions: [
      'Jaga sanitasi buah gugur pasca-panen untuk mencegah ledakan PBKo.',
      'Kombinasikan dengan klon pasangan untuk memaksimalkan fruit-set.',
    ],
    landRecommendation: 'Cocok pada ketinggian 250–900 mdpl dengan naungan 25–35%.',
  },
  {
    id: 'robusta_bp939',
    name: 'Robusta BP 939 (Tahan Kering)',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 250,
    maxMdpl: 950,
    potentialGreenBeanTonHa: 2.40,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: 'Fine Robusta 80,5–83',
    rustResistance: 'Tinggi',
    strengths: [
      'Adaptif pada daerah beriklim kering (tipe D/E) dan responsif terhadap pemupukan K.',
      'Biji relatif besar dengan aroma cokelat-kacang kuat.',
    ],
    fieldCautions: [
      'Wajib tanam poliklonal agar penyerbukan silang berjalan optimal.',
      'Berikan mulsa kulit kopi menjaga kelembapan saat kemarau.',
    ],
    landRecommendation: 'Ideal untuk dataran rendah–menengah 250–950 mdpl yang memiliki musim kemarau tegas.',
  },
  {
    id: 'robusta_sa203',
    name: 'Robusta SA 203 (Sumber Asin)',
    species: 'robusta',
    origin: 'Puslitkoka Jember',
    minMdpl: 300,
    maxMdpl: 900,
    potentialGreenBeanTonHa: 2.15,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '80,0 – 82,0',
    rustResistance: 'Tinggi',
    strengths: [
      'Toleran terhadap cekaman kering dan cabang samping tumbuh kompak.',
      'Mudah disambungkan pada batang bawah Robusta tua saat rehabilitasi kebun.',
    ],
    fieldCautions: [
      'Kombinasikan dengan BP 358 / BP 42 dalam komposisi poliklonal.',
      'Waspadai serangan kutu putih pada pangkal dompolan buah saat kemarau.',
    ],
    landRecommendation: 'Optimal di ketinggian 300–900 mdpl dengan pemangkasan bentuk teratur.',
  },
  {
    id: 'robusta_kobura1',
    name: 'Robusta Kobura 1 / Lampung (Tugu Sari Seleksi)',
    species: 'robusta',
    origin: 'Balitbangtan / Lampung Barat',
    minMdpl: 400,
    maxMdpl: 1000,
    potentialGreenBeanTonHa: 2.25,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: 'Fine Robusta 80–82,5',
    rustResistance: 'Sedang',
    strengths: [
      'Klon unggulan spesifik Sumatera bagian selatan dengan adaptasi tinggi di perbukitan Bukit Barisan.',
      'Buah masak cukup serempak sehingga efisien saat petik merah.',
    ],
    fieldCautions: [
      'Pada lereng miring, pupuk wajib dibenamkan (tugal) agar tidak hanyut saat hujan lebat.',
      'Pangkas penaung menjelang musim hujan supaya tidak terlalu lembap.',
    ],
    landRecommendation: 'Sangat baik di 400–1.000 mdpl wilayah Sumatera dan Jawa.',
  },
  {
    id: 'robusta_tugusari',
    name: 'Robusta Tugusari / Lokal Seleksi Petani',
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
    id: 'robusta_lokal_campuran',
    name: 'Robusta Lokal / Campuran (Tidak Diketahui Klonnya)',
    species: 'robusta',
    origin: 'Kebun Rakyat Nusantara',
    minMdpl: 150,
    maxMdpl: 1000,
    potentialGreenBeanTonHa: 1.65,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: '78,0 – 81,0',
    rustResistance: 'Sedang',
    strengths: [
      'Mewakili kebun Robusta rakyat poliklonal campuran dengan keragaman daya adaptasi lokal.',
      'Mudah diremajakan bertahap dengan entres BP 358 / BP 409 / BP 939.',
    ],
    fieldCautions: [
      'Produktivitas antar-pohon bervariasi; tandai pohon tidak produktif untuk sambung ulang.',
      'Terapkan petik merah selektif untuk meningkatkan harga jual Fine Robusta.',
    ],
    landRecommendation: 'Dataran rendah–menengah 150–1.000 mdpl dengan pemeliharaan tajuk & sanitasi kebun.',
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
  {
    id: 'liberika_libtukom',
    name: 'Liberika Libtukom (Tungkal Komposit Jambi)',
    species: 'liberika',
    origin: 'Balitbangtan / Tanjung Jabung Barat',
    minMdpl: 0,
    maxMdpl: 450,
    potentialGreenBeanTonHa: 1.50,
    recommendedSpacing: '3,0 × 3,0 m (1.111 phn/ha)',
    treesPerHa: 1111,
    cuppingScoreRange: 'Eksotis 81,5–84,5 (Nangka/Cokelat)',
    rustResistance: 'Tinggi',
    strengths: [
      'Varietas resmi Kementan khusus lahan gambut tropis dengan daya tahan karat daun sangat baik.',
      'Berbuah sepanjang tahun dan memiliki profil rasa manis buah tropis yang diminati roastery khusus.',
    ],
    fieldCautions: [
      'Butuh saluran parit drainase agar akar tidak tergenang terus-menerus saat pasang.',
      'Pemangkasan pucuk rutin penting untuk menjaga ketinggian panen.',
    ],
    landRecommendation: 'Optimal pada lahan gambut & alluvial pesisir 0–450 mdpl dengan Dolomit + Boron cukup.',
  },
  {
    id: 'liberika_lokal_excelsa',
    name: 'Liberika / Excelsa Lokal Kebun Rakyat',
    species: 'liberika',
    origin: 'Kebun Rakyat Nusantara',
    minMdpl: 0,
    maxMdpl: 650,
    potentialGreenBeanTonHa: 1.25,
    recommendedSpacing: '3,0 × 3,0 m (1.111 phn/ha)',
    treesPerHa: 1111,
    cuppingScoreRange: 'Eksotis 80–83',
    rustResistance: 'Tinggi',
    strengths: [
      'Toleran kondisi tanah masam dan suhu hangat dataran rendah-menengah.',
      'Cocok untuk kopi pasca-panen natural atau honey beraroma eksotis.',
    ],
    fieldCautions: [
      'Perlu penjemuran lebih teliti agar kadar air green bean benar-benar mencapai 12,5% SNI.',
      'Jaga jarak antar cabang saat wiwilan rutin.',
    ],
    landRecommendation: 'Dataran rendah 0–650 mdpl dengan bahan organik tanah cukup.',
  },
  {
    id: 'tidak_diketahui_kebun_rakyat',
    name: 'Varietas Tidak Diketahui / Campuran Kebun Rakyat',
    species: 'tidak_diketahui',
    origin: 'Kebun Rakyat Nusantara',
    minMdpl: 0,
    maxMdpl: 2200,
    potentialGreenBeanTonHa: 1.50,
    recommendedSpacing: '2,5 × 2,5 m (1.600 phn/ha)',
    treesPerHa: 1600,
    cuppingScoreRange: 'Estimasi 79–84 (Sesuai Petik Merah)',
    rustResistance: 'Sedang',
    strengths: [
      'Memungkinkan petani tetap mencatat dosis pupuk, sensus hara/OPT, dan konversi panen meskipun bibit/varietas asal tidak diketahui.',
      'Rekomendasi pemupukan otomatis memakai acuan dasar Puslitkoka yang aman untuk populasi blok.',
    ],
    fieldCautions: [
      'Amati bentuk daun & ukuran buah saat panen (biji lonjong sedang di dataran tinggi umumnya Arabika; biji bulat di dataran rendah umumnya Robusta).',
      'Perbaiki bertahap dengan klon bersertifikat Puslitkoka saat menyulam tanaman.',
    ],
    landRecommendation: 'Sesuai untuk blok kebun warisan atau poliklonal campuran sebelum identifikasi varietas selesai.',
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
  if (cultivar.species === 'tidak_diketahui') {
    return {
      status: 'optimal',
      message: `Ketinggian tercatat ${elevationMdpl} mdpl. Gunakan acuan ${elevationMdpl >= 900 ? 'zona dataran tinggi (cocok Arabika)' : 'zona dataran rendah-menengah (cocok Robusta/Liberika)'} saat identifikasi lanjutan.`,
    };
  }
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
