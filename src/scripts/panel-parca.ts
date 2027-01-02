/* Panelin yapı taşları: düğme, satır, form, tarih. Yazılar hep düz metin olarak eklenir (innerHTML yok). */
import { ekipler, kararsiz, type Kunye } from './veri';

export type Cocuk = Node | string | false | null | undefined;
export const h = <K extends keyof HTMLElementTagNameMap>(
  etiket: K,
  ozellik: Record<string, unknown> = {},
  ...cocuklar: Cocuk[]
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(etiket);
  Object.assign(e, ozellik);
  e.append(...cocuklar.filter((c): c is Node | string => Boolean(c)));
  return e;
};
export const renkli = <T extends HTMLElement>(e: T, renk: string) => {
  e.style.setProperty('--renk', renk);
  return e;
};
export const svg = (ad: string, ozellik: Record<string, string>, ...c: Node[]) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', ad);
  Object.entries(ozellik).forEach(([k, d]) => e.setAttribute(k, d));
  e.append(...c);
  return e;
};
const simgeler: Record<string, string> = {
  zil: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4',
  ozet: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  etkinlikler: 'M5 6h14v14H5zM5 10.5h14M9 3.5v4M15 3.5v4',
  toplantilar: 'M3 7h12v10H3zM15 11l6-3.5v9L15 13',
  takim: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 11a3.3 3.3 0 0 0 0-6.6M18.5 20c0-2.5-.8-4.4-2.2-5.6',
  basvurular: 'M4 13l3-8h10l3 8v6H4zM4 13h5l1.5 2.5h3L15 13h5',
  uyeler: 'M3 5.5h18v13H3zM8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.500 15.5c.5-1.5 1.5-2 3-2s2.5.5 3 2M14.5 10h4M14.5 14h4',
  ekibim: 'M6 21V4h12l-2.500 4L18 12H6',
  duyurular: 'M4 10v4h3.5l8.5 4V6l-8.5 4zM19 9.5a4 4 0 0 1 0 5',
  grafikler: 'M5 20v-7M12 20V5M19 20V10',
  profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c0-3.5 3-6 7.5-6s7.5 2.5 7.5 6',
};
export const simge = (ad: string) =>
  svg('svg', { viewBox: '0 0 24 24', class: 'simge', 'aria-hidden': 'true' }, svg('path', { d: simgeler[ad] }));

export const dugme = (ad: string, is: () => unknown, sinif = '') => h('button', { type: 'button', className: `dugme ${sinif}`, onclick: is }, ad);
export const baglanti = (ad: string, is: () => unknown, sinif = '') => h('button', { type: 'button', className: `baglanti ${sinif}`, onclick: is }, ad);
/** Yeni sekmede açılan dış adres */
export const disari = (ad: string, href: string, sinif = '') => h('a', { className: `dugme ${sinif}`, href, target: '_blank', rel: 'noopener noreferrer' }, ad);
/** Google Meet'i yeni sekmede açar; `basinca` yayına girişi kaydetmek için */
export const meetDugmesi = (href: string, basinca?: () => void) => {
  const a = disari('Yayına gir', href, 'dugme-ana');
  if (basinca) a.addEventListener('click', basinca);
  return a;
};
export const soluk = (metin: string) => h('p', { className: 'soluk' }, metin);
export const cokSatir = (metin: string) => h('p', { className: 'cok-satir' }, metin);
export const baslik = (ad: string) => h('h2', { tabIndex: -1 }, ad);
export const kutu = (...c: Cocuk[]) => h('div', { className: 'kutu' }, ...c);
export const kutuUst = (ad: string, ...sag: Cocuk[]) => h('div', { className: 'kutu-ust' }, baslik(ad), ...sag);
export const islem = (...c: Cocuk[]) => h('div', { className: 'islem' }, ...c);
export const genis = (...c: Cocuk[]) => h('div', { className: 'genis' }, ...c);
export const alan = (ad: string, kutucuk: HTMLElement, not = '') => h('label', { className: 'alan' }, ad, kutucuk, not && h('small', {}, not));
export const girdi = (name: string, type = 'text', ek: Record<string, unknown> = {}) => h('input', { name, type, required: true, maxLength: 80, ...ek });
export const uzunGirdi = (name: string, ek: Record<string, unknown> = {}) => h('textarea', { name, maxLength: 1000, ...ek });
export const secim = (secenek: [string, string][], deger: string, ozellik: Record<string, unknown> = {}) => {
  const s = h('select', ozellik, ...secenek.map(([d, ad]) => h('option', { value: d }, ad)));
  s.value = deger;
  return s;
};
export const form = (dugmeAdi: string, gonder: (al: (k: string) => string, d: FormData) => unknown, ...c: Cocuk[]) => {
  const f: HTMLFormElement = h(
    'form',
    {
      className: 'form-ic',
      /* Yarım kalan formu canlı güncelleme silmesin */
      oninput: () => (f.dataset.kirli = '1'),
      onsubmit: (e: SubmitEvent) => {
        e.preventDefault();
        const d = new FormData(f);
        gonder((k) => String(d.get(k) ?? '').trim(), d);
      },
    },
    ...c,
    genis(h('button', { type: 'submit', className: 'dugme dugme-ana' }, dugmeAdi)),
  );
  return f;
};
export const cipler = (ad: string, secenek: string[], secili: string, sec: (s: string) => void) =>
  h(
    'div',
    { className: 'cipler', role: 'group', ariaLabel: ad },
    ...secenek.map((s) => h('button', { type: 'button', ariaPressed: String(s === secili), onclick: () => sec(s) }, s)),
  );

