/* Yetki kurallarını sahte bir veritabanında sınar: npm run kural-dene
   Gerçek Firebase'e dokunmaz ("demo-" ile başlayan projeler yalnızca bu bilgisayarda çalışır). */
import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  Bytes,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

let ortam;
const kisi = (uid, dogrulandi = true) => ortam.authenticatedContext(uid, { email_verified: dogrulandi }).firestore();
const uye = (ad, rol = 'uye', ekip = 'Veri projeleri', onayli = true) => ({
  ad, bolum: 'İktisat', sinif: '2', ekip, rol, onayli, dogrulandi: true, tarih: new Date(), riza: new Date(),
});
const etkinlik = (ek = {}) => ({
  tur: 'Atölye', ad: 'SQL', aciklama: '', tarih: '2030-01-05', saat: '18:00', yer: '', kontenjan: 2, online: false, meet: '',
  odul: '', takim: '', sonBasvuru: '', baglanti: '', program: '', altBaslik: '', bitis: '', kosullar: '', kapak: '', ust: '', form: '', sayi: 0, gelen: 0, yoklama: false, ...ek,
});
const yeniEtkinlik = (uid, ek = {}) => etkinlik({ eklendi: serverTimestamp(), ekleyen: uid, ...ek });
const kunye = (ad, ekip = 'Veri projeleri') => ({ ad, bolum: 'İktisat', sinif: '2', ekip });
const basvuru = (ek = {}) => ({ ...uye('Yeni Kişi', 'uye', 'İçerik', false), dogrulandi: false, tarih: serverTimestamp(), riza: serverTimestamp(), ...ek });

