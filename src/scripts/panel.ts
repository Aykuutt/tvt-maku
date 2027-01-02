/* Üye paneli: veri.ts'deki canlı bilgiyi ekrana çizer. */
import { sendEmailVerification } from 'firebase/auth';
import { siniflar, yol } from '../icerik';
import { auth, donus, hataKodu, hataYaz } from './fb';
import { afisHazirla, afisResmi, type Afis } from './afis';
import { bildirimler, neZaman, okunmamis } from './bildirim';
import { anlat, bolumu, hackSayfasi, kalanYazi, kapak, kosullar, menuKur, nerede, oduller, ortakGorunumler, program, satirlari, ustAlan, type Gorunum } from './etkinlik-parca';
import { grafikCiz, kartDoldur, sinifYaz } from './kart';
import {
  alan,
  anahtar,
  aralik,
  baglanti,
  baslik,
  bilgiler,
  bitti,
  bugun,
  cipler,
  cokSatir,
  disari,
  dugme,
  ekipRenk,
  ekipRozeti,
  form,
  gecti,
  genis,
  girdi,
  gun,
  gunKutu,
  gunYaz,
  h,
  indir,
  islem,
  kacGun,
  kisaGun,
  kutu,
  kutuUst,
  liste,
  meetDugmesi,
  meetDuzelt,
  renkli,
  rozet,
  satir,
  secim,
  simge,
  soluk,
  suAnda,
  svg,
  takvimeEkle,
  uzunGirdi,
  yuz,
  type Cocuk,
} from './panel-parca';
import * as veri from './veri';
import { beceriler, ekipler, kararsiz, katildigim, rolAdi, turler, v, yetki, type Duyuru, type Etkinlik, type Ilan, type Is, type Katilim, type Kunye, type Rol, type Toplanti, type Uye } from './veri';

/* ---------- DURUM ---------- */
const kok = document.querySelector<HTMLElement>('#panel')!;
const bolum = document.querySelector<HTMLElement>('.panel')!;
const pencere = document.querySelector<HTMLDialogElement>('.pencere')!;
const haberKutusu = document.querySelector<HTMLElement>('.haber')!;
let ben: Uye;
/* Açık sekme adreste durur: geri tuşu çalışır, etkinlik sayfasının bağlantısı paylaşılabilir */
const adresteki = () => location.hash.slice(1) || 'ozet';
let sekme = adresteki();

let haftaKaymasi = 0;
let seciliGun = bugun();
let beceri = 'Hepsi';
let ekipSuzgeci = 'Hepsi';
let aranan = '';
let etkinlikSuzgeci = 'Yaklaşan';
/** Başlık ve içerik; gösterilecek şey artık yoksa null (pencere kapanır) */
type PencereIci = () => [string, ...Cocuk[]] | null;
let pencereIci: PencereIci | null = null;
let haberSayaci = 0;
let bekleyenCizim = false;

const yapabilir = (is: Is) => yetki[ben.rol].includes(is);
const onaylilar = () => v.uyeler.filter((u) => u.onayli);
const bekleyenler = () => v.uyeler.filter((u) => !u.onayli && u.dogrulandi);
const altYazi = (u: { bolum: string; sinif: string }) => `${u.bolum}, ${sinifYaz(u.sinif)}`;
const geldigim = () => v.etkinlikler.filter((e) => v.katilimim.get(e.id)?.geldi);
const geldigimSayi = () => [...v.katilimim.values()].filter((k) => k.geldi).length;
const yaklasan = () => v.etkinlikler.filter((e) => !bitti(e));
const lideri = (ekip: string) => v.ekipOzeti[ekip]?.lider;
const ilanEtkinligi = (i: Ilan) => v.etkinlikler.find((e) => (i.etkinlik ? e.id === i.etkinlik : e.ad === i.yarisma));
const ilanBitti = (i: Ilan) => bitti(ilanEtkinligi(i) ?? i);
const acikIlanlar = () => v.ilanlar.filter((i) => !ilanBitti(i));
const gelenIstekler = (ilan?: string) => v.istekler.filter((i) => i.sahip === ben.id && (ilan ? i.ilan === ilan : acikIlanlar().some((x) => x.id === i.ilan)));
const takimlari = (e: Etkinlik) => v.ilanlar.filter((i) => ilanEtkinligi(i)?.id === e.id);
const takimim = (e: Etkinlik) => takimlari(e).find((i) => i.uyeler.includes(ben.id));
const takimAdi = (i: Ilan) => i.takimAdi || `${i.kisiler[i.sahip].ad.split(' ')[0]} ve takımı`;
/** Yönetim karar verdikten sonra takıma yeni kişi alınmaz */
const kararli = (i: Ilan) => i.durum === 'secildi' || i.durum === 'secilmedi';
const arayan = (i: Ilan) => `${i.aranan.length ? `${i.aranan.join(', ')} arıyor, ` : ''}${i.kisi - i.uyeler.length} yer var`;
const benimToplantilarim = () => v.toplantilar.filter((t) => t.ekip === 'Herkes' || t.ekip === ben.ekip || (t.ekip === 'Yönetim' && ben.rol !== 'uye'));

const haber = (metin: string) => {
  (pencere.open ? pencere : bolum).append(haberKutusu);
  haberKutusu.textContent = metin;
  clearTimeout(haberSayaci);
  haberSayaci = window.setTimeout(() => (haberKutusu.textContent = ''), 5000);
};
/** Sunucu işi bitirene kadar ikinci basışı engeller, sonucu söyler */
const yap = async (is: Promise<unknown>, tamam: string, { kapat = false, yetkisiz = '' } = {}) => {
  const odak = document.activeElement as HTMLElement | null;
  bolum.inert = true;
  try {
    await is;
    bolum.inert = false;
    if (kapat) pencere.close();
    ciz();
    haber(tamam);
    return true;
  } catch (e) {
    bolum.inert = false;
    odak?.focus();
    yenile();
    haber(yetkisiz && hataKodu(e) === 'permission-denied' ? yetkisiz : hataYaz(e));
    return false;
  }
};
const ac = (ad: string) => {
  if (ad !== adresteki()) history.pushState(null, '', ad === 'ozet' ? location.pathname : `#${ad}`);
  sekme = ad;
  if (pencere.open) pencere.close();
  ciz();
  if (ad.startsWith('etkinlik/')) window.scrollTo({ top: 0, behavior: 'instant' });
};
window.addEventListener('popstate', () => {
  sekme = adresteki();
  if (pencere.open) pencere.close();
  if (v.durum === 'uye') ciz();
});

/* ---------- PENCERE ---------- */
const pencereCiz = (odakla = true) => {
  const ici = pencereIci?.();
  if (!ici) return pencere.close();
  const [ad, ...ic] = ici;
  const ust = baslik(ad);
  ust.id = 'pencere-baslik';
  const kapat = h('button', { type: 'button', ariaLabel: 'Kapat', onclick: () => pencere.close() }, '×');
  const yer = pencere.scrollTop;
  pencere.replaceChildren(h('div', { className: 'pencere-ic' }, h('div', { className: 'pencere-ust' }, ust, kapat), ...ic));
  if (haberKutusu.textContent) pencere.append(haberKutusu);
  pencere.scrollTop = yer;
  if (odakla) ust.focus({ preventScroll: true });
};
const pencereAc = (f: PencereIci, yan = false) => {
  pencereIci = f;
  pencere.classList.toggle('yan', yan);
  if (!pencere.open) pencere.showModal();
  pencereCiz();
  pencere.scrollTop = 0;
};
pencere.addEventListener('close', () => {
  if (pencere.open) return; // kapanır kapanmaz başka pencere açıldı
  pencereIci = null;
  pencere.replaceChildren();
  bolum.append(haberKutusu);
  if (document.activeElement === document.body) kok.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
});
pencere.addEventListener('click', (e) => e.target === pencere && pencere.close());
/** Geri alınamayan işler için ikinci onay */
const eminMisin = (soru: string, ad: string, is: () => unknown, not = 'Bunu geri alamazsın.') =>
  pencereAc(() => [soru, h('p', {}, not), islem(dugme(ad, is, 'dugme-vurgu'), dugme('Vazgeç', () => pencere.close()))]);

/* ---------- ETKİNLİK ---------- */
const kodFormu = (e: Etkinlik) =>
  h(
    'form',
    {
      className: 'kod-formu',
      onsubmit: async (o: SubmitEvent) => {
        o.preventDefault();
        const kutucuk = (o.target as HTMLFormElement).querySelector('input')!;
        const oldu = await yap(veri.kodGir(e, kutucuk.value), 'Yoklaman alındı, kartında bir sütun daha yandı.', {
          yetkisiz: 'Kod tutmadı, ekrandaki dört rakamı tekrar yaz.',
        });
        if (!oldu) kutucuk.select();
      },
    },
    h('input', { inputMode: 'numeric', pattern: '[0-9]{4}', maxLength: 4, required: true, autocomplete: 'off', ariaLabel: 'Dört haneli yoklama kodu', title: 'Dört rakam' }),
    h('button', { type: 'submit', className: 'dugme dugme-ana' }, 'Buradayım'),
  );

/** Hackathona başvuran, onun eğitimlerine ayrıca kaydolmadan girer */
const girebilir = (e: Etkinlik) => katildigim(e.id) || (Boolean(e.ust) && katildigim(e.ust));
/** Yayına giren kayıtlılara da eklenir; yer dolduysa ya da bağlantı koptuysa yayına girmesine engel olmaz */
const yayin = (e: Etkinlik) => meetDugmesi(e.meet, () => e.tur !== 'Hackathon' && !v.katilimim.has(e.id) && girebilir(e) && veri.katil(e).catch(console.error));
const basvuruBitti = (e: Etkinlik) => Boolean(e.sonBasvuru) && gecti(e.sonBasvuru);
/* ---------- TAKIM BAŞVURUSU ---------- */
const enAzKisi = (e: Etkinlik) => Number(e.takim.match(/\d+/)?.[0] ?? 1);
/** Google formunu yeni sekmede açar, takımı başvurmuş sayar. Yalnızca takımı kuran görür. */
const basvurDugmesi = (i: Ilan, e: Etkinlik) => {
  const kapali = (ad: string) => {
    const d = dugme(ad, () => {});
    d.disabled = true;
    return d;
  };
  if (basvuruBitti(e)) return kapali('Başvuru bitti');
  if (!e.form) return rozet('Başvuru formu bekleniyor');
  if (i.uyeler.length < enAzKisi(e)) return kapali(`Başvuru için en az ${enAzKisi(e)} kişi olun`);
  const a = disari('Takımla başvur', e.form, 'dugme-ana');
  a.addEventListener('click', () => yap(veri.takimDurumu(i, 'basvurdu'), 'Takımın başvurdu. Açılan formu doldurup göndermeyi unutma.'));
  return a;
};
const takimRozeti = (i: Ilan) =>
  i.durum === 'secildi'
    ? rozet('Seçildi')
    : (i.uyeler.includes(ben.id) || yapabilir('etkinlik')) && i.durum
      ? rozet(i.durum === 'basvurdu' ? 'Başvurdu' : 'Seçilmedi')
      : null;
