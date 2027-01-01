/* =====================================================================
   TVT MAKÜ: SİTEDEKİ BÜTÜN YAZILAR VE BAĞLANTILAR BU DOSYADA

   - Bir şeyi değiştirmek için tırnak içindeki yazıyı değiştir, kaydet.
   - Bağlantısı henüz olmayan yerleri '' (boş) bırak; site "Yakında" yazar.
   - `ornek: true` olan satırlar örnektir. Gerçeğini yazınca o satırı sil.
   - Siteyi yayına almadan önce aşağıdaki `ornekleriGoster` değerini
     false yap; kalan örnekler sitede görünmez.
   ===================================================================== */

export const site = {
  ad: 'TVT MAKÜ',
  aciklama:
    "TVT MAKÜ, Burdur Mehmet Akif Ersoy Üniversitesi'nde veriyle uğraşmak isteyen öğrencilerin topluluğu. Atölyeler, hackathonlar ve proje grupları.",
  ornekleriGoster: true,
  /** Arkadaşlar denesin diye renk ve görünüm kutusu. Karar verilince false yap. */
  secimKutusu: false,

  /** Renkler: 'tvt' | 'maku' | 'karisik' */
  tema: 'maku',
  /** Görünüm: 'renkli' | 'apple' */
  gorunum: 'apple',
};

/* Dosya adreslerini sitenin yayınlandığı klasöre göre tamamlar; buna dokunma. */
const kok = import.meta.env.BASE_URL.replace(/\/$/, '');
export const yol = (adres: string) => (adres.startsWith('/') ? kok + adres : adres);

/* ---------- BAĞLANTILAR ---------- */
export const baglantilar = {
  basvuruFormu: '',
  instagram: '',
  linkedin: '',
  whatsapp: '',
  /** Sponsorların yazacağı e-posta, örnek: 'ad@ornek.com' */
  sponsorEposta: '',
};

/* Türkiye Veri Topluluğu'nun kendi adresleri */
export const tvt = {
  site: 'https://www.turkiyeveritoplulugu.com/',
  instagram: 'https://www.instagram.com/turkiyeveritoplulugu',
  linkedin: 'https://www.linkedin.com/company/turkiye-veri-toplulugu/',
};

/* ---------- KAYAN ŞERİT ---------- */
export const konular = [
  'Python',
  'SQL',
  'Power BI',
  'Veri görselleştirme',
  'Makine öğrenmesi',
  'İstatistik',
  'Yapay zekâ',
  'Hackathon',
];

/* ---------- ETKİNLİKLER ----------
   tur:   'Buluşma' | 'Atölye' | 'Seminer' | 'Hackathon' | 'Gezi'
   tarih: '2027-03-15' gibi yaz. Belli değilse '' bırak.               */
export type Etkinlik = {
  baslik: string;
  tur: string;
  tarih: string;
  saat?: string;
  yer?: string;
  aciklama: string;
  kayit?: string;
  ornek?: boolean;
};

export const etkinlikler: Etkinlik[] = [
  {
    baslik: 'Tanışma buluşması',
    tur: 'Buluşma',
    tarih: '',
    yer: '',
    aciklama:
      'Ekibi ve dönem planını anlatıyoruz. Sen de ne öğrenmek istediğini söylüyorsun, programı ona göre kuruyoruz.',
    ornek: true,
  },
  {
    baslik: 'Python ile veriye giriş',
    tur: 'Atölye',
    tarih: '',
    yer: '',
    aciklama:
      'Bilgisayarını getir. Gerçek bir veri setini açıyor, temizliyor ve ilk grafiğimizi çiziyoruz. Ön bilgi gerekmiyor.',
    ornek: true,
  },
  {
    baslik: 'Aynı veri, üç farklı grafik',
    tur: 'Atölye',
    tarih: '',
    yer: '',
    aciklama:
      'Tek bir veri setini üç ayrı grafikle anlatıyor, hangisinin doğru anlaşıldığını birlikte test ediyoruz.',
    ornek: true,
  },
  {
    baslik: 'Hackathon hazırlık günü',
    tur: 'Hackathon',
    tarih: '',
    yer: '',
    aciklama:
      'Takım kuruyor, fikir seçiyor ve jüri karşısında sunum provası yapıyoruz.',
    ornek: true,
  },
];