before(async () => {
  ortam = await initializeTestEnvironment({ projectId: 'demo-tvt', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(() => ortam.cleanup());
beforeEach(async () => {
  await ortam.clearFirestore();
  await ortam.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const yaz = (yol, v) => setDoc(doc(db, yol), v);
    await Promise.all([
      yaz('uyeler/bas', uye('Başkan', 'baskan')),
      yaz('uyeler/yar', uye('Yardımcı', 'yardimci', 'Etkinlik')),
      yaz('uyeler/lid', uye('Lider', 'lider')),
      yaz('uyeler/uye', uye('Üye')),
      yaz('uyeler/uye2', uye('Üye İki', 'uye', 'İçerik')),
      yaz('uyeler/aday', uye('Aday', 'uye', 'İçerik', false)),
      yaz('etkinlikler/e1', etkinlik()),
      yaz('etkinlikler/e2', etkinlik({ yoklama: true })),
      yaz('kodlar/e2', { kod: '4827' }),
      yaz('toplantilar/tv', { ekip: 'Veri projeleri', konu: 'Buluşma', tarih: '2030-01-05', saat: '20:00', meet: 'https://meet.google.com/abc-defg-hij' }),
      yaz('toplantilar/ty', { ekip: 'Yönetim', konu: 'Plan', tarih: '2030-01-05', saat: '20:00', meet: '' }),
      yaz('ilanlar/i1', { yarisma: 'Datathon', tarih: '2030-02-01', sahip: 'uye', metin: 'Gel', aranan: ['Veri'], kisi: 2, etkinlik: '', takimAdi: '', uyeler: ['uye'], kisiler: { uye: kunye('Üye') } }),
    ]);
  });
});

const katil = (db, uid, ad, e, ek = {}, sayac = {}) => {
  const b = writeBatch(db);
  b.set(doc(db, `katilim/${e}_${uid}`), { etkinlik: e, uid, ad, bolum: 'İktisat', sinif: '2', geldi: false, kod: '', tarih: serverTimestamp(), ...ek });
  b.update(doc(db, `etkinlikler/${e}`), { sayi: increment(1), ...sayac });
  return b.commit();
};

test('giriş yapmayan hiçbir şey göremez', async () => {
  const db = ortam.unauthenticatedContext().firestore();
  for (const k of ['uyeler', 'etkinlikler', 'duyurular', 'ilanlar', 'kodlar', 'katilim', 'toplantilar', 'istekler']) await assertFails(getDocs(collection(db, k)));
});

test('kayıt: yalnızca kendine, onaysız ve yetkisiz', async () => {
  const db = kisi('yeni', false);
  await assertFails(setDoc(doc(db, 'uyeler/yeni'), basvuru({ rol: 'baskan' })));
  await assertFails(setDoc(doc(db, 'uyeler/yeni'), basvuru({ onayli: true })));
  await assertFails(setDoc(doc(db, 'uyeler/yeni'), basvuru({ dogrulandi: true })));
  await assertFails(setDoc(doc(db, 'uyeler/yeni'), basvuru({ fazla: 1 })));
  await assertFails(setDoc(doc(db, 'uyeler/baskasi'), basvuru()));
  await assertSucceeds(setDoc(doc(db, 'uyeler/yeni'), basvuru()));
  await assertFails(updateDoc(doc(db, 'uyeler/yeni'), { dogrulandi: true }));
  await assertSucceeds(updateDoc(doc(kisi('yeni'), 'uyeler/yeni'), { dogrulandi: true }));
  await assertFails(updateDoc(doc(kisi('yeni'), 'uyeler/yeni'), { onayli: true }));
});

test('onay bekleyen ve e-postası doğrulanmamış kişi içeri giremez', async () => {
  for (const db of [kisi('aday'), kisi('uye', false)]) {
    await assertFails(getDocs(collection(db, 'etkinlikler')));
    await assertFails(getDocs(collection(db, 'ilanlar')));
    await assertFails(katil(db, 'aday', 'Aday', 'e1'));
  }
  await assertSucceeds(getDoc(doc(kisi('aday'), 'uyeler/aday')));
});

test('üye listesi: yönetim hepsini, lider kendi ekibini, üye yalnızca kendini görür', async () => {
  await assertSucceeds(getDocs(collection(kisi('bas'), 'uyeler')));
  await assertSucceeds(getDocs(collection(kisi('yar'), 'uyeler')));
  const ekibi = (db, ekip) => getDocs(query(collection(db, 'uyeler'), where('ekip', '==', ekip), where('onayli', '==', true)));
  await assertSucceeds(ekibi(kisi('lid'), 'Veri projeleri'));
  await assertFails(ekibi(kisi('lid'), 'İçerik'));
  await assertFails(ekibi(kisi('uye'), 'Veri projeleri'));
  await assertFails(getDoc(doc(kisi('uye'), 'uyeler/uye2')));
});

test('onay, ekip ve yetki', async () => {
  await assertFails(updateDoc(doc(kisi('uye'), 'uyeler/uye'), { rol: 'baskan' }));
  await assertFails(updateDoc(doc(kisi('uye'), 'uyeler/uye'), { ekip: 'İçerik' }));
  await assertSucceeds(updateDoc(doc(kisi('uye'), 'uyeler/uye'), { ad: 'Yeni Ad' }));
  await assertFails(updateDoc(doc(kisi('lid'), 'uyeler/aday'), { onayli: true }));
  await assertSucceeds(updateDoc(doc(kisi('yar'), 'uyeler/aday'), { onayli: true }));
  await assertFails(updateDoc(doc(kisi('yar'), 'uyeler/uye'), { rol: 'lider' }));
  await assertFails(updateDoc(doc(kisi('yar'), 'uyeler/yar'), { rol: 'baskan' }));
  await assertFails(updateDoc(doc(kisi('yar'), 'uyeler/lid'), { ekip: 'İçerik' }));
  await assertSucceeds(updateDoc(doc(kisi('yar'), 'uyeler/uye'), { ekip: 'İçerik' }));
  await assertSucceeds(updateDoc(doc(kisi('bas'), 'uyeler/uye'), { rol: 'lider' }));
  await assertFails(updateDoc(doc(kisi('bas'), 'uyeler/uye'), { rol: 'baskan' }));
});

test('başkanlık devri iki belgeyle birlikte olur', async () => {
  const db = kisi('bas');
  await assertFails(updateDoc(doc(db, 'uyeler/bas'), { rol: 'uye', devir: 'yar' }));
  const b = writeBatch(db);
  b.update(doc(db, 'uyeler/yar'), { rol: 'baskan' });
  b.update(doc(db, 'uyeler/bas'), { rol: 'uye', devir: 'yar' });
  await assertSucceeds(b.commit());
  await assertFails(updateDoc(doc(db, 'uyeler/uye'), { rol: 'lider' }));
});

test('silme: başkan kendini silemez, yardımcı üyeyi çıkaramaz', async () => {
  await assertFails(deleteDoc(doc(kisi('bas'), 'uyeler/bas')));
  await assertFails(deleteDoc(doc(kisi('yar'), 'uyeler/uye')));
  await assertFails(deleteDoc(doc(kisi('uye2'), 'uyeler/uye')));
  await assertSucceeds(deleteDoc(doc(kisi('yar'), 'uyeler/aday')));
  await assertSucceeds(deleteDoc(doc(kisi('uye'), 'uyeler/uye')));
  await assertSucceeds(deleteDoc(doc(kisi('bas'), 'uyeler/uye2')));
});

test('etkinliği yalnızca yönetim açar, sahte Meet adresi kabul edilmez', async () => {
  await assertFails(setDoc(doc(kisi('uye'), 'etkinlikler/x'), yeniEtkinlik('uye')));
  await assertFails(setDoc(doc(kisi('lid'), 'etkinlikler/x'), yeniEtkinlik('lid')));
  await assertFails(setDoc(doc(kisi('bas'), 'etkinlikler/x'), yeniEtkinlik('yar')));
  await assertFails(setDoc(doc(kisi('bas'), 'etkinlikler/x'), yeniEtkinlik('bas', { bitis: '2029-12-31' })));
  await assertFails(setDoc(doc(kisi('bas'), 'etkinlikler/x'), yeniEtkinlik('bas', { kapak: 'https://kotu.site/a.jpg' })));
  await assertFails(setDoc(doc(kisi('bas'), 'etkinlikler/x'), yeniEtkinlik('bas', { online: true, meet: 'https://meet.google.com.kotu.site/abc-defg-hij' })));
  await assertFails(setDoc(doc(kisi('bas'), 'etkinlikler/x'), yeniEtkinlik('bas', { baglanti: 'javascript:alert(1)' })));
  await assertFails(setDoc(doc(kisi('bas'), 'etkinlikler/x'), yeniEtkinlik('bas', { tur: 'Hackathon', form: 'https://docs.google.com.kotu.site/forms/a' })));
  await assertSucceeds(setDoc(doc(kisi('yar'), 'etkinlikler/x'), yeniEtkinlik('yar', { tur: 'Hackathon', bitis: '2030-01-06', kapak: 'data:image/jpeg;base64,AAAA', online: true, meet: 'https://meet.google.com/abc-defg-hij', odul: 'Ödül', sonBasvuru: '2030-01-01' })));
  await assertSucceeds(updateDoc(doc(kisi('bas'), 'etkinlikler/x'), { yer: 'Salon' }));
  await assertFails(updateDoc(doc(kisi('uye'), 'etkinlikler/x'), { yer: 'Başka yer' }));
});

test('afişi yönetim koyar, üye görür', async () => {
  const a = (boy) => ({ veri: Bytes.fromUint8Array(new Uint8Array(boy)) });
  await assertFails(setDoc(doc(kisi('uye'), 'afisler/e1'), a(10)));
  await assertFails(setDoc(doc(kisi('bas'), 'afisler/e1'), a(700001)));
  await assertSucceeds(setDoc(doc(kisi('yar'), 'afisler/e1'), a(1000)));
  await assertSucceeds(getDoc(doc(kisi('uye'), 'afisler/e1')));
  await assertFails(getDoc(doc(kisi('aday'), 'afisler/e1')));
});

test('hackathonu herkes görür, Meet adresi dışarı çıkmaz', async () => {
  const dis = () => ortam.unauthenticatedContext().firestore();
  const acik = ({ meet, form, sayi, gelen, yoklama, ...b }) => b;
  const h1 = etkinlik({ tur: 'Hackathon', online: true, meet: 'https://meet.google.com/abc-defg-hij', form: 'https://forms.gle/abc' });
  await ortam.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'etkinlikler/hk'), h1);
    await setDoc(doc(c.firestore(), 'afisler/hk'), { veri: Bytes.fromUint8Array(new Uint8Array(5)) });
    await setDoc(doc(c.firestore(), 'afisler/gizli'), { veri: Bytes.fromUint8Array(new Uint8Array(5)) });
  });
  await assertFails(getDoc(doc(dis(), 'afisler/hk')));
  await assertFails(setDoc(doc(kisi('uye'), 'vitrin/hk'), acik(h1)));
  await assertFails(setDoc(doc(kisi('bas'), 'vitrin/hk'), { ...acik(h1), meet: h1.meet }));
  await assertFails(setDoc(doc(kisi('bas'), 'vitrin/hk'), { ...acik(h1), ad: 'Başka' }));
  await assertFails(setDoc(doc(kisi('bas'), 'vitrin/hk'), { ...acik(h1), form: h1.form }));
  await assertFails(setDoc(doc(kisi('bas'), 'vitrin/e1'), acik(etkinlik())));
  await assertSucceeds(setDoc(doc(kisi('bas'), 'vitrin/hk'), acik(h1)));
  await assertSucceeds(getDocs(collection(dis(), 'vitrin')));
  await assertSucceeds(getDoc(doc(dis(), 'afisler/hk')));
  await assertFails(getDoc(doc(dis(), 'afisler/gizli')));
  await assertFails(getDoc(doc(dis(), 'etkinlikler/hk')));
  await assertFails(setDoc(doc(dis(), 'vitrin/hk'), acik(h1)));
  const eg = { online: true, meet: h1.meet, ust: 'hk' };
  await assertFails(setDoc(doc(kisi('bas'), 'etkinlikler/eg'), yeniEtkinlik('bas', { ...eg, tur: 'Hackathon' })));
  await assertSucceeds(setDoc(doc(kisi('bas'), 'etkinlikler/eg'), yeniEtkinlik('bas', eg)));
  await assertFails(setDoc(doc(kisi('bas'), 'vitrin/eg'), { ...acik(etkinlik(eg)), meet: h1.meet }));
  await assertSucceeds(setDoc(doc(kisi('bas'), 'vitrin/eg'), acik(etkinlik(eg))));
  await assertFails(updateDoc(doc(kisi('uye'), 'etkinlikler/eg'), { ust: '' }));
  await assertSucceeds(updateDoc(doc(kisi('bas'), 'etkinlikler/eg'), { ust: '' }));
});