/* ---------- KİŞİ VE SATIR ---------- */
/* Renk körlüğünde de ayrılan üçlü; yeni ekip gelirse gri kullanılır */
export const ekipRenk = (ekip = '') => ['#016ec4', '#cf000c', '#c77700'][ekipler.indexOf(ekip)] ?? '#6e6e76';
const basHarf = (ad: string) => ad.split(/\s+/).map((k) => k[0] ?? '').join('').slice(0, 2).toLocaleUpperCase('tr');
export const yuz = (u?: Partial<Kunye>) =>
  u ? renkli(h('span', { className: 'yuz', title: u.ad }, basHarf(u.ad ?? '')), ekipRenk(u.ekip)) : h('span', { className: 'yuz yer-var' }, '+');
export const rozet = (ad: string) => h('span', { className: 'rozet' }, ad);
export const ekipRozeti = (ekip: string) => renkli(h('span', { className: 'rozet' }, ekip === kararsiz ? 'Ekip yok' : ekip), ekipRenk(ekip));
export const gunKutu = (t: string) => {
  const d = tarihYap(t);
  return h('span', { className: 'gun-kutu' }, d.toLocaleDateString('tr-TR', { month: 'short' }), h('b', {}, String(d.getDate())));
};
/** Satır: `ac` verilirse sol taraf tıklanır */
export const satir = (ust: string, alt: string, secenek: { ac?: () => void; on?: Node } = {}, ...sag: Cocuk[]) => {
  const ic = [secenek.on, h('span', { className: 'metin' }, h('b', {}, ust), h('span', { className: 'soluk' }, alt))];
  return h(
    'li',
    {},
    secenek.ac ? h('button', { type: 'button', className: 'bilgi', onclick: secenek.ac }, ...ic) : h('div', { className: 'bilgi' }, ...ic),
    sag.some(Boolean) && islem(...sag),
  );
};
export const liste = (satirlar: HTMLElement[], bos: string) => (satirlar.length ? h('ul', { className: 'satirlar' }, ...satirlar) : soluk(bos));
export const bilgiler = (...satirlar: [string, string | false | undefined][]) =>
  h('dl', {}, ...satirlar.filter(([, d]) => d).flatMap(([ad, d]) => [h('dt', {}, ad), h('dd', {}, d as string)]));

