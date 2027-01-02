/* `npm run deneme`: sahte Firebase'i uydurma üyelerle doldurur ve siteyi http://localhost:4322 adresinde açar.
   Gerçek Firebase'e dokunmaz; kapatınca her şey silinir.
   Giriş: baskan@ornek.test, yardimci@ornek.test, lider@ornek.test, uye@ornek.test, aday@ornek.test
   Şifre hepsinde: deneme-1234 (yalnızca bu bilgisayardaki sahte hesaplar) */
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { dev } from 'astro';
import { Bytes, doc, setDoc } from 'firebase/firestore';

const sifre = 'deneme-1234';
const gun = (n) => {
  const t = new Date();
  t.setDate(t.getDate() + n);
  return t;
};
const g = (n) => {
  const t = gun(n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
const simdi = `${String(new Date().getHours()).padStart(2, '0')}:00`;
const [V, I, E] = ['Veri projeleri', 'İçerik', 'Etkinlik'];

const kisiler = [
  ['baskan', 'Deniz', 'Bilgisayar Mühendisliği', '3', V, 'baskan', -55],
  ['yardimci', 'Ada', 'İktisat', '2', E, 'yardimci', -54],
  ['lider', 'Umut', 'Yazılım Mühendisliği', '4', V, 'lider', -53],
  ['evren', 'Evren', 'İşletme', '2', I, 'lider', -50],
  ['uye', 'Toprak', 'Veteriner Fakültesi', '1', V, 'uye', -48],
  ['yagmur', 'Yağmur', 'Turizm İşletmeciliği', '3', I, 'uye', -47],
  ['ruzgar', 'Rüzgar', 'Bilgisayar Mühendisliği', '1', V, 'uye', -41],
  ['gunes', 'Güneş', 'Maliye', '2', E, 'uye', -40],
  ['derya', 'Derya', 'Bilgisayar Mühendisliği', '2', V, 'uye', -32],
  ['irmak', 'Irmak', 'İktisat', '3', I, 'uye', -26],
  ['defne', 'Defne', 'Matematik', '4', V, 'uye', -18],
  ['ege', 'Ege', 'Matematik', '2', V, 'uye', -10],
  ['aday', 'Doğa', 'İnşaat Mühendisliği', '2', V, 'uye', -2, false],
  ['bilge', 'Bilge', 'Matematik', 'Hazırlık', 'Kararsızım', 'uye', -1, false],
].map(([id, ad, bolum, sinif, ekip, rol, n, onayli = true]) => ({
  id,
  b: { ad: `${ad} Örnek`, bolum, sinif, ekip, rol, onayli, dogrulandi: true, tarih: gun(n), riza: gun(n) },
}));
const bul = (id) => kisiler.find((k) => k.id === id).b;
const kunye = (id) => (({ ad, bolum, sinif, ekip }) => ({ ad, bolum, sinif, ekip }))(bul(id));

const bos = { aciklama: '', yer: 'Yer duyurulacak', kontenjan: 30, online: false, meet: '', odul: '', takim: '', sonBasvuru: '', baglanti: '', program: '', yoklama: false, altBaslik: '', bitis: '', kosullar: '', kapak: '', ust: '', form: '' };
const afis = readFileSync('deneme/ornek-afis.jpg');
const kapak = `data:image/jpeg;base64,${readFileSync('deneme/ornek-kapak.jpg').toString('base64')}`;
const meet = 'https://meet.google.com/abc-defg-hij';
const etkinlikler = [
  ['e1', { tur: 'Buluşma', ad: 'Tanışma toplantısı', tarih: g(-34), saat: '17:30' }, ['baskan', 'yardimci', 'lider', 'evren', 'uye', 'yagmur', 'ruzgar'], 5],
  ['e2', { tur: 'Atölye', ad: "SQL'e giriş", tarih: g(-20), saat: '18:00', kontenjan: 20 }, ['uye', 'baskan', 'lider', 'derya', 'irmak', 'gunes'], 5],
  ['e3', { tur: 'Atölye', ad: 'Aynı veri, üç farklı grafik', tarih: g(-7), saat: '18:00', kontenjan: 20 }, ['uye', 'baskan', 'evren', 'defne', 'irmak'], 4],
  ['e4', { tur: 'Atölye', ad: 'Power BI buluşması', aciklama: 'Herkes kendi panosunu kuruyor. Bilgisayarını getir.', tarih: g(0), saat: '18:00', kontenjan: 24, yoklama: true }, ['lider', 'baskan', 'uye', 'derya', 'ege'], 1],
  ['e5', { tur: 'Seminer', ad: 'Veriyle çalışan biriyle sohbet', aciklama: 'Veri ekibinde bir gün nasıl geçiyor?', tarih: g(2), saat: '20:00', yer: '', online: true, meet, kontenjan: 0 }, ['lider', 'irmak'], 0],
  ['e7', { tur: 'Atölye', ad: 'Fikir bulma eğitimi', aciklama: 'Yarışmada çözeceğin sorunu nasıl seçersin?', tarih: g(0), saat: simdi, yer: '', online: true, meet, kontenjan: 0, ust: 'e6' }, [], 0],
  ['e8', { tur: 'Seminer', ad: 'Etkili sunum', tarih: g(8), saat: '19:00', yer: '', online: true, kontenjan: 0, ust: 'e6' }, [], 0],
  ['e6', {
    tur: 'Hackathon', ad: 'Örnek Hackathon', aciklama: 'Kampüsteki bir sorunu seçiyor, 24 saatte çalışan bir çözüm çıkarıyorsun.\nİlk yarışman olabilir, takımın yoksa buradan bul.',
    altBaslik: 'Kampüs için veri', kapak, bitis: g(17),
    tarih: g(16), saat: '10:00', yer: 'İstiklal Yerleşkesi', kontenjan: 40, odul: 'Birincilik ödülü\nİkincilik ödülü\nÜçüncülük ödülü\nHer katılımcıya katılım belgesi',
    kosullar: 'Takımlar 3 ya da 4 kişilik\nHer bölümden öğrenci katılabilir\nBilgisayarını yanında getir\nKod yarışma sırasında yazılır', takim: '3-4 kişi', sonBasvuru: g(9), baglanti: 'https://example.com/', form: 'https://docs.google.com/forms/d/e/ornek/viewform',
    program: 'Birinci gün\n10:00 Açılış ve konuların duyurulması\n11:00 Takımlar çalışmaya başlıyor\n18:00 Danışmanlarla görüşme\n20:00 Akşam yemeği\nİkinci gün\n08:30 Kahvaltı\n10:00 Kod teslimi\n11:00 Sunumlar\n13:00 Sonuçlar',
  }, [], 0],
];

const ortam = await initializeTestEnvironment({ projectId: 'demo-tvt', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
await ortam.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  const yaz = (yol, v) => setDoc(doc(db, yol), v);
  for (const k of kisiler) await yaz(`uyeler/${k.id}`, k.b);
  for (const [id, b, katilan, gelen] of etkinlikler) {
    await yaz(`etkinlikler/${id}`, { ...bos, ...b, sayi: katilan.length, gelen, eklendi: gun(-3), ekleyen: 'yardimci' });
    if (b.tur === 'Hackathon' || b.ust) {
      const { meet: _m, form: _f, yoklama: _y, ...acik } = { ...bos, ...b };
      await yaz(`vitrin/${id}`, acik);
    }
    for (const [i, uid] of katilan.entries()) {
      const { ad, bolum, sinif } = bul(uid);
      await yaz(`katilim/${id}_${uid}`, { etkinlik: id, uid, ad, bolum, sinif, geldi: i < gelen, kod: '', tarih: gun(-1) });
    }
  }
  await yaz('afisler/e6', { veri: Bytes.fromUint8Array(new Uint8Array(afis)) });
  await yaz('kodlar/e4', { kod: '4827' });
  await yaz('toplantilar/t1', { ekip: V, konu: 'Haftalık buluşma', tarih: g(0), saat: simdi, meet, eklendi: gun(-4), ekleyen: 'lider' });
  await yaz('toplantilar/t2', { ekip: 'Herkes', konu: 'Dönem planı', tarih: g(3), saat: '20:00', meet: '', eklendi: gun(-4), ekleyen: 'lider' });
  await yaz('toplantilar/t3', { ekip: 'Yönetim', konu: 'Yönetim toplantısı', tarih: g(4), saat: '21:00', meet, eklendi: gun(-4), ekleyen: 'lider' });
  await yaz('duyurular/d1', { baslik: 'Panelimiz açıldı', metin: 'Etkinliklere kaydolabilir, hackathon için takım bulabilirsin.', tarih: gun(-9), etkinlik: '', onemli: false, ekleyen: 'yardimci' });
  await yaz('duyurular/d2', { baslik: 'Son başvuru uzadı', metin: 'Takımını henüz kuramayanlar için başvuruyu bir hafta uzattık.\nTakımlar bölümünden arkadaş bulabilirsin.', tarih: gun(0), etkinlik: 'e6', onemli: true, ekleyen: 'yardimci' });
  const ilan = (sahip, digerleri, b) => ({ etkinlik: '', takimAdi: '', ...b, sahip, uyeler: [sahip, ...digerleri], kisiler: Object.fromEntries([sahip, ...digerleri].map((u) => [u, kunye(u)])) });
  await yaz('ilanlar/i1', ilan('baskan', ['irmak'], { etkinlik: 'e6', takimAdi: 'Göl Ekibi', yarisma: 'Örnek Hackathon', tarih: g(16), metin: 'Kampüs için küçük bir uygulama yapmak istiyoruz. İlk yarışman olabilir.', aranan: ['Kod', 'Veri'], kisi: 4 }));
  await yaz('ilanlar/i2', ilan('defne', ['derya'], { yarisma: 'Örnek Datathon', tarih: g(40), metin: 'Tahmin modelini kurduk sayılır. Sonucu anlatacak birine ihtiyacımız var.', aranan: ['Sunum', 'Tasarım'], kisi: 3 }));
  await yaz('ilanlar/i3', ilan('ruzgar', ['gunes', 'yagmur'], { etkinlik: 'e6', takimAdi: 'Üç Nokta', yarisma: 'Örnek Hackathon', tarih: g(16), metin: '', aranan: [], kisi: 3, durum: 'basvurdu', durumZamani: gun(0) }));
  await yaz('ilanlar/i4', ilan('uye', ['lider', 'derya'], { etkinlik: 'e6', takimAdi: 'Salda', yarisma: 'Örnek Hackathon', tarih: g(16), metin: '', aranan: [], kisi: 4 }));
  await yaz('istekler/i1_ege', { tarih: gun(-1), ilan: 'i1', uid: 'ege', sahip: 'baskan', ...kunye('ege') });
});
await ortam.cleanup();

const hesap = (yol, govde) =>
  fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-tvt/${yol}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify(govde),
  });
for (const id of ['baskan', 'yardimci', 'lider', 'uye', 'aday']) {
  const y = await hesap('accounts', { localId: id, email: `${id}@ornek.test`, password: sifre, emailVerified: true });
  if (!y.ok) throw new Error(await y.text());
}

console.log('\nDeneme sitesi: http://localhost:4322/giris  (baskan@ornek.test)\n');
process.env.PUBLIC_DENEME = '1';
/* Astro komutu aynı projede ikinci siteye izin vermiyor; böylece `npm run dev` açıkken de çalışır */
await dev({ root: '.', server: { port: 4322 }, vite: { cacheDir: 'node_modules/.vite-deneme' } });
await new Promise(() => {});