test('bildirimleri okundu sayma yalnızca kendinde', async () => {
  await assertSucceeds(updateDoc(doc(kisi('uye'), 'uyeler/uye'), { okundu: serverTimestamp() }));
  await assertFails(updateDoc(doc(kisi('uye'), 'uyeler/uye2'), { okundu: serverTimestamp() }));
  await assertFails(updateDoc(doc(kisi('uye'), 'uyeler/uye'), { okundu: serverTimestamp(), rol: 'baskan' }));
});

test('kayıt olma, kontenjan ve vazgeçme', async () => {
  const db = kisi('uye');
  await assertFails(updateDoc(doc(db, 'etkinlikler/e1'), { sayi: increment(1) }));
  await assertFails(katil(db, 'uye', 'Başkası', 'e1'));
  await assertFails(katil(db, 'uye2', 'Üye İki', 'e1'));
  await assertFails(katil(db, 'uye', 'Üye', 'e1', { geldi: true }, { gelen: increment(1) }));
  await assertSucceeds(katil(db, 'uye', 'Üye', 'e1'));
  await assertFails(katil(db, 'uye', 'Üye', 'e1'));
  await assertSucceeds(katil(kisi('uye2'), 'uye2', 'Üye İki', 'e1'));
  await assertFails(katil(kisi('lid'), 'lid', 'Lider', 'e1'));
  await assertFails(deleteDoc(doc(db, 'katilim/e1_uye')));
  const b = writeBatch(db);
  b.delete(doc(db, 'katilim/e1_uye'));
  b.update(doc(db, 'etkinlikler/e1'), { sayi: increment(-1) });
  await assertSucceeds(b.commit());
});