/* ---------- TARİH: veritabanında '2027-03-15' biçiminde durur ---------- */
export const tarihYap = (t: string | Date) => (typeof t === 'string' ? new Date(`${t}T12:00`) : t);
export const anahtar = (t: Date) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
export const gun = (n: number) => {
  const t = new Date();
  t.setHours(12, 0, 0, 0);
  t.setDate(t.getDate() + n);
  return t;
};
export const bugun = () => anahtar(new Date());
export const gecti = (t: string) => t < bugun();
type Gunler = { tarih: string; bitis?: string };
/** Çok günlü etkinlik son günü geçince biter */
export const bitti = (e: Gunler) => gecti(e.bitis || e.tarih);
/* Yıl yalnızca bu yıldan farklıysa yazılır */
const yaz = (t: string | Date, ek: Intl.DateTimeFormatOptions) =>
  tarihYap(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(tarihYap(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }), ...ek });
export const gunYaz = (t: string | Date) => yaz(t, { weekday: 'long' });
export const kisaGun = (t: string | Date) => yaz(t, {});
/** '19-20 Aralık' ya da '30 Ocak - 1 Şubat'; tek günlükse 'kisaGun' ile aynı */
export const aralik = ({ tarih, bitis }: Gunler) => {
  if (!bitis || bitis === tarih) return kisaGun(tarih);
  return tarih.slice(0, 7) === bitis.slice(0, 7) ? `${Number(tarih.slice(8))}-${kisaGun(bitis)}` : `${kisaGun(tarih)} - ${kisaGun(bitis)}`;
};
export const kacGun = (t: string) => Math.round((+tarihYap(t) - +gun(0)) / 864e5);
/** Başlamasına 15 dakika kalmış ya da son iki saat içinde başlamış */
export const suAnda = (t: string, saat: string) => {
  const dk = (Date.now() - +new Date(`${t}T${saat}`)) / 6e4;
  return dk > -15 && dk < 120;
};

/* ---------- DOSYA VE BAĞLANTI ---------- */
export const indir = (icerik: string, ad: string, tur: string) => {
  const adres = URL.createObjectURL(new Blob([icerik], { type: tur }));
  h('a', { href: adres, download: ad }).click();
  setTimeout(() => URL.revokeObjectURL(adres), 1000);
};
export const takvimeEkle = (o: { id: string; ad: string; tarih: string; bitis?: string; saat: string; yer: string }) => {
  const temiz = (s: string) => s.replace(/[\\,;]/g, '\\$&').replace(/\n/g, '\\n');
  const bas = `${o.tarih.replace(/-/g, '')}T${o.saat.replace(':', '')}00`;
  const damga = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  /* Çok günlü etkinlik takvimde bütün gün görünür; bitiş günü hariç yazılır */
  const son = tarihYap(o.bitis || o.tarih);
  son.setDate(son.getDate() + 1);
  const duz = (t: string) => t.replace(/-/g, '');
  const zaman = o.bitis
    ? [`DTSTART;VALUE=DATE:${duz(o.tarih)}`, `DTEND;VALUE=DATE:${duz(anahtar(son))}`]
    : [`DTSTART;TZID=Europe/Istanbul:${bas}`, 'DURATION:PT2H'];
  const dosya = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TVT MAKU//Panel//TR', 'BEGIN:VEVENT', `UID:${o.id}@tvt-maku`, `DTSTAMP:${damga}`, ...zaman, `SUMMARY:${temiz(o.ad)}`, `LOCATION:${temiz(o.yer)}`, 'END:VEVENT', 'END:VCALENDAR'];
  indir(dosya.join('\r\n'), 'etkinlik.ics', 'text/calendar');
};
/** Yapıştırılan Meet adresini düzeltir; Meet adresi değilse null döner */
export const meetDuzelt = (s: string) => {
  if (!s.trim()) return '';
  const kod = s.trim().toLowerCase().match(/^(?:(?:https?:\/\/)?meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})(?:[?#/].*)?$/)?.[1];
  return kod ? `https://meet.google.com/${kod}` : null;
};