/* ---------- BAŞARILAR ----------
   derece: '1.' | '2.' | '3.' | 'Finalist' | 'Özel ödül' ...
   foto:   fotoğrafı public/basarilar klasörüne koy, '/basarilar/ad.jpg' yaz */
export type Basari = {
  derece: string;
  yarisma: string;
  takim: string;
  uyeler: string[];
  tarih: string;
  foto?: string;
  ornek?: boolean;
};

export const basarilar: Basari[] = [
  {
    derece: '1.',
    yarisma: 'Hackathon adı',
    takim: 'Takım adı',
    uyeler: ['Üye adı', 'Üye adı', 'Üye adı'],
    tarih: 'Ay Yıl',
    ornek: true,
  },
  {
    derece: '3.',
    yarisma: 'Datathon adı',
    takim: 'Takım adı',
    uyeler: ['Üye adı', 'Üye adı'],
    tarih: 'Ay Yıl',
    ornek: true,
  },
  {
    derece: 'Finalist',
    yarisma: 'Yarışma adı',
    takim: 'Takım adı',
    uyeler: ['Üye adı', 'Üye adı', 'Üye adı', 'Üye adı'],
    tarih: 'Ay Yıl',
    ornek: true,
  },
];

/* ---------- EKİP ----------
   foto: fotoğrafı public/ekip klasörüne koy, '/ekip/ad.jpg' yaz */
export type Kisi = {
  ad: string;
  gorev: string;
  foto?: string;
  linkedin?: string;
  ornek?: boolean;
};

export const ekip: Kisi[] = [
  { ad: 'Ad Soyad', gorev: 'Başkan, TVT MAKÜ Elçisi', ornek: true },
  { ad: 'Ad Soyad', gorev: 'Başkan yardımcısı', ornek: true },
  { ad: 'Ad Soyad', gorev: 'Yazman', ornek: true },
  { ad: 'Ad Soyad', gorev: 'Sayman', ornek: true },
  { ad: 'Ad Soyad', gorev: 'Yönetim kurulu üyesi', ornek: true },
  { ad: 'Ad Soyad', gorev: 'Akademik danışman', ornek: true },
];

/* ---------- SPONSORLAR ----------
   logo: logoyu public/sponsorlar klasörüne koy, '/sponsorlar/ad.png' yaz
   Okul kuralı: sponsorla görüşmeden önce SKS'ye yazılı başvuru gerekiyor.
   Onay çıkmadan buraya sponsor ekleme.                                  */
export type Sponsor = {
  ad: string;
  logo?: string;
  site?: string;
  ornek?: boolean;
};

export const sponsorlar: Sponsor[] = [
  { ad: 'Sponsor adı', ornek: true },
  { ad: 'Sponsor adı', ornek: true },
  { ad: 'Sponsor adı', ornek: true },
];

/* ---------- SIK SORULANLAR ---------- */
export const sorular = [
  {
    soru: 'Hiç kod yazmadım, gelebilir miyim?',
    cevap:
      'Gelebilirsin. Atölyelere sıfırdan başlıyoruz. Bilenler de bilmeyenlerin yanına oturuyor.',
  },
  {
    soru: 'Hangi bölümler katılabilir?',
    cevap:
      "Hepsi. MAKÜ'de ön lisans, lisans, yüksek lisans veya doktora okuyan her öğrenci üye olabilir. Veri her bölümde var.",
  },
  {
    soru: 'Nasıl üye olurum?',
    cevap:
      'Başvuru formunu dolduruyorsun, seninle iletişime geçiyoruz. Okuldaki resmi üyelik için ayrıca imzalı üye kayıt formu gerekiyor; onu ilk buluşmada birlikte dolduruyoruz.',
  },
  {
    soru: "Türkiye Veri Topluluğu'yla bağlantınız ne?",
    cevap:
      "Türkiye Veri Topluluğu (TVT), veriyle ilgilenen öğrencileri ve çalışanları bir araya getiren ulusal bir topluluk. Biz onun MAKÜ'deki ekibiyiz.",
  },
];