test('yoklama kodu: üye okuyamaz, doğru yazan geldi olur', async () => {
  const db = kisi('uye');
  await assertFails(getDoc(doc(db, 'kodlar/e2')));
  await assertSucceeds(getDoc(doc(kisi('lid'), 'kodlar/e2')));
  await assertSucceeds(katil(db, 'uye', 'Üye', 'e2'));
  const geldim = (kod) => {
    const b = writeBatch(db);
    b.update(doc(db, 'katilim/e2_uye'), { geldi: true, kod });
    b.update(doc(db, 'etkinlikler/e2'), { gelen: increment(1) });
    return b.commit();
  };
  await assertFails(geldim('1111'));
  await assertSucceeds(geldim('4827'));
  // Kaydolmadan gelen kişi de kodla girer
  await assertFails(katil(kisi('uye2'), 'uye2', 'Üye İki', 'e2', { geldi: true, kod: '0000' }, { gelen: increment(1) }));
  await assertSucceeds(katil(kisi('uye2'), 'uye2', 'Üye İki', 'e2', { geldi: true, kod: '4827' }, { gelen: increment(1) }));
});

test('yoklama: lider açar ve elle işaretler, üye yapamaz; kimin geldiğini üye göremez', async () => {
  await katil(kisi('uye'), 'uye', 'Üye', 'e1');
  await assertFails(updateDoc(doc(kisi('uye'), 'etkinlikler/e1'), { yoklama: true }));
  await assertSucceeds(updateDoc(doc(kisi('lid'), 'etkinlikler/e1'), { yoklama: true }));
  const isaretle = (db) => {
    const b = writeBatch(db);
    b.update(doc(db, 'katilim/e1_uye'), { geldi: true });
    b.update(doc(db, 'etkinlikler/e1'), { gelen: increment(1) });
    return b.commit();
  };
  await assertFails(isaretle(kisi('uye')));
  await assertSucceeds(isaretle(kisi('lid')));
  const liste = (db) => getDocs(query(collection(db, 'katilim'), where('etkinlik', '==', 'e1')));
  await assertFails(liste(kisi('uye2')));
  await assertSucceeds(liste(kisi('lid')));
  await assertSucceeds(getDocs(query(collection(kisi('uye'), 'katilim'), where('uid', '==', 'uye'))));
});