const hackDugmesi = (e: Etkinlik) => {
  const t = takimim(e);
  if (t?.durum) return rozet({ basvurdu: 'Takımın başvurdu', secildi: 'Takımın seçildi', secilmedi: 'Bu sefer seçilmediniz' }[t.durum]);
  if (gecti(e.tarih)) return rozet('Başladı');
  if (t) return t.sahip === ben.id ? basvurDugmesi(t, e) : rozet('Takımdasın');
  if (basvuruBitti(e)) return rozet('Başvuru bitti');
  return dugme('Takımla katıl', () => etkinlikAc(e.id, 'takimlar'), 'dugme-ana');
};
/** Yönetimin seçim listesi: önce karar bekleyenler, en sonda henüz başvurmayanlar */
const takimSecimi = (e: Etkinlik) => {
  const sira = ['basvurdu', 'secildi', 'secilmedi', ''];
  const t = takimlari(e).filter((i) => i.etkinlik).sort((a, b) => sira.indexOf(a.durum) - sira.indexOf(b.durum));
  const say = (d: string) => t.filter((i) => i.durum === d).length;
  const karar = (i: Ilan, d: veri.TakimDurumu, tamam: string) => () => yap(veri.takimDurumu(i, d), `${takimAdi(i)} ${tamam}`);
  return bolumu(
    `Takım seçimi${say('basvurdu') ? ` (${say('basvurdu')} bekliyor)` : ''}`,
    h(
      'div',
      { className: 'hk-kutu panel-dikey' },
      !e.form && h('div', { className: 'kutu-ust' }, soluk('Takımların başvurabilmesi için Google Forms bağlantısını ekle.'), dugme('Form ekle', () => etkinlikFormu(e), 'dugme-ana')),
      t.length > 0 && soluk(`${t.length - say('')} takım başvurdu, ${say('secildi')} takım seçildi. Karar verince takımdakilere bildirim gider.`),
      liste(
        t.map((i) =>
          satir(
            takimAdi(i),
            i.uyeler.map((u) => i.kisiler[u].ad).join(', '),
            { ac: () => ilanAc(i.id) },
            rozet(`${i.uyeler.length} kişi`),
            i.durum === 'secildi' || i.durum === 'secilmedi' ? takimRozeti(i) : !i.durum && rozet('Başvurmadı'),
            i.durum === 'secildi' || i.durum === 'secilmedi'
              ? baglanti('Kararı geri al', karar(i, 'basvurdu', 'yeniden bekliyor.'))
              : islem(dugme('Seç', karar(i, 'secildi', 'seçildi.'), 'dugme-ana'), i.durum && dugme('Seçme', karar(i, 'secilmedi', 'seçilmedi.'))),
          ),
        ),
        'Henüz takım yok. Takımlar kurulunca burada görünür.',
      ),
    ),
  );
};
const katilDugmesi = (e: Etkinlik) => {
  const k = v.katilimim.get(e.id);
  if (bitti(e)) return k?.geldi ? rozet('Katıldın') : null;
  if (k?.geldi) return rozet('Yoklaman alındı');
  if (e.tur === 'Hackathon') return hackDugmesi(e);
  if (gecti(e.tarih)) return rozet(k ? 'Kayıtlısın' : 'Başladı');
  if (k) return dugme('Vazgeç', () => yap(veri.vazgec(e), 'Kaydın silindi.'));
  const dolu = e.kontenjan > 0 && e.sayi >= e.kontenjan;
  const d = dugme(dolu ? 'Yer kalmadı' : 'Katıl', () => yap(veri.katil(e), `${e.ad} için kaydın alındı.`), 'dugme-ana');
  d.disabled = dolu;
  return d;
};
const koltuklar = (e: Etkinlik) =>
  e.kontenjan > 0 &&
  e.kontenjan <= 60 &&
  h(
    'div',
    { className: 'noktalar', ariaHidden: 'true' },
    ...Array.from({ length: e.kontenjan }, (_, i) => h('i', { className: i >= e.sayi ? '' : i === 0 && v.katilimim.has(e.id) ? 'sen' : 'dolu' })),
  );
const doluluk = (e: Etkinlik) => (e.tur === 'Hackathon' ? `${takimlari(e).length} takım` : e.kontenjan ? `${e.sayi}/${e.kontenjan} dolu` : `${e.sayi} kişi kayıtlı`);
/* ---------- ETKİNLİK SAYFASI ---------- */
/** `bolum`: hackathonun menüsündeki sayfalardan biri */
const etkinlikAc = (id: string, bolum = '') => ac(`etkinlik/${id}${bolum && bolum !== 'hakkinda' ? `/${bolum}` : ''}`);
/* Yoklamayı yönetenin açık sayfası: kayıtlılar ve kod */
let izlenen = { kim: '', gelenler: [] as Katilim[], kod: '', birak: () => {} };
const izle = (id: string) => {
  const kim = id && yapabilir('yoklama') ? `${id}|${ben.id}|${ben.rol}` : '';
  if (izlenen.kim === kim) return;
  izlenen.birak();
  const yeni = { kim, gelenler: [] as Katilim[], kod: '', birak: () => {} };
  izlenen = yeni;
  if (kim)
    yeni.birak = veri.yoklamaIzle(id, (k, kod) => {
      Object.assign(yeni, { gelenler: k, kod });
      if (izlenen === yeni) yenile();
    });
};

const afisBuyut = (e: Etkinlik) => pencereAc(() => [e.ad, h('img', { src: afisResmi(e.id, e.kapak, e.ad).src, alt: `${e.ad} afişi`, className: 'buyuk-afis' })]);
const etkinlikUstu = (e: Etkinlik) =>
  ustAlan(
    e,
    'h2',
    () => afisBuyut(e),
    !(e.ust && girebilir(e) && !v.katilimim.has(e.id)) && katilDugmesi(e),
    !bitti(e) && e.meet && (girebilir(e) || yapabilir('yoklama')) && yayin(e),
    !bitti(e) && dugme('Takvimime ekle', () => takvimeEkle({ ...e, yer: e.online ? e.meet || 'Google Meet' : e.yer })),
    e.baglanti && disari('Yarışma sayfası', e.baglanti),
  );

/** Hackathona kadar atılacak adımlar; sıradaki adımın düğmesi yanında durur */
const yolun = (e: Etkinlik) => {
  const t = takimim(e);
  const adimlar: [string, boolean, Cocuk?][] = [
    [t ? `Takımın: ${takimAdi(t)}` : 'Takımını bul ya da kur', Boolean(t), t ? baglanti('Takımına bak', () => ilanAc(t.id)) : dugme('Takımlara bak', () => etkinlikAc(e.id, 'takimlar'))],
    t?.durum
      ? ['Takımın başvurdu', true]
      : [t && t.sahip !== ben.id ? `${t.kisiler[t.sahip].ad} takım adına başvuracak` : `Takımınla başvur${e.sonBasvuru ? `, son gün ${kisaGun(e.sonBasvuru)}` : ''}`, false, t?.sahip === ben.id && basvurDugmesi(t, e)],
    t?.durum === 'secildi' ? ['Takımın seçildi, tebrikler', true] : [t?.durum === 'secilmedi' ? 'Takımın bu sefer seçilmedi' : 'Seçilen takımlar açıklanacak', false],
    [`${e.ad} başlıyor`, gecti(e.tarih)],
  ];
  const sira = adimlar.findIndex(([, tamam]) => !tamam);
  return kutu(
    h('h3', {}, 'Durumun'),
    h('ol', { className: 'bekle' }, ...adimlar.map(([ad, tamam, ek], i) => h('li', { className: tamam ? 'tamam' : i === sira ? 'simdi' : '' }, h('span', {}, ad), (i === sira || (tamam && t)) && ek))),
  );
};
const duyuruKutusu = (d: Duyuru) =>
  h(
    'article',
    { className: `kutu duyuru ${d.onemli ? 'onemli' : ''}` },
    h('div', { className: 'kutu-ust' }, h('h3', {}, d.baslik), islem(d.onemli && rozet('Önemli'), h('span', { className: 'soluk' }, kisaGun(d.tarih)))),
    cokSatir(d.metin),
    yapabilir('duyuru') && islem(duyuruSilme(d)),
  );
const takimKarti = (i: Ilan) =>
  h(
    'article',
    { className: `kutu takim ${i.uyeler.includes(ben.id) ? 'benim' : ''}` },
    h('div', { className: 'kutu-ust' }, h('h3', {}, h('button', { type: 'button', onclick: () => ilanAc(i.id) }, takimAdi(i))), islem(takimRozeti(i), rozet(`${i.uyeler.length}/${i.kisi}`))),
    h('ul', { className: 'takim-kisiler' }, ...i.uyeler.map((uid) => h('li', {}, yuz(i.kisiler[uid]), h('span', {}, i.kisiler[uid].ad), uid === i.sahip && h('span', { className: 'soluk' }, 'Kuran')))),
    i.metin && soluk(i.metin),
    !ilanBitti(i) && !kararli(i) && i.uyeler.length < i.kisi && i.aranan.length > 0 && islem(...i.aranan.map((a) => rozet(`${a} arıyor`))),
    !ilanBitti(i) && islem(ilanDugmesi(i)),
  );
const takimlar = (e: Etkinlik) => {
  const t = takimlari(e).sort((a, b) => Number(b.uyeler.includes(ben.id)) - Number(a.uyeler.includes(ben.id)));
  const yerVar = t.filter((i) => !kararli(i) && i.uyeler.length < i.kisi).length;
  const b = bolumu(
    `Takımlar${t.length ? ` (${t.length})` : ''}`,
    h(
      'div',
      { className: 'kutu-ust' },
      soluk(t.length ? `${t.length} takım, ${t.reduce((n, i) => n + i.uyeler.length, 0)} kişi.${yerVar && !bitti(e) ? ` ${yerVar} takımda yer var.` : ''}` : bitti(e) ? 'Bu hackathonda takım kurulmamış.' : 'Henüz takım yok. İlkini sen kurabilirsin.'),
      !takimim(e) && !bitti(e) && dugme('Takım kur', () => ilanVer(e), 'dugme-ana'),
    ),
    t.length > 0 && h('div', { className: 'ilanlar' }, ...t.map(takimKarti)),
  );
  b.id = 'takimlar';
  return b;
};

