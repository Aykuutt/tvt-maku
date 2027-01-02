/* Bildirimler ayrıca saklanmaz: panelin canlı bilgilerinden hesaplanır.
   Yalnızca "en son ne zaman baktın" bilgisi kişinin kendi kaydında durur (okundu). */
import { bitti, bugun, gun, kacGun, anahtar } from './panel-parca';
import { ekipler, katildigim, v, yetki } from './veri';

export interface Bildirim {
  id: string;
  metin: string;
  alt: string;
  zaman: Date;
  /** Basınca açılacak yer, örnek: 'etkinlik/abc' */
  nereye: string;
  onemli?: boolean;
  /** Günü gelen hatırlatma: ne zaman çıktığı yazılmaz */
  gunluk?: boolean;
}

const gunBasi = (t: string) => new Date(`${t}T00:00`);

export const bildirimler = (): Bildirim[] => {
  const ben = v.ben!;
  const liste: Bildirim[] = [];
  const kayitliyim = (id: string) => katildigim(id) || katildigim(v.etkinlikler.find((e) => e.id === id)?.ust || '-');

  v.duyurular.forEach((d) => {
    const e = v.etkinlikler.find((x) => x.id === d.etkinlik);
    if (d.ekleyen === ben.id || (d.etkinlik && !kayitliyim(d.etkinlik))) return;
    liste.push({ id: `d${d.id}`, metin: d.baslik, alt: e ? `${e.ad} duyurusu` : 'Duyuru', zaman: d.tarih, nereye: e ? `etkinlik/${e.id}${e.tur === 'Hackathon' ? '/duyurular' : ''}` : `duyuru/${d.id}`, onemli: d.onemli });
  });

  v.etkinlikler.forEach((e) => {
    if (bitti(e)) return;
    const nereye = `etkinlik/${e.id}`;
    if (e.eklendi && e.ekleyen !== ben.id) liste.push({ id: `e${e.id}`, metin: e.ad, alt: e.tur === 'Hackathon' ? 'Yeni hackathon' : e.ust ? 'Hackathon eğitimi eklendi' : 'Yeni etkinlik', zaman: e.eklendi, nereye });
    if (kayitliyim(e.id)) {
      const kalan = kacGun(e.tarih);
      if (kalan === 1) liste.push({ id: `y${e.id}`, metin: e.ad, alt: `Yarın ${e.saat}`, zaman: gunBasi(bugun()), gunluk: true, nereye });
      if (kalan === 0) liste.push({ id: `b${e.id}`, metin: e.ad, alt: `Bugün ${e.saat}`, zaman: gunBasi(bugun()), gunluk: true, nereye });
    } else if (e.sonBasvuru === bugun()) liste.push({ id: `s${e.id}`, metin: e.ad, alt: 'Başvuru için son gün', zaman: gunBasi(bugun()), gunluk: true, nereye });
  });

  v.toplantilar.forEach((t) => {
    const benim = t.ekip === 'Herkes' || (t.ekip === ben.ekip && ekipler.includes(t.ekip)) || (t.ekip === 'Yönetim' && ben.rol !== 'uye');
    if (!benim || t.tarih < bugun()) return;
    if (t.eklendi && t.ekleyen !== ben.id) liste.push({ id: `t${t.id}`, metin: t.konu, alt: 'Yeni toplantı', zaman: t.eklendi, nereye: `toplanti/${t.id}` });
    if (t.tarih === bugun()) liste.push({ id: `g${t.id}`, metin: t.konu, alt: `Toplantı bugün ${t.saat}`, zaman: gunBasi(bugun()), gunluk: true, nereye: `toplanti/${t.id}` });
  });

  v.istekler.forEach((i) => {
    if (i.sahip !== ben.id) return;
    liste.push({ id: `i${i.ilan}${i.uid}`, metin: `${i.ad} takımına katılmak istiyor`, alt: 'Takım isteği', zaman: i.tarih, nereye: `takim/${i.ilan}` });
  });
  v.ilanlar.forEach((i) => {
    const katildim = i.kisiler[ben.id]?.katildi;
    if (i.sahip !== ben.id && katildim) liste.push({ id: `k${i.id}`, metin: `${i.takimAdi || i.yarisma} takımına alındın`, alt: i.yarisma, zaman: katildim.toDate(), nereye: `takim/${i.id}` });
    if (!i.durumZamani || !i.etkinlik) return;
    const ortak = { zaman: i.durumZamani.toDate(), nereye: `etkinlik/${i.etkinlik}${i.uyeler.includes(ben.id) ? '' : '/takimlar'}` };
    const adi = i.takimAdi || 'Takımın';
    if (i.uyeler.includes(ben.id)) {
      if (i.durum === 'secildi') liste.push({ id: `c${i.id}`, metin: `${adi} seçildi, tebrikler`, alt: i.yarisma, onemli: true, ...ortak });
      if (i.durum === 'secilmedi') liste.push({ id: `c${i.id}`, metin: `${adi} bu sefer seçilmedi`, alt: i.yarisma, ...ortak });
      if (i.durum === 'basvurdu' && i.sahip !== ben.id) liste.push({ id: `c${i.id}`, metin: `${adi} başvurdu`, alt: i.yarisma, ...ortak });
    } else if (i.durum === 'basvurdu' && yetki[ben.rol].includes('etkinlik')) liste.push({ id: `c${i.id}`, metin: `${i.takimAdi || i.kisiler[i.sahip].ad} takımı başvurdu`, alt: i.yarisma, ...ortak });
  });

  if (yetki[ben.rol].includes('basvuru'))
    v.uyeler.forEach((u) => {
      if (!u.onayli && u.dogrulandi) liste.push({ id: `u${u.id}`, metin: `${u.ad} üye olmak istiyor`, alt: 'Yeni başvuru', zaman: u.tarih, nereye: 'basvurular' });
    });

  const sinir = anahtar(gun(-30));
  return liste.filter((b) => anahtar(b.zaman) >= sinir).sort((a, b) => +b.zaman - +a.zaman).slice(0, 40);
};

export const okunmamis = (liste: Bildirim[]) => liste.filter((b) => b.zaman > v.ben!.okundu);

const birim: [number, Intl.RelativeTimeFormatUnit][] = [[864e5, 'day'], [36e5, 'hour'], [6e4, 'minute']];
export const neZaman = (t: Date) => {
  const fark = +t - Date.now();
  const [bolen, ad] = birim.find(([b]) => Math.abs(fark) >= b) ?? [0, 'minute'];
  return bolen ? new Intl.RelativeTimeFormat('tr', { numeric: 'auto' }).format(Math.round(fark / bolen), ad) : 'az önce';
};
