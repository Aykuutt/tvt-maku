/* Etkinlik sayfasının parçaları: paneldeki sayfa ve herkese açık hackathon sayfası aynı parçaları kullanır. */
import { afisResmi } from './afis';
import { grafikCiz } from './kart';
import { aralik, bitti, cokSatir, gecti, gunYaz, h, kacGun, kisaGun, svg, type Cocuk } from './panel-parca';
import type { Etkinlik } from './veri';

/** Herkese açık bilgiler: Meet adresi, kayıtlılar ve üye adları burada yok */
export type Vitrin = Omit<Etkinlik, 'meet' | 'form' | 'sayi' | 'gelen' | 'yoklama' | 'eklendi' | 'ekleyen'>;

export const nerede = (e: Vitrin) => (e.online ? 'Online, Google Meet' : e.yer || 'Yer duyurulacak');
export const satirlari = (metin: string) => metin.split('\n').map((s) => s.trim()).filter(Boolean);
const desenCiz = (ad: string) => {
  const d = svg('svg', { viewBox: '0 0 280 160', class: 'desen', 'aria-hidden': 'true' });
  grafikCiz(d, ad);
  return d;
};
/** Afişi olmayan etkinlik, adının grafiğiyle görünür */
export const kapak = (e: Vitrin) => (e.kapak ? h('img', { src: e.kapak, alt: '' }) : h('span', { className: 'afis-yok' }, desenCiz(e.ad)));
export const kalanYazi = (e: Vitrin): [string, string] => {
  if (bitti(e)) return ['Bitti', aralik(e)];
  const n = kacGun(e.tarih);
  return n > 0 ? [String(n), 'gün kaldı'] : n === 0 ? ['Bugün', `saat ${e.saat}`] : ['Sürüyor', aralik(e)];
};