/* Hackathondan önceki online eğitimler: hackathona başvuran buradan doğrudan yayına girer */
const egitimleri = (e: Etkinlik) => v.etkinlikler.filter((x) => x.ust === e.id);
const egitimler = (e: Etkinlik) => {
  const hepsi = egitimleri(e);
  if (!hepsi.length && !yapabilir('etkinlik')) return null;
  const sag = (x: Etkinlik) => {
    if (bitti(x)) return v.katilimim.get(x.id)?.geldi ? rozet('Katıldın') : rozet('Bitti');
    if (!girebilir(x) && !yapabilir('yoklama')) return rozet('Önce hackathona başvur');
    if (x.meet) return yayin(x);
    return yapabilir('etkinlik') ? dugme('Bağlantı ekle', () => etkinlikFormu(x)) : rozet('Bağlantı bekleniyor');
  };
  return bolumu(
    `Online eğitimler${hepsi.length ? ` (${hepsi.length})` : ''}`,
    h(
      'div',
      { className: 'hk-kutu panel-dikey' },
      liste(
        hepsi.map((x) => satir(x.ad, `${gunSaat(x)}${!bitti(x) && suAnda(x.tarih, x.saat) ? '. Şu an yayında' : ''}`, { ac: () => etkinlikAc(x.id), on: gunKutu(x.tarih) }, sag(x))),
        'Henüz eğitim yok. Eklediğin eğitim burada "Yayına gir" düğmesiyle görünür.',
      ),
      yapabilir('etkinlik') && !bitti(e) && islem(dugme('Eğitim ekle', () => etkinlikFormu(undefined, e.id))),
    ),
  );
};
const katilanlar = (e: Etkinlik) => {
  const takimli = new Set(takimlari(e).flatMap((i) => i.uyeler));
  return h(
    'div',
    { className: 'panel-iki' },
    kutu(
      h('h3', {}, e.tur === 'Hackathon' ? `Gelenler (${e.gelen})` : `Kayıtlılar (${e.sayi})`),
      liste(
        izlenen.gelenler.map((k) =>
          satir(k.ad, altYazi(k), { on: yuz(k) }, e.tur === 'Hackathon' && !takimli.has(k.uid) && rozet('Takımı yok'), k.geldi && rozet('Geldi'), baglanti(k.geldi ? 'Geri al' : 'Geldi yap', () =>
            yap(veri.geldiYap(k, !k.geldi), k.geldi ? `${k.ad} yoklamadan çıkarıldı.` : `${k.ad} geldi olarak işaretlendi.`),
          )),
        ),
        e.tur === 'Hackathon' ? 'Hackathon günü yoklama kodunu yazanlar burada görünür.' : 'Henüz kaydolan yok.',
      ),
    ),
    !bitti(e) &&
      kutu(
        h('h3', {}, 'Yoklama'),
        e.yoklama && h('div', { className: 'buyuk-kod' }, 'Bu kodu ekrana yansıt', h('b', {}, izlenen.kod || '····'), `${e.gelen} kişi geldi`),
        e.yoklama
          ? islem(dugme('Yoklamayı bitir', () => yap(veri.yoklamaBitir(e), 'Yoklama kapandı.')))
          : h('div', { className: 'panel-dikey' }, soluk('Başlatınca dört haneli bir kod çıkar. Gelenler bu kodu panellerine yazar.'), islem(dugme('Yoklamayı başlat', () => yap(veri.yoklamaAc(e), 'Yoklama açıldı.')))),
      ),
  );
};
const durumBilgisi = (e: Etkinlik) =>
  kutu(
    h('h3', {}, 'Kayıtlar'),
    h('p', {}, bitti(e) ? `${e.sayi} kişi kaydoldu, ${e.gelen} kişi geldi.` : e.kontenjan ? `${e.sayi} kişi kayıtlı, ${Math.max(0, e.kontenjan - e.sayi)} yer boş.` : `${e.sayi} kişi kayıtlı.`),
    !bitti(e) && koltuklar(e),
    !bitti(e) && e.online && !v.katilimim.has(e.id) && !yapabilir('yoklama') && soluk('Kaydolunca Google Meet bağlantısı yukarıda çıkar.'),
    !bitti(e) && e.online && !e.meet && v.katilimim.has(e.id) && soluk('Google Meet bağlantısı eklenince yukarıda çıkacak.'),
  );
const duyuruBolumu = (e: Etkinlik) => {
  const d = v.duyurular.filter((x) => x.etkinlik === e.id);
  if (!d.length && !yapabilir('duyuru')) return null;
  return bolumu(
    `Duyurular${d.length ? ` (${d.length})` : ''}`,
    ...d.map(duyuruKutusu),
    !d.length && soluk('Henüz duyuru yok. Yazınca katılanların panelinde bildirim çıkar.'),
    yapabilir('duyuru') && islem(dugme('Duyuru yaz', () => duyuruPenceresi(e))),
  );
};
const yoklamaKutusu = (e: Etkinlik) => e.yoklama && !v.katilimim.get(e.id)?.geldi && h('div', { className: 'yoklama' }, h('h3', {}, 'Oradaysan ekrandaki kodu yaz'), kodFormu(e));
const yonetimDugmeleri = (e: Etkinlik) =>
  yapabilir('etkinlik') &&
  islem(
    dugme('Düzenle', () => etkinlikFormu(e)),
    e.tur === 'Hackathon' && h('a', { className: 'dugme', href: `${yol('/hackathon')}#${e.id}`, target: '_blank' }, 'Herkesin gördüğü sayfa'),
    baglanti('Etkinliği sil', () => eminMisin(`${e.ad} silinsin mi?`, 'Evet, sil', () => yap(veri.etkinlikSil(e).then(() => ac('etkinlikler')), 'Etkinlik silindi.', { kapat: true }), 'Afişi, kayıtları, yoklaması ve duyuruları da silinir. Bunu geri alamazsın.'), 'sil'),
  );
/** Hackathonun sayfaları üstteki menüden açılır */
const hackDetay = (e: Etkinlik, kod: string) => {
  const [ilkOrtak, ...ortak] = ortakGorunumler(e).sort((a, b) => Number(b.kod === 'program') - Number(a.kod === 'program'));
  const egitim = egitimler(e);
  const duyuru = duyuruBolumu(e);
  const gorunumler: Gorunum[] = [
    { kod: 'hakkinda', ad: 'Hakkında', ic: () => [etkinlikUstu(e), yonetimDugmeleri(e), yoklamaKutusu(e), !bitti(e) && yolun(e), anlat(e)] },
    ...(ilkOrtak ? [ilkOrtak] : []),
    ...(egitim ? [{ kod: 'egitimler', ad: 'Eğitimler', sayi: egitimleri(e).length, ic: () => [egitim] }] : []),
    { kod: 'takimlar', ad: 'Takımlar', sayi: takimlari(e).length, ic: () => [yapabilir('etkinlik') && !bitti(e) && takimSecimi(e), takimlar(e)] },
    ...(duyuru ? [{ kod: 'duyurular', ad: 'Duyurular', sayi: v.duyurular.filter((d) => d.etkinlik === e.id).length, ic: () => [duyuru] }] : []),
    ...ortak,
    ...(yapabilir('yoklama') ? [{ kod: 'yoklama', ad: 'Yoklama', ic: () => [katilanlar(e)] }] : []),
  ];
  const geri = h('a', { href: yol('/panel') }, '‹ Panele dön');
  geri.onclick = (o) => {
    o.preventDefault();
    ac('ozet');
  };
  return h('div', { className: 'hk etkinlik-sayfa' }, ...hackSayfasi({ e, gorunumler, kod, adres: (k) => `#etkinlik/${e.id}${k === 'hakkinda' ? '' : `/${k}`}`, ac: (k) => etkinlikAc(e.id, k), geri, baslikAdi: 'h2' }));
};
/** Diğer etkinlikler tek sayfada: solda etkinliğin kendisi, sağda üyenin durumu ve duyurular */
const etkinlikDetay = (e: Etkinlik) => {
  const sol = [anlat(e), program(e), oduller(e), kosullar(e)].filter((x): x is HTMLElement => Boolean(x));
  const sag = h('div', { className: 'panel-dikey' }, yoklamaKutusu(e), durumBilgisi(e), duyuruBolumu(e));
  return h(
    'div',
    { className: 'hk etkinlik-sayfa' },
    e.ust && v.etkinlikler.some((x) => x.id === e.ust) && baglanti(`‹ ${v.etkinlikler.find((x) => x.id === e.ust)!.ad}`, () => etkinlikAc(e.ust, 'egitimler'), 'hk-geri'),
    etkinlikUstu(e),
    yonetimDugmeleri(e),
    sol.length ? h('div', { className: 'panel-iki hk-iki' }, h('div', { className: 'hk' }, ...sol), sag) : sag,
    yapabilir('yoklama') && bolumu('Katılanlar', katilanlar(e)),
  );
};

const gunSaat = (e: Etkinlik) => `${e.tarih === bugun() ? 'Bugün' : e.bitis ? aralik(e) : gunYaz(e.tarih)}, ${e.saat}`;
const etkinlikSatiri = (e: Etkinlik) =>
  satir(
    e.ad,
    bitti(e) ? `${e.tur}. ${e.gelen} kişi geldi` : `${gunSaat(e)}. ${e.online ? 'Online. ' : ''}${doluluk(e)}`,
    { ac: () => etkinlikAc(e.id), on: gunKutu(e.tarih) },
    katilDugmesi(e),
  );
const etkinlikKarti = (e: Etkinlik) =>
  h(
    'article',
    { className: 'etkinlik-kart' },
    h('div', { className: 'kapak' }, kapak(e), gunKutu(e.tarih)),
    h(
      'div',
      { className: 'kart-yazi' },
      islem(rozet(e.tur), e.online && rozet('Online')),
      h('h3', {}, h('button', { type: 'button', onclick: () => etkinlikAc(e.id) }, e.ad)),
      soluk(`${gunSaat(e)}. ${nerede(e)}`),
      h('div', { className: 'kutu-ust' }, h('span', { className: 'soluk' }, doluluk(e)), katilDugmesi(e)),
    ),
  );

/** Meet adresi kutusu: oda Google'da açılır, adresi buraya yapıştırılır */
const meetAlani = (deger = '') =>
  genis(
    alan('Google Meet bağlantısı', girdi('meet', 'text', { required: false, value: deger, maxLength: 120, placeholder: 'meet.google.com/abc-defg-hij' }), 'Yeni Meet odasını aç, adresini kopyalayıp buraya yapıştır. Sonra da ekleyebilirsin.'),
    h('a', { className: 'dis-baglanti', href: 'https://meet.google.com/new', target: '_blank', rel: 'noopener noreferrer' }, 'Yeni Meet odası aç'),
  );
const meetHatasi = 'Bu bir Google Meet adresi değil. meet.google.com/abc-defg-hij gibi olmalı.';