test('toplantılar: lider kendi ekibine açar, üye kendi ekibininkini görür', async () => {
  const t = (ekip, meet = 'https://meet.google.com/abc-defg-hij', ekleyen = 'lid') => ({ ekip, konu: 'Plan', tarih: '2030-01-06', saat: '20:00', meet, eklendi: serverTimestamp(), ekleyen });
  await assertSucceeds(setDoc(doc(kisi('lid'), 'toplantilar/a'), t('Veri projeleri')));
  await assertSucceeds(updateDoc(doc(kisi('lid'), 'toplantilar/a'), { saat: '21:00' }));
  await assertFails(updateDoc(doc(kisi('lid'), 'toplantilar/a'), { ekleyen: 'bas' }));
  await assertFails(setDoc(doc(kisi('lid'), 'toplantilar/b'), t('İçerik')));
  await assertFails(setDoc(doc(kisi('lid'), 'toplantilar/b'), t('Veri projeleri', 'https://kotu.site/abc-defg-hij')));
  await assertFails(setDoc(doc(kisi('uye'), 'toplantilar/b'), t('Veri projeleri', '', 'uye')));
  await assertSucceeds(setDoc(doc(kisi('yar'), 'toplantilar/c'), t('Herkes', '', 'yar')));
  const gor = (uid, ekipler) => getDocs(query(collection(kisi(uid), 'toplantilar'), where('ekip', 'in', ekipler)));
  await assertSucceeds(gor('uye', ['Herkes', 'Veri projeleri']));
  await assertFails(gor('uye', ['Herkes', 'İçerik']));
  await assertFails(gor('uye', ['Yönetim']));
  await assertSucceeds(gor('lid', ['Herkes', 'Veri projeleri', 'Yönetim']));
  await assertSucceeds(getDocs(collection(kisi('bas'), 'toplantilar')));
});