/* Telefonda sayfa uzamasın: ilk açıklama dışındaki bölümler kapalı gelir, başlığına dokununca açılır. Seçim, sayfa yeniden çizilince korunur. */
const dar = matchMedia('(max-width: 600px)'); // panel.css'teki telefon sınırıyla aynı
const acik = new Map<string, boolean>();
const nedir = 'Bu hackathon ne?';
const acikMi = (ana: string) => !dar.matches || (acik.get(ana) ?? (ana === nedir || ana === 'Ne yapacağız?'));
/* Pencere büyüyünce hepsi açılır, telefon boyuna inince yeniden kapanır */
dar.addEventListener('change', () =>
  document.querySelectorAll<HTMLDetailsElement>('.hk-bolum').forEach((b) => (b.open = acikMi(b.dataset.ad!))),
);
export const bolumu = (ad: string, ...c: Cocuk[]): HTMLElement => {
  const ana = ad.replace(/ \(.*/, '');
  const b: HTMLDetailsElement = h(
    'details',
    { className: 'hk-bolum', open: acikMi(ana) },
    h('summary', { onclick: (o: Event) => (dar.matches ? acik.set(ana, !b.open) : o.preventDefault()) }, h('h3', { className: 'etiket' }, ad)),
    h('div', { className: 'hk-ic' }, ...c),
  );
  b.dataset.ad = ana;
  return b;
};
export const bolumeIn = (b: HTMLElement | null) => {
  if (!(b instanceof HTMLDetailsElement)) return;
  if (!b.open) b.querySelector('summary')!.click();
  b.scrollIntoView();
};

/** Büyük üst alan: adı, tarihi, son başvurusu ve afişi bir bakışta görünür */
export const ustAlan = (e: Vitrin, baslikAdi: 'h1' | 'h2', afiseBas: (() => void) | null, ...dugmeler: Cocuk[]) => {
  const [kalan, kalanAlt] = kalanYazi(e);
  const resim = e.kapak ? afisResmi(e.id, e.kapak, e.ad) : kapak(e);
  const son = !e.sonBasvuru ? '' : gecti(e.sonBasvuru) ? `Başvurular kapandı: ${kisaGun(e.sonBasvuru)}` : `Son başvuru: ${gunYaz(e.sonBasvuru)}`;
  return h(
    'div',
    { className: 'hk-ust' },
    h(
      'div',
      { className: 'hk-yazi' },
      h('p', { className: 'etiket' }, e.online ? `${e.tur}, online` : e.tur),
      h(baslikAdi, { tabIndex: -1 }, e.ad),
      e.altBaslik && h('p', { className: 'hk-konu' }, e.altBaslik),
      h('p', { className: 'hk-tarih' }, aralik(e)),
      h('p', { className: 'hk-saat' }, e.bitis ? `${gunYaz(e.tarih)} ${e.saat} → ${gunYaz(e.bitis)}` : `${gunYaz(e.tarih)}, saat ${e.saat}`),
      h('p', { className: 'hk-saat' }, nerede(e)),
      son && !bitti(e) && h('p', { className: 'hk-son' }, son),
      h('div', { className: 'islem' }, ...dugmeler),
    ),
    h(
      'div',
      { className: 'hk-sag' },
      afiseBas && e.kapak ? h('button', { type: 'button', className: 'hk-afis', ariaLabel: 'Afişi büyüt', onclick: afiseBas }, resim) : h('div', { className: 'hk-afis' }, resim),
      h('p', { className: 'hk-kalan' }, h('b', {}, kalan), ` ${kalanAlt}`),
    ),
  );
};

export const anlat = (e: Vitrin) =>
  e.aciklama || e.tur === 'Hackathon'
    ? bolumu(
        e.tur === 'Hackathon' ? nedir : 'Ne yapacağız?',
        h(
          'div',
          { className: 'hk-kutu hk-nedir' },
          e.aciklama && cokSatir(e.aciklama),
          e.tur === 'Hackathon' && h('p', { className: 'soluk' }, 'Hackathon, takımların belirli bir sürede bir fikri çalışan bir projeye çevirip sunduğu yarışmadır.'),
        ),
      )
    : null;

/** Saatsiz satır gün başlığıdır, altındakiler o günün programı olur */
export const program = (e: Vitrin) => {
  const gunler: { ad: string; isler: [string, string][] }[] = [];
  satirlari(e.program).forEach((s) => {
    const [, saat, is] = s.match(/^(\d{1,2}[:.]\d{2})\s*[-–:]?\s*(.+)$/) ?? [];
    if (!saat) gunler.push({ ad: s, isler: [] });
    else {
      if (!gunler.length) gunler.push({ ad: gunYaz(e.tarih), isler: [] });
      gunler.at(-1)!.isler.push([saat, is]);
    }
  });
  if (!gunler.length) return null;
  return bolumu(
    'Program',
    h(
      'div',
      { className: 'gunler' },
      ...gunler.map((g) => h('div', { className: 'hk-gun' }, h('h4', {}, g.ad), h('ol', { className: 'program' }, ...g.isler.map(([saat, is]) => h('li', {}, h('b', {}, saat), h('span', {}, is)))))),
    ),
  );
};
const maddeler = (m: string[]) => h('ul', { className: 'kosullar' }, ...m.map((k) => h('li', {}, k.replace(/^[-•*]\s*/, ''))));
/** İlk üç ödül yan yana, kalanı altında */
export const oduller = (e: Vitrin) => {
  const hepsi = satirlari(e.odul).map((s) => s.replace(/^\d+\s*[.)]\s+/, ''));
  if (!hepsi.length) return null;
  if (hepsi.length === 1) return bolumu('Ödül', h('p', { className: 'hk-kutu tek-odul' }, hepsi[0]));
  return bolumu('Ödüller', h('ol', { className: 'hk-odul' }, ...hepsi.slice(0, 3).map((o, i) => h('li', {}, h('b', {}, `${i + 1}.`), h('span', {}, o)))), hepsi.length > 3 && h('div', { className: 'hk-kutu' }, maddeler(hepsi.slice(3))));
};
export const kosullar = (e: Vitrin) => {
  const m = satirlari(e.kosullar);
  if (e.takim) m.unshift(`Takımlar: ${e.takim}`);
  return m.length ? bolumu('Katılım koşulları', h('div', { className: 'hk-kutu' }, maddeler(m))) : null;
};