const etkinlikFormu = (e?: Etkinlik, hackathon = e?.ust ?? '') => {
  let afis: Afis | null | undefined;
  let kapagi = e?.kapak ?? '';
  pencereAc(() => {
    const onizleme = h('img', { src: kapagi, alt: 'Seçtiğin afiş', className: 'afis-onizleme', hidden: !kapagi });
    const kaldir = baglanti('Afişi kaldır', () => {
      afis = null;
      kapagi = '';
      dosya.value = '';
      onizleme.hidden = kaldir.hidden = true;
    }, 'sil');
    kaldir.hidden = !kapagi;
    const dosya = h('input', {
      type: 'file',
      accept: 'image/png,image/jpeg,image/webp',
      onchange: async () => {
        if (!dosya.files?.[0]) return;
        try {
          afis = await afisHazirla(dosya.files[0]);
          onizleme.src = kapagi = afis.kapak;
          onizleme.hidden = kaldir.hidden = false;
        } catch (hata) {
          console.error(hata);
          dosya.value = '';
          haber('Bu resim açılamadı. JPG ya da PNG bir resim seç.');
        }
      },
    });
    const tur = secim(turler.map((t) => [t, t]), e?.tur ?? 'Atölye', { name: 'tur' });
    const nasil = secim([['yuz', 'Yüz yüze'], ['online', 'Online, Google Meet']], (e?.online ?? hackathon) ? 'online' : 'yuz', { name: 'nasil' });
    const hacklar = v.etkinlikler.filter((x) => x.tur === 'Hackathon' && (!bitti(x) || x.id === hackathon));
    const bagi = alan('Bir hackathonun eğitimi mi?', secim([['', 'Hayır'], ...hacklar.map((x): [string, string] => [x.id, x.ad])], hackathon, { name: 'ust' }), 'Seçersen hackathonun sayfasında "Yayına gir" düğmesiyle görünür.');
    const yerAlani = alan('Yer', girdi('yer', 'text', { required: false, value: e?.yer ?? '' }));
    const meetKutusu = meetAlani(e?.meet);
    const hack = h(
      'div',
      { className: 'form-ic genis' },
      genis(alan('Ödüller', uzunGirdi('odul', { maxLength: 300, value: e?.odul ?? '', placeholder: 'Birincilik ödülü\nİkincilik ödülü\nÜçüncülük ödülü' }), 'Her satıra bir ödül yaz.')),
      genis(alan('Koşullar', uzunGirdi('kosullar', { maxLength: 2000, value: e?.kosullar ?? '' }), 'Her satıra bir koşul yaz.')),
      alan('Takım kaç kişi?', girdi('takim', 'text', { required: false, maxLength: 40, value: e?.takim ?? '', placeholder: '3-5 kişi' })),
      alan('Son başvuru', girdi('sonBasvuru', 'date', { required: false, value: e?.sonBasvuru ?? '' })),
      genis(alan('Google Forms başvuru bağlantısı', girdi('form', 'url', { required: false, maxLength: 300, value: e?.form ?? '', placeholder: 'https://forms.gle/...' }), 'Takımı kuran "Takımla başvur"a basınca bu form açılır. Forma "Takım adı" sorusu koy, panelde eşleştirmen kolay olur.')),
      alan('Yarışmanın sayfası', girdi('baglanti', 'url', { required: false, maxLength: 300, value: e?.baglanti ?? '', pattern: 'https://.*', title: 'https:// ile başlayan adres', placeholder: 'https://' })),
    );
    const uydur = () => {
      hack.hidden = tur.value !== 'Hackathon';
      bagi.hidden = tur.value === 'Hackathon' || !hacklar.length;
      meetKutusu.hidden = nasil.value !== 'online';
      yerAlani.hidden = nasil.value === 'online';
    };
    tur.onchange = nasil.onchange = uydur;
    uydur();
    return [
      e ? 'Etkinliği düzenle' : hackathon ? 'Eğitim ekle' : 'Etkinlik ekle',
      form(
        e ? 'Kaydet' : 'Ekle',
        (al) => {
          const online = al('nasil') === 'online';
          const hackathon = al('tur') === 'Hackathon';
          const meet = online ? meetDuzelt(al('meet')) : '';
          if (meet === null) return haber(meetHatasi);
          if (al('bitis') && al('bitis') < al('tarih')) return haber('Son gün, ilk günden önce olamaz.');
          if (hackathon && al('sonBasvuru') > al('tarih')) return haber('Son başvuru günü etkinlikten sonra olamaz.');
          const basvuruFormu = hackathon ? al('form') : '';
          if (basvuruFormu && !/^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)\S+$/.test(basvuruFormu)) return haber('Bu bir Google Forms bağlantısı değil. forms.gle ya da docs.google.com/forms ile başlamalı.');
          if (/\/edit([?#/]|$)/.test(basvuruFormu)) return haber('Bu, formu düzenleme bağlantısı. Google Forms\'ta paylaşma bağlantısını kopyalayıp onu yapıştır.');
          const bilgi: veri.EtkinlikBilgi = {
            tur: al('tur'),
            ad: al('ad'),
            aciklama: al('aciklama'),
            tarih: al('tarih'),
            saat: al('saat'),
            yer: online ? '' : al('yer'),
            kontenjan: Number(al('kontenjan')) || 0,
            online,
            meet,
            odul: hackathon ? al('odul') : '',
            takim: hackathon ? al('takim') : '',
            sonBasvuru: hackathon ? al('sonBasvuru') : '',
            baglanti: hackathon ? al('baglanti') : '',
            program: al('program'),
            altBaslik: al('altBaslik'),
            bitis: al('bitis') === al('tarih') ? '' : al('bitis'),
            kosullar: hackathon ? al('kosullar') : '',
            kapak: kapagi,
            ust: hackathon ? '' : al('ust'),
            form: basvuruFormu,
          };
          return yap(veri.etkinlikKaydet(bilgi, afis, e?.id), e ? 'Etkinlik güncellendi.' : 'Etkinlik eklendi.', { kapat: true });
        },
        alan('Türü', tur, 'Hackathonu siteye giren herkes görür. Meet bağlantısı ve üye adları görünmez.'),
        alan('Nasıl olacak?', nasil),
        genis(bagi),
        genis(alan('Adı', girdi('ad', 'text', { value: e?.ad ?? '', minLength: 2 }))),
        genis(alan('Kısa açıklama', girdi('altBaslik', 'text', { required: false, maxLength: 120, value: e?.altBaslik ?? '' }), 'Adının altında büyük yazar. Hackathonda konuyu yaz.')),
        genis(alan('Afiş', dosya, 'Dikey afiş en iyi görünür. Boş bırakırsan adından bir desen çizilir.'), onizleme, kaldir),
        alan('Gün', girdi('tarih', 'date', { value: e?.tarih ?? '', min: e ? '' : bugun() })),
        alan('Saat', girdi('saat', 'time', { value: e?.saat ?? '' })),
        alan('Son gün', girdi('bitis', 'date', { required: false, value: e?.bitis ?? '' }), 'Tek günse boş bırak.'),
        yerAlani,
        meetKutusu,
        alan('Kontenjan', girdi('kontenjan', 'number', { min: '0', max: '1000', value: String(e?.kontenjan ?? 30) }), 'Sınır yoksa 0 yaz.'),
        hack,
        genis(alan('Ne olduğunu anlat', uzunGirdi('aciklama', { maxLength: 1500, value: e?.aciklama ?? '' }))),
        genis(alan('Program', uzunGirdi('program', { maxLength: 1500, value: e?.program ?? '', placeholder: '10:00 Açılış\n10:30 Takımlar çalışıyor' }), 'Her satıra saatini ve ne olacağını yaz. Birden çok gün varsa gün adını tek başına bir satıra yaz.')),
      ),
    ];
  });
};

/* ---------- HACKATHON ŞERİDİ ---------- */
const hackSeridi = () => {
  const e = yaklasan().find((x) => x.tur === 'Hackathon');
  if (!e) return null;
  const son = e.sonBasvuru && !gecti(e.sonBasvuru) ? kacGun(e.sonBasvuru) : null;
  const [kalan, kalanAlt] = kalanYazi(e);
  const odul = satirlari(e.odul)[0];
  return h(
    'div',
    { className: 'hack-serit' },
    h('div', { className: 'kalan' }, h('b', { className: /^\d/.test(kalan) ? '' : 'yazi' }, kalan), kalanAlt),
    h(
      'div',
      { className: 'hack-yazi' },
      h('h2', {}, e.ad),
      h('p', {}, `${e.bitis ? aralik(e) : gunYaz(e.tarih)}, ${nerede(e)}`),
      h('p', {}, [odul && `Ödül: ${odul}`, son !== null && (son ? `Başvuru için ${son} gün var` : 'Başvuru bugün bitiyor')].filter(Boolean).join('. ')),
    ),
    islem(dugme('Sayfasına git', () => etkinlikAc(e.id)), dugme('Takımlar', () => etkinlikAc(e.id, 'takimlar'))),
  );
};

/* ---------- TOPLANTI ---------- */
const kimeAcar = () => (yapabilir('etkinlik') ? ['Herkes', 'Yönetim', ...ekipler] : [ben.ekip]);
const yonetirim = (t: Toplanti) => yapabilir('toplanti') && kimeAcar().includes(t.ekip);
const kimin = (ekip: string) => (ekip === 'Herkes' ? 'Herkes davetli' : ekip === 'Yönetim' ? 'Yönetim ve liderler' : `${ekip} ekibi`);
const toplantiAc = (id: string) =>
  pencereAc(() => {
    const t = v.toplantilar.find((x) => x.id === id);
    if (!t) return null;
    const eski = gecti(t.tarih);
    return [
      t.konu,
      bilgiler(['Gün', gunYaz(t.tarih)], ['Saat', t.saat], ['Kimler', kimin(t.ekip)], ['Yer', 'Google Meet']),
      !eski && islem(t.meet && meetDugmesi(t.meet), dugme('Takvimime ekle', () => takvimeEkle({ id: t.id, ad: t.konu, tarih: t.tarih, saat: t.saat, yer: t.meet || 'Google Meet' }))),
      !eski && !t.meet && soluk('Google Meet bağlantısı eklenince burada çıkacak.'),
      yonetirim(t) &&
        islem(
          dugme('Düzenle', () => toplantiFormu(t)),
          baglanti('Toplantıyı sil', () => eminMisin(`${t.konu} silinsin mi?`, 'Evet, sil', () => yap(veri.toplantiSil(t), 'Toplantı silindi.', { kapat: true })), 'sil'),
        ),
    ];
  });
const toplantiFormu = (t?: Toplanti) =>
  pencereAc(() => [
    t ? 'Toplantıyı düzenle' : 'Toplantı kur',
    form(
      t ? 'Kaydet' : 'Toplantıyı kur',
      (al) => {
        const meet = meetDuzelt(al('meet'));
        if (meet === null) return haber(meetHatasi);
        return yap(
          veri.toplantiKaydet({ ekip: al('ekip'), konu: al('konu'), tarih: al('tarih'), saat: al('saat'), meet }, t?.id),
          t ? 'Toplantı güncellendi.' : 'Toplantı kuruldu, üyelerin takviminde görünüyor.',
          { kapat: true },
        );
      },
      genis(alan('Konu', girdi('konu', 'text', { value: t?.konu ?? '', minLength: 2 }))),
      genis(alan('Kimler gelecek?', secim(kimeAcar().map((e) => [e, kimin(e)]), t?.ekip ?? (yapabilir('etkinlik') ? 'Herkes' : ben.ekip), { name: 'ekip' }))),
      alan('Gün', girdi('tarih', 'date', { value: t?.tarih ?? '', min: bugun() })),
      alan('Saat', girdi('saat', 'time', { value: t?.saat ?? '' })),
      meetAlani(t?.meet),
    ),
  ]);
const toplantiSatiri = (t: Toplanti) =>
  satir(
    t.konu,
    `${t.tarih === bugun() ? 'Bugün' : gunYaz(t.tarih)}, ${t.saat}. ${kimin(t.ekip)}`,
    { ac: () => toplantiAc(t.id), on: gunKutu(t.tarih) },
    !gecti(t.tarih) && (t.meet ? meetDugmesi(t.meet) : yonetirim(t) ? dugme('Bağlantı ekle', () => toplantiFormu(t)) : rozet('Bağlantı bekleniyor')),
  );
const toplantiSayfasi = () =>
  kutu(
    kutuUst('Toplantılar', yapabilir('toplanti') && dugme('Toplantı kur', () => toplantiFormu(), 'dugme-ana')),
    soluk("Toplantılar Google Meet'te. Saati gelince düğmeye basman yeterli."),
    liste((yapabilir('etkinlik') ? v.toplantilar : benimToplantilarim()).filter((t) => !gecti(t.tarih)).map(toplantiSatiri), 'Yaklaşan toplantı yok.'),
  );

/* ---------- BU HAFTA ---------- */
const haftaBasi = (kayma: number) => gun(kayma * 7 - ((new Date().getDay() + 6) % 7));
const haftam = () => {
  const ilk = haftaBasi(haftaKaymasi);
  const gunler = Array.from({ length: 7 }, (_, i) => {
    const t = new Date(ilk);
    t.setDate(t.getDate() + i);
    return t;
  });
  const o = (t: string) => ({ etkinlik: v.etkinlikler.filter((e) => e.tarih <= t && t <= (e.bitis || e.tarih)), toplanti: benimToplantilarim().filter((x) => x.tarih === t) });
  const kaydir = (n: number) => () => {
    haftaKaymasi += n;
    seciliGun = haftaKaymasi === 0 ? bugun() : anahtar(haftaBasi(haftaKaymasi));
    ciz();
  };
  const secili = o(seciliGun);
  return kutu(
    kutuUst(
      haftaKaymasi === 0 ? 'Bu hafta' : `${kisaGun(gunler[0])} haftası`,
      h('span', { className: 'ok' }, h('button', { type: 'button', ariaLabel: 'Önceki hafta', onclick: kaydir(-1) }, '‹'), h('button', { type: 'button', ariaLabel: 'Sonraki hafta', onclick: kaydir(1) }, '›')),
    ),
    h(
      'div',
      { className: 'hafta' },
      ...gunler.map((t) => {
        const k = anahtar(t);
        const { etkinlik, toplanti } = o(k);
        return h(
          'button',
          {
            type: 'button',
            className: k === bugun() ? 'bugun' : '',
            ariaLabel: `${gunYaz(t)}: ${etkinlik.length} etkinlik, ${toplanti.length} toplantı`,
            ariaPressed: String(k === seciliGun),
            onclick: () => {
              seciliGun = k;
              ciz();
            },
          },
          t.toLocaleDateString('tr-TR', { weekday: 'short' }),
          h('b', {}, String(t.getDate())),
          h('span', { className: 'isaretler' }, ...etkinlik.map(() => h('i')), ...toplanti.map(() => h('i', { className: 'toplanti' }))),
        );
      }),
    ),
    liste([...secili.etkinlik.map(etkinlikSatiri), ...secili.toplanti.map(toplantiSatiri)], `${gunYaz(seciliGun)} boş.`),
  );
};

/* ---------- EKİP ---------- */
const ekipKisileri = (ekip: string) => onaylilar().filter((u) => u.ekip === ekip);
const ekipAc = (ekip: string) =>
  pencereAc(() => {
    const bulusma = v.toplantilar.find((t) => t.ekip === ekip && !gecti(t.tarih));
    const gorur = yapabilir('uyeler') || (yapabilir('ekip') && ben.ekip === ekip);
    return [
      ekip,
      bilgiler(['Lider', lideri(ekip) || 'Henüz yok'], ['Üye', String(v.ekipOzeti[ekip]?.sayi ?? 0)], ['Toplantı', bulusma ? `${gunYaz(bulusma.tarih)}, ${bulusma.saat}` : 'Henüz yok']),
      bulusma?.meet && islem(meetDugmesi(bulusma.meet)),
      gorur && h('h3', {}, 'Üyeler'),
      gorur && liste(ekipKisileri(ekip).map((u) => satir(u.ad, altYazi(u), { on: yuz(u), ac: yapabilir('uyeler') ? () => uyeAc(u.id) : undefined }, rozet(rolAdi[u.rol]))), 'Bu ekipte henüz üye yok.'),
    ];
  });
const ekipKarti = (ekip: string) => {
  const { lider, sayi } = v.ekipOzeti[ekip] ?? { lider: '', sayi: 0 };
  return h(
    'button',
    { type: 'button', className: 'ekip-kart', onclick: () => ekipAc(ekip) },
    h('span', {}, ekip, h('span', {}, String(sayi))),
    h('span', { className: 'soluk' }, lider ? `Lider: ${lider === ben.ad ? 'sensin' : lider}` : 'Lider yok'),
    renkli(h('span', { className: 'noktalar' }, ...Array.from({ length: Math.min(sayi, 60) }, () => h('i', { className: 'dolu' }))), ekipRenk(ekip)),
  );
};

/* ---------- ÜYE ---------- */
const uyeAc = (id: string) => {
  let gecmis: Katilim[] | null = null;
  pencereAc(() => {
    const u = v.uyeler.find((x) => x.id === id);
    if (!u) return null;
    const ekip = secim([...ekipler.map((e): [string, string] => [e, e]), [kararsiz, 'Ekip yok']], ekipler.includes(u.ekip) ? u.ekip : kararsiz, {
      onchange: () => yap(veri.ekipVer(u, ekip.value), `${u.ad} için ekip değişti.`),
    });
    const rol = secim((['uye', 'lider', 'yardimci'] as Rol[]).map((r) => [r, rolAdi[r]]), u.rol, {
      onchange: () => {
        if (rol.value === 'lider' && !ekipler.includes(u.ekip)) {
          rol.value = u.rol;
          return haber('Lider yapmadan önce bir ekip seç.');
        }
        return yap(veri.rolVer(u, rol.value as Rol), `${u.ad} artık ${rolAdi[rol.value as Rol].toLocaleLowerCase('tr')}.`);
      },
    });
    const ekipDegisir = yapabilir('rol') || u.rol === 'uye';
    const etkinlikleri = v.etkinlikler.filter((e) => gecmis?.some((k) => k.etkinlik === e.id));
    return [
      u.ad,
      islem(ekipRozeti(u.ekip), rozet(rolAdi[u.rol])),
      bilgiler(['Bölüm', altYazi(u)], ['Katılma', kisaGun(u.tarih)], ['Etkinlik', gecmis ? `${gecmis.length} kez geldi` : 'Bakılıyor']),
      ekipDegisir && h('div', { className: 'form-ic' }, alan('Ekip', ekip), yapabilir('rol') && u.id !== ben.id && alan('Yetki', rol)),
      etkinlikleri.length > 0 && h('h3', {}, 'Geldiği etkinlikler'),
      etkinlikleri.length > 0 && liste(etkinlikleri.map((e) => satir(e.ad, kisaGun(e.tarih), { ac: () => etkinlikAc(e.id) })), ''),
      yapabilir('rol') &&
        u.id !== ben.id &&
        islem(baglanti('Topluluktan çıkar', () => eminMisin(`${u.ad} topluluktan çıkarılsın mı?`, 'Evet, çıkar', () => yap(veri.uyeCikar(u), `${u.ad} çıkarıldı.`, { kapat: true }), 'Panele giremez, kayıtları ve ilanları silinir. Bunu geri alamazsın.'), 'sil')),
    ];
  });
  veri.gecmisi(id).then((k) => {
    gecmis = k;
    yenile();
  }, console.error);
};
const uyeSatiri = (u: Uye) => satir(u.ad, altYazi(u), { on: yuz(u), ac: () => uyeAc(u.id) }, ekipRozeti(u.ekip), u.rol !== 'uye' && rozet(rolAdi[u.rol]));
const kisilerAc = (ad: string, kisiler: Uye[]) =>
  pencereAc(() => [ad, liste(kisiler.map((u) => satir(u.ad, altYazi(u), { on: yuz(u), ac: u.onayli ? () => uyeAc(u.id) : undefined }, !u.onayli && rozet('Onay bekliyor'))), 'Kimse yok.')]);

/* ---------- TAKIM BUL ---------- */
const ilanDugmesi = (i: Ilan): HTMLElement => {
  const istek = gelenIstekler(i.id).length;
  if (i.sahip === ben.id) return dugme(istek ? `${istek} isteğe bak` : 'Takımını yönet', () => ilanAc(i.id), istek ? 'dugme-ana' : '');
  if (i.uyeler.includes(ben.id)) return rozet('Bu takımdasın');
  if (v.istekler.some((x) => x.ilan === i.id && x.uid === ben.id)) return dugme('İsteğini geri çek', () => yap(veri.istekSil(i.id, ben.id), 'İsteğin geri çekildi.'));
  if (kararli(i) || i.uyeler.length >= i.kisi) return rozet('Takım tamam');
  const yarisma = ilanEtkinligi(i);
  if (yarisma && takimim(yarisma)) return rozet('Başka takımdasın');
  return dugme('Katılmak istiyorum', () => yap(veri.istekGonder(i), `İsteğin gitti. ${i.kisiler[i.sahip].ad} kabul edince takımdasın.`), 'dugme-ana');
};
const takimYuzleri = (i: Ilan) =>
  h(
    'div',
    { className: 'yuzler', role: 'img', ariaLabel: `${i.kisi} kişilik takımda ${i.uyeler.length} kişi var` },
    ...Array.from({ length: i.kisi }, (_, k) => yuz(i.kisiler[i.uyeler[k]])),
  );
const ilanAc = (id: string): void =>
  pencereAc(() => {
    const i = v.ilanlar.find((x) => x.id === id);
    if (!i) return null;
    const benim = i.sahip === ben.id;
    const yarisma = ilanEtkinligi(i);
    return [
      takimAdi(i),
      i.metin && cokSatir(i.metin),
      bilgiler(['Yarışma', i.yarisma], ['Tarih', kisaGun(i.tarih)], ['Aranan', i.aranan.join(', ')], ['Takım', `${i.uyeler.length}/${i.kisi} kişi`]),
      takimRozeti(i) && islem(takimRozeti(i)),
      yarisma && islem(baglanti('Yarışmanın sayfası', () => etkinlikAc(yarisma.id))),
      benim && yarisma?.tur === 'Hackathon' && !gecti(yarisma.tarih) && !kararli(i) &&
        (i.durum
          ? islem(yarisma.form && disari('Formu yeniden aç', yarisma.form), baglanti('Başvuruyu geri çek', () => yap(veri.takimDurumu(i, ''), 'Takımın başvurusu geri çekildi.'), 'sil'))
          : islem(basvurDugmesi(i, yarisma))),
      h('h3', {}, 'Takımdakiler'),
      liste(i.uyeler.map((uid): [string, Kunye] => [uid, i.kisiler[uid]]).map(([uid, k]) => satir(k.ad, altYazi(k), { on: yuz(k) }, uid === i.sahip && rozet('Kuran'))), ''),
      benim && h('h3', {}, 'Katılmak isteyenler'),
      benim &&
        liste(
          gelenIstekler(id).map((x) => {
            const al = dugme('Takıma al', () => yap(veri.takimaAl(x), `${x.ad} takımına katıldı.`), 'dugme-ana');
            const baskada = Boolean(yarisma && takimlari(yarisma).some((y) => y.id !== id && y.uyeler.includes(x.uid)));
            al.disabled = baskada || kararli(i) || i.uyeler.length >= i.kisi;
            if (baskada) al.textContent = 'Başka takımda';
            return satir(x.ad, altYazi(x), { on: yuz(x) }, al, dugme('Geç', () => yap(veri.istekSil(id, x.uid), `${x.ad} için istek kapatıldı.`)));
          }),
          'Şu an bekleyen istek yok.',
        ),
      !benim && !ilanBitti(i) && islem(ilanDugmesi(i), i.uyeler.includes(ben.id) && baglanti('Takımdan ayrıl', () => yap(veri.takimdanAyril(i), 'Takımdan ayrıldın.'), 'sil')),
      (benim || yapabilir('ilanSil')) &&
        islem(baglanti('Takımı kaldır', () => eminMisin(`${takimAdi(i)} kaldırılsın mı?`, 'Evet, kaldır', () => yap(veri.ilanKaldir(id), 'Takım kaldırıldı.', { kapat: true })), 'sil')),
    ];
  });
const ilanVer = (e?: Etkinlik) =>
  pencereAc(() => {
    const hacklar = yaklasan().filter((x) => x.tur === 'Hackathon');
    const yarisma = girdi('yarisma', 'text', { minLength: 2, autocomplete: 'off' });
    yarisma.setAttribute('list', 'yarismalar');
    const tarih = girdi('tarih', 'date', { min: bugun() });
    yarisma.onchange = () => (tarih.value = hacklar.find((x) => x.ad === yarisma.value)?.tarih ?? tarih.value);
    return [
      e ? `${e.ad} için takım kur` : 'Takım kur',
      form(
        'Takımı kur',
        (al, d) => {
          beceri = 'Hepsi';
          const hack = e ?? hacklar.find((x) => x.ad === al('yarisma'));
          return yap(
            veri.ilanYayinla({
              yarisma: hack?.ad ?? al('yarisma'),
              tarih: hack?.tarih ?? al('tarih'),
              etkinlik: hack?.id ?? '',
              takimAdi: al('takimAdi'),
              metin: al('metin'),
              aranan: d.getAll('aranan').map(String),
              kisi: Number(al('kisi')),
            }),
            'Takımın kuruldu.',
            { kapat: true },
          );
        },
        !e && genis(alan('Yarışmanın adı', yarisma), h('datalist', { id: 'yarismalar' }, ...hacklar.map((x) => h('option', { value: x.ad })))),
        !e && alan('Yarışma günü', tarih),
        alan('Takımın adı', girdi('takimAdi', 'text', { required: Boolean(e), minLength: 2, maxLength: 40 }), e ? 'Başvuru formuna da aynı adı yaz.' : 'Bulamadıysan boş bırak.'),
        alan('Takım kaç kişi olacak?', secim(['2', '3', '4', '5', '6'].map((n) => [n, `${n} kişi`]), e?.takim.match(/[2-6](?!.*[2-6])/)?.[0] ?? '4', { name: 'kisi' })),
        genis(h('fieldset', { className: 'isaretli' }, h('legend', {}, 'Kimi arıyorsun?'), ...beceriler.map((b) => h('label', {}, h('input', { type: 'checkbox', name: 'aranan', value: b }), b)))),
        genis(alan('Kısaca anlat', uzunGirdi('metin', { maxLength: 300 }), 'Takımına yalnızca siteye üye olanlar girebilir. Arkadaşların bu takımda "Katılmak istiyorum"a basar, sen kabul edersin.')),
      ),
    ];
  });
const takimBul = () => {
  const gorunen = acikIlanlar().filter((i) => beceri === 'Hepsi' || i.aranan.includes(beceri));
  return h(
    'div',
    { className: 'panel-dikey' },
    kutuUst('Takım bul', dugme('Takım kur', () => ilanVer(), 'dugme-ana')),
    cipler('Aranan beceri', ['Hepsi', ...beceriler], beceri, (s) => {
      beceri = s;
      ciz();
    }),
    gorunen.length
      ? h(
          'div',
          { className: 'ilanlar' },
          ...gorunen.map((i) =>
            h(
              'article',
              { className: 'kutu ilan' },
              h('div', {}, h('h3', {}, h('button', { type: 'button', onclick: () => ilanAc(i.id) }, i.yarisma)), soluk(`${takimAdi(i)}. ${kisaGun(i.tarih)}, ${i.kisi} kişilik`)),
              islem(...i.aranan.map((a) => rozet(`${a} arıyor`))),
              h('p', {}, i.metin),
              takimYuzleri(i),
              islem(ilanDugmesi(i)),
            ),
          ),
        )
      : kutu(h('p', {}, beceri === 'Hepsi' ? 'Henüz takım yok. İlkini sen kurabilirsin.' : 'Bu beceriyi arayan takım yok. İlkini sen kurabilirsin.')),
  );
};

/* ---------- GRAFİKLER ---------- */
const cubuklar = (satirlar: { ad: string; deger: number; toplam?: number; yazi: string; ac: () => void }[], enCok: number) =>
  h(
    'div',
    { className: 'cubuklar' },
    ...satirlar.map((s) => {
      const dolu = h('i');
      const taban = h('span', { className: `yol ${s.toplam === undefined ? '' : 'zeminli'}` }, dolu);
      if (s.toplam !== undefined) taban.style.width = `${(s.toplam / enCok) * 100}%`;
      dolu.style.width = `${(s.deger / (s.toplam ?? enCok)) * 100 || 0}%`;
      return h('button', { type: 'button', onclick: s.ac }, h('span', {}, s.ad), h('b', {}, s.yazi), taban);
    }),
  );
const grupla = (al: (u: Uye) => string) => {
  const g = new Map<string, Uye[]>();
  onaylilar().forEach((u) => g.set(al(u), [...(g.get(al(u)) ?? []), u]));
  return g;
};
const grafikler = () => {
  const haftalar = Array.from({ length: 8 }, (_, i) => {
    const bas = haftaBasi(i - 7);
    const son = new Date(bas);
    son.setDate(son.getDate() + 7);
    return { bas, kisiler: v.uyeler.filter((u) => anahtar(u.tarih) >= anahtar(bas) && anahtar(u.tarih) < anahtar(son)) };
  });
  const enCok = Math.max(1, ...haftalar.map((x) => x.kisiler.length));
  const biten = v.etkinlikler.filter(bitti).slice(-6);
  const bolumler = [...grupla((u) => u.bolum)].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'tr'));
  const ust = bolumler.slice(0, 6);
  const kalan = bolumler.slice(6).flatMap(([, k]) => k);
  if (kalan.length) ust.push(['Diğer bölümler', kalan]);
  const sinifG = grupla((u) => u.sinif);
  const kisiCubuk = (g: [string, Uye[]][]) =>
    cubuklar(g.map(([ad, k]) => ({ ad, deger: k.length, yazi: String(k.length), ac: () => kisilerAc(ad, k) })), Math.max(1, ...g.map(([, k]) => k.length)));
  return h(
    'div',
    { className: 'panel-dikey' },
    baslik('Grafikler'),
    soluk('Herhangi bir çubuğa bas, içindekileri gör.'),
    h(
      'div',
      { className: 'grafikler' },
      kutu(
        h('h3', {}, 'Haftalık başvuru'),
        h(
          'div',
          { className: 'sutunlar' },
          ...haftalar.map(({ bas, kisiler }) => {
            const i = h('i');
            i.style.height = `${(kisiler.length / enCok) * 78}%`;
            const etiket = h('span', {}, String(bas.getDate()), h('br'), bas.toLocaleDateString('tr-TR', { month: 'short' }));
            return h('button', { type: 'button', ariaLabel: `${kisaGun(bas)} haftası: ${kisiler.length} başvuru`, onclick: () => kisilerAc(`${kisaGun(bas)} haftası`, kisiler) }, h('span', { className: 'yuva' }, String(kisiler.length), i), etiket);
          }),
        ),
      ),
      kutu(
        h('h3', {}, 'Kaydolanların kaçı geldi?'),
        biten.length
          ? cubuklar(biten.map((e) => ({ ad: e.ad, deger: e.gelen, toplam: e.sayi, yazi: `${e.gelen}/${e.sayi}`, ac: () => etkinlikAc(e.id) })), Math.max(1, ...biten.map((e) => e.sayi)))
          : soluk('Henüz biten etkinlik yok.'),
      ),
      kutu(h('h3', {}, 'Bölümler'), kisiCubuk(ust)),
      kutu(h('h3', {}, 'Sınıflar'), kisiCubuk(siniflar.map((s): [string, Uye[]] => [sinifYaz(s), sinifG.get(s) ?? []]))),
    ),
  );
};