test('ekip özetini üye okur, yalnızca yönetim yazar', async () => {
  const o = { İçerik: { lider: 'Lider', sayi: 3 } };
  await assertSucceeds(setDoc(doc(kisi('yar'), 'topluluk/ekipler'), o));
  await assertFails(setDoc(doc(kisi('bas'), 'topluluk/baska'), o));
  await assertFails(setDoc(doc(kisi('uye'), 'topluluk/ekipler'), o));
  await assertSucceeds(getDocs(collection(kisi('uye'), 'topluluk')));
  await assertFails(getDocs(collection(kisi('aday'), 'topluluk')));
});

test('duyuruyu yalnızca yönetim yazar', async () => {
  const d = (ekleyen) => ({ baslik: 'Selam', metin: 'Merhaba', tarih: serverTimestamp(), etkinlik: 'e1', onemli: true, ekleyen });
  await assertFails(setDoc(doc(kisi('lid'), 'duyurular/d'), d('lid')));
  await assertFails(setDoc(doc(kisi('yar'), 'duyurular/d'), d('bas')));
  await assertSucceeds(setDoc(doc(kisi('yar'), 'duyurular/d'), d('yar')));
  await assertSucceeds(getDocs(collection(kisi('uye'), 'duyurular')));
});

test('takım: istek, kabul, ayrılma', async () => {
  const istek = (uid, ad, ekip) => ({ ilan: 'i1', uid, sahip: 'uye', tarih: serverTimestamp(), ...kunye(ad, ekip) });
  const ilan = (ek) => ({ yarisma: 'SQL', tarih: '2030-01-05', sahip: 'uye2', metin: '', aranan: [], kisi: 3, etkinlik: 'e1', takimAdi: 'Ekip', uyeler: ['uye2'], kisiler: { uye2: kunye('Üye İki', 'İçerik') }, ...ek });
  await assertFails(setDoc(doc(kisi('uye2'), 'ilanlar/i2'), ilan({ yarisma: 'Başka ad' })));
  await assertFails(setDoc(doc(kisi('uye2'), 'ilanlar/i2'), ilan({ uyeler: ['uye2', 'uye'] })));
  await assertSucceeds(setDoc(doc(kisi('uye2'), 'ilanlar/i2'), ilan()));
  await assertFails(setDoc(doc(kisi('uye2'), 'istekler/i1_uye2'), istek('uye2', 'Sahte Ad', 'İçerik')));
  await assertSucceeds(setDoc(doc(kisi('uye2'), 'istekler/i1_uye2'), istek('uye2', 'Üye İki', 'İçerik')));
  await assertFails(getDoc(doc(kisi('lid'), 'istekler/i1_uye2')));
  await assertSucceeds(getDocs(query(collection(kisi('uye'), 'istekler'), where('sahip', '==', 'uye'))));
  const al = (db, uid, k) => {
    const b = writeBatch(db);
    b.update(doc(db, 'ilanlar/i1'), { uyeler: ['uye', uid], [`kisiler.${uid}`]: { ...k, katildi: serverTimestamp() } });
    b.delete(doc(db, `istekler/i1_${uid}`));
    return b.commit();
  };
  await assertFails(al(kisi('uye2'), 'uye2', kunye('Üye İki', 'İçerik')));
  await assertFails(al(kisi('uye'), 'lid', kunye('Lider')));
  await assertFails(al(kisi('uye'), 'uye2', kunye('Uydurma', 'İçerik')));
  await assertSucceeds(al(kisi('uye'), 'uye2', kunye('Üye İki', 'İçerik')));
  await assertFails(setDoc(doc(kisi('lid'), 'istekler/i1_lid'), istek('lid', 'Lider', 'Veri projeleri')));
  await assertFails(updateDoc(doc(kisi('uye2'), 'ilanlar/i1'), { uyeler: ['uye2'], kisiler: { uye2: kunye('Üye İki', 'İçerik') } }));
  await assertSucceeds(updateDoc(doc(kisi('uye2'), 'ilanlar/i1'), { uyeler: ['uye'], kisiler: { uye: kunye('Üye') } }));
  await assertFails(deleteDoc(doc(kisi('uye2'), 'ilanlar/i1')));
  await assertSucceeds(deleteDoc(doc(kisi('yar'), 'ilanlar/i1')));
});