/* ---------- DİĞER SEKMELER ---------- */
const duyuruSilme = (d: Duyuru) => baglanti('Duyuruyu sil', () => eminMisin('Duyuru silinsin mi?', 'Evet, sil', () => yap(veri.duyuruSil(d), 'Duyuru silindi.', { kapat: true })), 'sil');
const duyuruEtkinligi = (d: Duyuru) => v.etkinlikler.find((e) => e.id === d.etkinlik);
const duyuruAc = (d: Duyuru) =>
  pencereAc(() => {
    const e = duyuruEtkinligi(d);
    return [d.baslik, soluk(kisaGun(d.tarih)), cokSatir(d.metin), e && islem(baglanti(`${e.ad} sayfası`, () => etkinlikAc(e.id))), yapabilir('duyuru') && islem(duyuruSilme(d))];
  });
const duyuruListesi = (n = Infinity) =>
  liste(
    v.duyurular.slice(0, n).map((d) =>
      satir(d.baslik, d.metin.length > 90 ? `${d.metin.slice(0, 88).trimEnd()}…` : d.metin, { ac: () => duyuruAc(d) }, d.onemli && rozet('Önemli'), duyuruEtkinligi(d) && rozet(duyuruEtkinligi(d)!.ad), h('span', { className: 'soluk' }, kisaGun(d.tarih))),
    ),
    'Henüz duyuru yok.',
  );
const duyuruFormu = (e?: Etkinlik) =>
  form(
    'Yayınla',
    (al) => yap(veri.duyuruYayinla({ baslik: al('baslik'), metin: al('metin'), etkinlik: al('etkinlik'), onemli: al('onemli') === 'on' }), 'Duyuru yayınlandı.', { kapat: Boolean(e) }),
    genis(alan('Kime?', secim([['', 'Bütün üyelere'], ...yaklasan().map((x): [string, string] => [x.id, `${x.ad} için ${x.tur === 'Hackathon' ? 'başvuran takımlara' : 'kaydolanlara'}`])], e?.id ?? '', { name: 'etkinlik' }))),
    genis(alan('Başlık', girdi('baslik', 'text', { minLength: 2 }))),
    genis(alan('Duyuru', uzunGirdi('metin', { required: true }))),
    genis(h('div', { className: 'isaretli' }, h('label', {}, h('input', { type: 'checkbox', name: 'onemli' }), 'Önemli'))),
  );
const duyuruPenceresi = (e: Etkinlik) => pencereAc(() => ['Duyuru yaz', duyuruFormu(e)]);

/* ---------- BİLDİRİMLER ---------- */
const git = (nereye: string) => {
  const [tur, id] = nereye.split('/');
  const d = v.duyurular.find((x) => x.id === id);
  if (tur === 'duyuru') return d && duyuruAc(d);
  if (tur === 'toplanti') return toplantiAc(id);
  if (tur === 'takim') return ilanAc(id);
  return ac(nereye);
};
const bildirimAc = () => {
  const bakti = ben.okundu;
  if (okunmamis(bildirimler()).length) veri.okunduYap().catch(console.error);
  pencereAc(
    () => [
      'Bildirimler',
      liste(
        bildirimler().map((b) => satir(b.metin, b.gunluk ? b.alt : `${b.alt}, ${neZaman(b.zaman)}`, { ac: () => git(b.nereye) }, b.onemli && rozet('Önemli'), b.zaman > bakti && h('span', { className: 'rozet yeni' }, 'Yeni'))),
        'Yeni bir şey yok. Duyuru, etkinlik, toplantı ve takım istekleri burada görünür.',
      ),
    ],
    true,
  );
};
const zil = () => {
  const n = okunmamis(bildirimler()).length;
  document.title = `${n ? `(${n}) ` : ''}Panel | TVT MAKÜ`;
  return h('button', { type: 'button', className: 'zil', ariaLabel: n ? `Bildirimler, ${n} yeni` : 'Bildirimler', onclick: bildirimAc }, simge('zil'), n > 0 && h('b', {}, n > 9 ? '9+' : String(n)));
};