test('takım başvurusu: kuran başvurur, yönetim seçer', async () => {
  const takim = (etkinlik) => ({ yarisma: 'Hack', tarih: '2030-01-05', sahip: 'uye', metin: '', aranan: [], kisi: 3, etkinlik, takimAdi: 'Ekip', uyeler: ['uye', 'uye2'], kisiler: { uye: kunye('Üye'), uye2: kunye('Üye İki', 'İçerik') } });
  await ortam.withSecurityRulesDisabled(async (c) => {
    const yaz = (yol, v) => setDoc(doc(c.firestore(), yol), v);
    const hack = { tur: 'Hackathon', form: 'https://forms.gle/abc' };
    await yaz('etkinlikler/h1', etkinlik({ ...hack, sonBasvuru: '2030-01-01' }));
    await yaz('etkinlikler/h2', etkinlik({ ...hack, sonBasvuru: '2020-01-01' }));
    await yaz('etkinlikler/h3', etkinlik({ ...hack, form: '' }));
    for (const n of [1, 2, 3]) await yaz(`ilanlar/t${n}`, takim(`h${n}`));
    await yaz('istekler/t1_lid', { ilan: 't1', uid: 'lid', sahip: 'uye', tarih: new Date(), ...kunye('Lider') });
  });
  const durum = (uid, t, d, ek = {}) => updateDoc(doc(kisi(uid), `ilanlar/${t}`), { durum: d, durumZamani: serverTimestamp(), ...ek });
  await assertFails(durum('uye2', 't1', 'basvurdu'));
  await assertFails(durum('uye', 't1', 'secildi'));
  await assertFails(durum('uye', 't2', 'basvurdu'));
  await assertFails(durum('uye', 't3', 'basvurdu'));
  await assertFails(durum('uye', 't1', 'basvurdu', { kisi: 9 }));
  await assertSucceeds(durum('uye', 't1', 'basvurdu'));
  await assertFails(durum('uye', 't1', 'secildi'));
  await assertSucceeds(durum('uye', 't1', ''));
  await assertSucceeds(durum('uye', 't1', 'basvurdu'));
  await assertFails(durum('lid', 't1', 'secildi'));
  await assertFails(durum('yar', 't1', 'uydurma'));
  await assertSucceeds(durum('yar', 't1', 'secildi'));
  await assertFails(durum('uye', 't1', ''));
  const al = updateDoc(doc(kisi('uye'), 'ilanlar/t1'), { uyeler: ['uye', 'uye2', 'lid'], 'kisiler.lid': { ...kunye('Lider'), katildi: serverTimestamp() } });
  await assertFails(al);
  await assertSucceeds(durum('bas', 't1', 'basvurdu'));
  await assertSucceeds(updateDoc(doc(kisi('uye'), 'ilanlar/t1'), { uyeler: ['uye', 'uye2', 'lid'], 'kisiler.lid': { ...kunye('Lider'), katildi: serverTimestamp() } }));
  await assertSucceeds(updateDoc(doc(kisi('uye2'), 'ilanlar/t1'), { uyeler: ['uye', 'lid'], 'kisiler.uye2': deleteField() }));
});