const ozet = () => {
  const isler: HTMLElement[] = [];
  if (yapabilir('basvuru') && bekleyenler().length)
    isler.push(satir(`${bekleyenler().length} başvuru bekliyor`, 'Onaylayana kadar panele giremezler.', { ac: () => ac('basvurular') }, dugme('Bak', () => ac('basvurular'), 'dugme-ana')));
  if (yapabilir('rol'))
    ekipler.filter((e) => !lideri(e) && ekipKisileri(e).length).forEach((e) => isler.push(satir(`${e} ekibinin lideri yok`, 'Üyelerden birine yetki ver.', { ac: () => ekipAc(e) }, dugme('Lider seç', () => ekipAc(e)))));
  if (yapabilir('ekip') && !v.toplantilar.some((t) => t.ekip === ben.ekip && !gecti(t.tarih)))
    isler.push(satir('Ekibinin toplantısı yok', 'Gün belirle, üyelerin takviminde görünsün.', { ac: () => toplantiFormu() }, dugme('Kur', () => toplantiFormu(), 'dugme-ana')));
  acikIlanlar().forEach((i) => {
    const n = gelenIstekler(i.id).length;
    if (n) isler.push(satir(`Takımına ${n} istek var`, i.yarisma, { ac: () => ilanAc(i.id) }, dugme('Bak', () => ilanAc(i.id))));
  });
  const acikIlan = acikIlanlar().filter((i) => !kararli(i) && i.uyeler.length < i.kisi && !i.uyeler.includes(ben.id));
  return h(
    'div',
    { className: 'panel-dikey' },
    hackSeridi(),
    h(
      'div',
      { className: 'panel-iki' },
      h(
        'div',
        { className: 'panel-dikey' },
        haftam(),
        isler.length > 0 && kutu(baslik('Seni bekleyenler'), liste(isler, '')),
        kutu(kutuUst('Duyurular', yapabilir('duyuru') && baglanti('Duyuru yaz', () => ac('duyurular'))), duyuruListesi(3)),
      ),
      h(
        'div',
        { className: 'panel-dikey' },
        yapabilir('uyeler') ? kutu(baslik('Ekipler'), ...ekipler.map(ekipKarti)) : ekipler.includes(ben.ekip) && kutu(baslik('Ekibin'), ekipKarti(ben.ekip)),
        kutu(
          kutuUst('Takım arayanlar', baglanti('Hepsi', () => ac('takim'))),
          liste(acikIlan.slice(0, 3).map((i) => satir(takimAdi(i), `${i.yarisma}. ${arayan(i)}`, { ac: () => ilanAc(i.id) })), 'Şu an açık ilan yok.'),
        ),
      ),
    ),
  );
};

const etkinlikSayfasi = () => {
  const suzgecler: Record<string, () => Etkinlik[]> = {
    Yaklaşan: yaklasan,
    Hackathonlar: () => yaklasan().filter((e) => e.tur === 'Hackathon'),
    Online: () => yaklasan().filter((e) => e.online),
    Geçmiş: () => v.etkinlikler.filter(bitti).reverse(),
  };
  const bos: Record<string, string> = { Yaklaşan: 'Yaklaşan etkinlik yok.', Hackathonlar: 'Yaklaşan hackathon yok.', Online: 'Yaklaşan online etkinlik yok.', Geçmiş: 'Henüz biten etkinlik yok.' };
  const gorunen = suzgecler[etkinlikSuzgeci]();
  return h(
    'div',
    { className: 'panel-dikey' },
    kutuUst('Etkinlikler', yapabilir('etkinlik') && dugme('Etkinlik ekle', () => etkinlikFormu(), 'dugme-ana')),
    cipler('Hangi etkinlikler', Object.keys(suzgecler), etkinlikSuzgeci, (s) => {
      etkinlikSuzgeci = s;
      ciz();
    }),
    etkinlikSuzgeci === 'Geçmiş' || !gorunen.length ? kutu(liste(gorunen.map(etkinlikSatiri), bos[etkinlikSuzgeci])) : h('div', { className: 'etkinlik-kartlar' }, ...gorunen.map(etkinlikKarti)),
  );
};

const basvurular = () =>
  kutu(
    baslik('Başvurular'),
    liste(
      bekleyenler().map((u) =>
        satir(
          u.ad,
          `${altYazi(u)}. ${u.ekip === kararsiz ? 'Ekip seçmemiş' : `İstediği ekip: ${u.ekip}`}`,
          { on: yuz(u) },
          dugme('Onayla', () => yap(veri.onayla(u), `${u.ad} artık üye.`), 'dugme-ana'),
          dugme('Reddet', () => eminMisin(`${u.ad} reddedilsin mi?`, 'Evet, reddet', () => yap(veri.basvuruSil(u), `${u.ad} için başvuru silindi.`, { kapat: true }), 'Başvurusu silinir. İsterse yeniden başvurabilir.')),
        ),
      ),
      'Bekleyen başvuru yok. E-postasını doğrulamayan kişiler burada görünmez.',
    ),
  );

const listeIndir = async () => {
  try {
    const gelenler = await veri.butunGelenler();
    const hucre = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    const satirlar = [
      ['Ad soyad', 'Bölüm', 'Sınıf', 'Ekip', 'Yetki', 'Katılma', 'Geldiği etkinlik'],
      ...onaylilar().map((u) => [u.ad, u.bolum, u.sinif, u.ekip, rolAdi[u.rol], anahtar(u.tarih), String(gelenler.filter((k) => k.uid === u.id).length)]),
    ];
    indir(`\ufeff${satirlar.map((s) => s.map(hucre).join(';')).join('\r\n')}`, 'tvt-maku-uyeler.csv', 'text/csv');
  } catch (e) {
    haber(hataYaz(e));
  }
};
const uyelerSayfasi = () => {
  const ul = liste(onaylilar().filter((u) => ekipSuzgeci === 'Hepsi' || u.ekip === ekipSuzgeci).map(uyeSatiri), 'Bu ekipte henüz üye yok.');
  const suz = () =>
    ul.querySelectorAll<HTMLElement>(':scope > li').forEach((li) => {
      li.style.display = li.textContent!.toLocaleLowerCase('tr').includes(aranan.toLocaleLowerCase('tr').trim()) ? '' : 'none';
    });
  const ara = h('input', { type: 'search', value: aranan, oninput: () => { aranan = ara.value; suz(); } });
  suz();
  const adaylar = onaylilar().filter((u) => u.id !== ben.id);
  const aday = secim(adaylar.map((u) => [u.id, u.ad]), adaylar[0]?.id ?? '');
  return h(
    'div',
    { className: 'panel-dikey' },
    kutu(
      kutuUst('Üyeler', yapabilir('rol') && baglanti('Listeyi indir', listeIndir)),
      cipler('Ekip', ['Hepsi', ...ekipler], ekipSuzgeci, (s) => {
        ekipSuzgeci = s;
        ciz();
      }),
      alan('İsim ya da bölüm ara', ara),
      ul,
    ),
    yapabilir('rol') &&
      adaylar.length > 0 &&
      kutu(
        h('h2', {}, 'Başkanlığı devret'),
        soluk('Dönem bitince kullan. Toplulukta her zaman tek başkan olur.'),
        h('div', { className: 'form-ic' }, alan('Yeni başkan', aday)),
        islem(
          dugme('Devret', () => {
            const yeni = v.uyeler.find((u) => u.id === aday.value)!;
            eminMisin(`Başkanlık ${yeni.ad} kişisine geçsin mi?`, 'Evet, devret', () => yap(veri.devret(yeni), `Yeni başkan: ${yeni.ad}.`, { kapat: true }), 'Sen düz üye olursun. Geri almak için yeni başkanın sana devretmesi gerekir.');
          }),
        ),
      ),
  );
};

const ekibim = () =>
  h(
    'div',
    { className: 'panel-iki' },
    kutu(baslik(`${ben.ekip} ekibi`), liste(ekipKisileri(ben.ekip).map((u) => satir(u.ad, altYazi(u), { on: yuz(u) }, u.rol !== 'uye' && rozet(rolAdi[u.rol]))), 'Ekibinde henüz üye yok.')),
    kutu(kutuUst('Ekip toplantıları', dugme('Toplantı kur', () => toplantiFormu(), 'dugme-ana')), liste(v.toplantilar.filter((t) => t.ekip === ben.ekip && !gecti(t.tarih)).map(toplantiSatiri), 'Yaklaşan toplantı yok.')),
  );

const duyuruSayfasi = () =>
  h(
    'div',
    { className: 'panel-iki' },
    kutu(
      baslik('Duyuru yaz'),
      duyuruFormu(),
    ),
    kutu(h('h2', {}, 'Yayındakiler'), duyuruListesi()),
  );

const kart = () => {
  const k = document.querySelector<HTMLTemplateElement>('#kart-sablon')!.content.cloneNode(true) as DocumentFragment;
  const u = v.ben!;
  kartDoldur(k, { ...u, rol: u.onayli ? rolAdi[u.rol] : 'Üye adayı', yanan: geldigimSayi() });
  return h('div', { className: 'kart-yer' }, k, soluk('Geldiğin her etkinlikte kartında bir sütun yanar.'));
};
const cikisYap = () => veri.cikis().then(() => location.assign(yol('/giris')));
const hesabiSil = () =>
  pencereAc(() => [
    'Hesabın silinsin mi?',
    h('p', {}, 'Bilgilerin, etkinlik kayıtların ve ilanların silinir. Bunu geri alamazsın.'),
    form(
      'Hesabımı sil',
      (al) => yap(veri.hesabimiSil(al('sifre')).then(() => location.assign(yol('/'))), 'Hesabın silindi.'),
      genis(alan('Şifreni yaz', girdi('sifre', 'password', { autocomplete: 'current-password', maxLength: 200 }))),
    ),
  ]);
const hesapIslemleri = () =>
  islem(
    dugme('Çıkış yap', cikisYap),
    h('a', { className: 'dugme', href: yol('/giris#unuttum') }, 'Şifremi değiştir'),
    v.ben?.rol !== 'baskan' && baglanti('Hesabımı sil', hesabiSil, 'sil'),
  );
const profil = () =>
  h(
    'div',
    { className: 'panel-iki' },
    h(
      'div',
      { className: 'panel-dikey' },
      kutu(
        baslik('Bilgilerim'),
        form(
          'Kaydet',
          (al) => yap(veri.bilgimiKaydet(al('ad'), al('bolum'), al('sinif')), 'Bilgilerin değişti.'),
          genis(alan('Ad soyad', girdi('ad', 'text', { value: ben.ad, autocomplete: 'name', minLength: 2, maxLength: 60 }))),
          alan('Bölüm', girdi('bolum', 'text', { value: ben.bolum, minLength: 2, maxLength: 60 })),
          alan('Sınıf', secim(siniflar.map((s) => [s, sinifYaz(s)]), ben.sinif, { name: 'sinif' })),
        ),
      ),
      kutu(h('h2', {}, 'Geldiğin etkinlikler'), liste(geldigim().map((e) => satir(e.ad, kisaGun(e.tarih), { ac: () => etkinlikAc(e.id), on: gunKutu(e.tarih) })), 'Henüz bir etkinliğe gelmedin. İlk sütunu yakmak için takvime bak.')),
      kutu(h('h2', {}, 'Hesap'), soluk(auth.currentUser?.email ?? ''), hesapIslemleri()),
    ),
    kart(),
  );

/* ---------- PANEL AÇILMADAN ÖNCEKİ EKRANLAR ---------- */
const dogrulama = () =>
  kutu(
    baslik('E-postanı doğrula'),
    h('p', {}, h('b', {}, auth.currentUser?.email ?? ''), ' adresine bir bağlantı gönderdik. Ona basınca başvurun yönetime düşer. Gereksiz kutusuna da bak.'),
    islem(
      dugme('Doğruladım', async () => {
        await veri.yenidenBak();
        if (v.durum === 'dogrulanmamis') haber('Henüz doğrulanmamış. E-postandaki bağlantıya bas.');
      }, 'dugme-ana'),
      dugme('Yeniden gönder', () => yap(sendEmailVerification(auth.currentUser!, donus()), 'Yeni bağlantı gönderildi.')),
      dugme('Çıkış yap', cikisYap),
    ),
  );
const basvurusuz = () =>
  kutu(
    baslik('Başvurun yok'),
    h('p', {}, 'Başvurun tamamlanmamış ya da kapatılmış. Formu doldurursan yönetime yeniden düşer.'),
    islem(h('a', { className: 'dugme dugme-ana', href: yol('/kayit') }, 'Başvuruyu doldur'), dugme('Çıkış yap', cikisYap), baglanti('Hesabımı sil', hesabiSil, 'sil')),
  );
const bekliyor = () =>
  h(
    'div',
    { className: 'panel-iki' },
    kutu(
      baslik('Başvurun inceleniyor'),
      h('p', {}, 'Yönetim onaylayınca etkinlikler, takım ilanları ve ekibin burada açılacak.'),
      h('ul', { className: 'bekle' }, h('li', { className: 'tamam' }, 'E-postan doğrulandı'), h('li', { className: 'simdi' }, 'Yönetim onayı bekleniyor'), h('li', {}, 'Ekibinle tanış')),
      islem(dugme('Çıkış yap', cikisYap), baglanti('Hesabımı sil', hesabiSil, 'sil')),
    ),
    kart(),
  );

/* ---------- ÇİZ ---------- */
const karsila = (buyuk: boolean) => {
  if (!buyuk) return h('div', { className: 'karsila ince' }, h('p', {}, h('b', {}, ben.ad), ` ${rolAdi[ben.rol]}`), dugme('Özete dön', () => ac('ozet')));
  const kisayol: [string, string, string?][] = [];
  if (yapabilir('basvuru') && bekleyenler().length) kisayol.push([`${bekleyenler().length} başvuru bekliyor`, 'basvurular', 'acil']);
  if (yapabilir('uyeler')) kisayol.push([`${onaylilar().length} üye`, 'uyeler']);
  kisayol.push([`${yaklasan().length} yaklaşan etkinlik`, 'etkinlikler'], [`${acikIlanlar().length} takım`, 'takim']);
  const desen = svg('svg', { viewBox: '0 0 280 160', class: 'desen', 'aria-hidden': 'true' });
  const sayi = geldigimSayi();
  grafikCiz(desen, ben.ad, sayi);
  return h(
    'div',
    { className: 'karsila' },
    h(
      'div',
      {},
      h('h1', {}, `Merhaba, ${ben.ad.split(' ')[0]}.`),
      h('p', {}, `${rolAdi[ben.rol]}${ekipler.includes(ben.ekip) ? `, ${ben.ekip} ekibi` : ''}`),
      h('div', { className: 'kisayol' }, ...kisayol.map(([ad, yer, sinif]) => h('button', { type: 'button', className: sinif ?? '', onclick: () => ac(yer) }, ad))),
    ),
    h('button', { type: 'button', className: 'grafigin', onclick: () => ac('profil') }, desen, sayi ? `${sayi} etkinliğe geldin, ${sayi} sütun yandı` : 'İlk etkinliğinde ilk sütun yanacak'),
  );
};
/** Şu an süren yoklama ve Meet toplantıları */
const canliSeritler = () => [
  ...v.etkinlikler
    .filter((e) => e.yoklama && !v.katilimim.get(e.id)?.geldi)
    .map((e) => h('div', { className: 'yoklama' }, h('div', {}, h('h2', {}, `${e.ad} başladı`), h('p', {}, 'Oradaysan ekrandaki dört haneli kodu yaz.')), kodFormu(e))),
  ...[...benimToplantilarim().map((t) => ({ ...t, ad: t.konu })), ...v.etkinlikler.filter(girebilir)]
    .filter((t) => t.meet && suAnda(t.tarih, t.saat))
    .map((t) => h('div', { className: 'yoklama mavi' }, h('div', {}, h('h2', {}, t.ad), h('p', {}, `Bugün ${t.saat}, Google Meet'te.`)), 'tur' in t ? yayin(t) : meetDugmesi(t.meet))),
];

type Sekme = [kod: string, ad: string, icerik: () => HTMLElement, sayi?: number];
const sekmeler = (): Sekme[] =>
  (
    [
      ['ozet', 'Özet', ozet],
      ['etkinlikler', 'Etkinlikler', etkinlikSayfasi],
      ['toplantilar', 'Toplantılar', toplantiSayfasi],
      ['takim', 'Takım bul', takimBul, gelenIstekler().length],
      yapabilir('ekip') && ['ekibim', 'Ekibim', ekibim],
      yapabilir('basvuru') && ['basvurular', 'Başvurular', basvurular, bekleyenler().length],
      yapabilir('uyeler') && ['uyeler', 'Üyeler', uyelerSayfasi],
      yapabilir('duyuru') && ['duyurular', 'Duyurular', duyuruSayfasi],
      yapabilir('grafik') && ['grafikler', 'Grafikler', grafikler],
      ['profil', 'Profilim', profil],
    ] as (Sekme | false)[]
  ).filter((s): s is Sekme => Boolean(s));

const sadeEkran = (ust: string, alt: string, govde: HTMLElement) => {
  govde.style.marginTop = '1.25rem';
  kok.replaceChildren(h('div', { className: 'karsila' }, h('div', {}, h('h1', {}, ust), h('p', {}, alt))), govde);
};

function anaCiz(odakla: boolean) {
  kok.removeAttribute('aria-busy');
  const ilkAd = v.ben?.ad.split(' ')[0];
  if (v.durum === 'girissiz') return location.replace(yol('/giris'));
  if (v.durum === 'dogrulanmamis') return sadeEkran('Az kaldı.', 'Önce e-postanı doğrulayalım.', dogrulama());
  if (v.durum === 'basvurusuz') return sadeEkran('Merhaba.', 'Topluluğa katılmak için bir adım kaldı.', basvurusuz());
  if (v.durum === 'bekliyor') return sadeEkran(`Merhaba, ${ilkAd}.`, 'Aramıza katılmana az kaldı.', bekliyor());
  if (v.durum === 'hata') return sadeEkran('Bağlanamadık.', 'İnternetini kontrol edip sayfayı yenile.', kutu(baslik('Bilgiler gelmedi'), islem(dugme('Yenile', () => location.reload(), 'dugme-ana'), dugme('Çıkış yap', cikisYap))));
  if (v.durum !== 'uye') return menuKur(null);
  ben = v.ben!;
  const hepsi = sekmeler();
  const [, etkinlikAdi, etkinlikBolumu = ''] = sekme.startsWith('etkinlik/') ? sekme.split('/') : [];
  const etkinlik = v.etkinlikler.find((e) => e.id === etkinlikAdi);
  const hackMi = etkinlik?.tur === 'Hackathon';
  if (!hackMi) menuKur(null);
  const acik = hepsi.find(([kod]) => kod === (sekme.startsWith('etkinlik/') ? 'etkinlikler' : sekme)) ?? hepsi[0];
  if (!etkinlik) sekme = acik[0];
  izle(etkinlik?.id ?? '');
  const nav = h('nav', { className: 'sekmeler', ariaLabel: 'Panel' });
  hepsi.forEach(([kod, ad, , sayi]) => {
    const b = h('button', { type: 'button', onclick: () => ac(kod) }, simge(kod), ad, Boolean(sayi) && h('b', {}, String(sayi)));
    if (kod === acik[0]) b.setAttribute('aria-current', 'page');
    nav.append(b);
  });
  const ozetMi = acik[0] === 'ozet';
  kok.replaceChildren(...(hackMi ? [] : [karsila(ozetMi)]), h('div', { className: 'ust-sira' }, nav, zil()), ...(ozetMi ? canliSeritler() : []), hackMi ? hackDetay(etkinlik, etkinlikBolumu) : etkinlik ? etkinlikDetay(etkinlik) : acik[2]());
  const secili = nav.querySelector<HTMLElement>('[aria-current]')!;
  nav.scrollLeft = secili.offsetLeft - nav.offsetLeft - 40;
  if (odakla && !pencere.open) kok.querySelector<HTMLElement>(':scope > :last-child h2[tabindex]')?.focus({ preventScroll: true });
}
/** Kullanıcının kendi yaptığı işten sonra */
function ciz() {
  bekleyenCizim = false;
  anaCiz(true);
  if (pencere.open) pencereCiz();
}

/* Başkasının yaptığı değişiklik gelince: yazı yazılan yeri bozma, odağı aynı düğmede tut */
const yaziyor = (yer: HTMLElement) =>
  Boolean(yer.querySelector('form[data-kirli]')) || (yer.contains(document.activeElement) && Boolean(document.activeElement?.matches('input, textarea, select')));
const odagiKoru = (yer: HTMLElement, is: () => void) => {
  const e = document.activeElement;
  const iz = e && e !== yer && yer.contains(e) ? [e.tagName, e.textContent, e.getAttribute('aria-label')] : null;
  is();
  if (!iz) return;
  [...yer.querySelectorAll<HTMLElement>(iz[0]!)].find((x) => x.textContent === iz[1] && x.getAttribute('aria-label') === iz[2])?.focus({ preventScroll: true });
};
function yenile() {
  if (pencere.open && pencereIci) {
    if (yaziyor(pencere)) bekleyenCizim = true;
    else odagiKoru(pencere, () => pencereCiz(false));
  }
  if (yaziyor(kok)) bekleyenCizim = true;
  else odagiKoru(kok, () => anaCiz(false));
}
bolum.addEventListener('focusout', () => setTimeout(() => {
  if (!bekleyenCizim || bolum.inert) return;
  bekleyenCizim = false;
  yenile();
}));

/* Aynı anda gelen değişiklikleri tek çizimde topla */
let sayac = 0;
let oncekiDurum = '';
veri.basla(() => {
  clearTimeout(sayac);
  sayac = window.setTimeout(() => {
    if (v.durum !== oncekiDurum && v.durum !== 'yukleniyor') {
      oncekiDurum = v.durum;
      if (pencere.open && v.durum !== 'uye') pencere.close();
    }
    if (bolum.inert) bekleyenCizim = true;
    else yenile();
  }, 40);
});
/* E-postasını başka sekmede doğrulayıp dönen kişi */
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && v.durum === 'dogrulanmamis') veri.yenidenBak();
});
