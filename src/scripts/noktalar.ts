import { yol } from '../icerik';

/* Girişteki nokta grafiği: dağınık veri, düğmeye basıldıkça bir şekle dönüşür. */

type Nokta = { x: number; y: number; hx: number; hy: number; vx: number; vy: number; bekle: number; renk: number };
type Konum = [number, number];

const SEKILLER = [
  { ad: 'tvt', etiket: 'Noktalardan oluşan tvt yazısı' },
  { ad: 'maku', etiket: 'Noktalardan oluşan MAKÜ yazısı' },
  { ad: 'egilim', etiket: 'Zamanla artan bilgiyi gösteren dağılım grafiği' },
] as const;

export async function noktalariBaslat(kutu: HTMLElement) {
  const tuval = kutu.querySelector('canvas');
  const dugme = kutu.querySelector('button');
  const c = tuval?.getContext('2d');
  if (!tuval || !c) return;

  const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
  const maske = new Image();
  maske.src = yol('/tvt.png');
  await Promise.allSettled([maske.decode(), document.fonts.load('800 100px "Gabarito Variable"', 'MAKÜ')]);

  let en = 0;
  let boy = 0;
  let noktalar: Nokta[] = [];
  let renkler: string[] = [];
  let sira = 0;
  let kare = 0;
  let fare: Konum | null = null;

  const adet = () => (en < 420 ? 420 : 720);
  const yaricap = () => (en < 420 ? 2.6 : 3.4);

  /* Zamanla artan, gürültülü bir dağılım */
  const egilim = (): Konum => {
    const t = Math.random();
    const sapma = (Math.random() + Math.random() + Math.random() - 1.5) * 0.3;
    const y = Math.min(0.95, Math.max(0.05, 0.82 - t * 0.64 + sapma));
    return [en * (0.08 + t * 0.84), boy * y];
  };

  /* Bir şeklin içini eşit aralıklı noktalarla doldurur */
  const sekilNoktalari = (ad: string): Konum[] => {
    const n = adet();
    if (ad === 'egilim') return Array.from({ length: n }, egilim);

    const t = document.createElement('canvas');
    t.width = en;
    t.height = boy;
    const g = t.getContext('2d', { willReadFrequently: true })!;
    if (ad === 'tvt' && maske.naturalWidth) {
      const w = Math.min(en * 0.86, boy * 1.35);
      const h = (w * maske.naturalHeight) / maske.naturalWidth;
      g.drawImage(maske, (en - w) / 2, (boy - h) / 2, w, h);
    } else {
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.font = '800 100px "Gabarito Variable", sans-serif';
      const yazi = ad === 'tvt' ? 'tvt' : 'MAKÜ';
      const px = (100 * Math.min(en * 0.86, boy * 1.7)) / g.measureText(yazi).width;
      g.font = `800 ${px}px "Gabarito Variable", sans-serif`;
      g.fillText(yazi, en / 2, boy / 2 + px * 0.34);
    }
    const veri = g.getImageData(0, 0, en, boy).data;
    const dolu = (x: number, y: number) => veri[(Math.floor(y) * en + Math.floor(x)) * 4 + 3] > 130;

    let alan = 0;
    for (let y = 0; y < boy; y += 2) for (let x = 0; x < en; x += 2) if (dolu(x, y)) alan += 4;
    const adim = Math.sqrt(alan / n);
    const sonuc: Konum[] = [];
    for (let y = adim / 2; y < boy; y += adim) for (let x = adim / 2; x < en; x += adim) if (dolu(x, y)) sonuc.push([x, y]);
    return sonuc;
  };

  const hedefle = (ad: string) => {
    const hedefler = sekilNoktalari(ad).sort(() => Math.random() - 0.5);
    noktalar.forEach((p, i) => {
      const [x, y] = hedefler[i % hedefler.length] ?? [p.x, p.y];
      p.hx = x;
      p.hy = y;
      p.bekle = Math.random() * 26;
      if (azHareket.matches) {
        p.x = x;
        p.y = y;
      }
    });
    tuval.setAttribute('aria-label', SEKILLER[sira].etiket);
    calistir();
  };

  const ciz = () => {
    c.clearRect(0, 0, en, boy);
    const r = yaricap();
    renkler.forEach((renk, k) => {
      c.fillStyle = renk;
      c.beginPath();
      for (const p of noktalar) {
        if (p.renk !== k) continue;
        c.moveTo(p.x + r, p.y);
        c.arc(p.x, p.y, r, 0, Math.PI * 2);
      }
      c.fill();
    });
  };

  const ADIM = 1000 / 60;
  let sonZaman = 0;
  let birikenSure = 0;

  /* Hız ekranın yenileme hızına değil, geçen süreye bağlı */
  const dongu = (simdi: number) => {
    birikenSure += Math.min(simdi - (sonZaman || simdi - ADIM), 400);
    sonZaman = simdi;
    let hareketli = true;
    while (birikenSure >= ADIM && hareketli) {
      hareketli = ilerlet();
      birikenSure -= ADIM;
    }
    ciz();
    if (hareketli) kare = requestAnimationFrame(dongu);
    else kare = sonZaman = birikenSure = 0;
  };

  const ilerlet = () => {
    let hareketli = false;
    for (const p of noktalar) {
      if (p.bekle > 0) {
        p.bekle--;
        hareketli = true;
        continue;
      }
      p.vx += (p.hx - p.x) * 0.022;
      p.vy += (p.hy - p.y) * 0.022;
      if (fare) {
        const dx = p.x - fare[0];
        const dy = p.y - fare[1];
        const uzaklik = Math.hypot(dx, dy);
        if (uzaklik < 58 && uzaklik > 0.1) {
          const itme = ((58 - uzaklik) / 58) * 1.5;
          p.vx += (dx / uzaklik) * itme;
          p.vy += (dy / uzaklik) * itme;
        }
      }
      p.vx *= 0.84;
      p.vy *= 0.84;
      p.x += p.vx;
      p.y += p.vy;
      if (Math.abs(p.vx) + Math.abs(p.vy) > 0.03 || Math.abs(p.hx - p.x) + Math.abs(p.hy - p.y) > 0.3) hareketli = true;
    }
    return hareketli;
  };

  const calistir = () => {
    if (azHareket.matches) ciz();
    else if (!kare) kare = requestAnimationFrame(dongu);
  };

  const renkleriAl = () => {
    const s = getComputedStyle(kutu);
    renkler = ['--n1', '--n2', '--n3'].map((ad) => s.getPropertyValue(ad).trim());
  };

  const boyutla = () => {
    const kutuBoyu = tuval.getBoundingClientRect();
    const yeniEn = Math.round(kutuBoyu.width);
    const yeniBoy = Math.round(kutuBoyu.height);
    if (!yeniEn || !yeniBoy) return;
    renkleriAl();
    if (yeniEn === en && yeniBoy === boy) return ciz();
    en = yeniEn;
    boy = yeniBoy;
    const oran = Math.min(devicePixelRatio || 1, 2);
    tuval.width = en * oran;
    tuval.height = boy * oran;
    c.setTransform(oran, 0, 0, oran, 0, 0);
    noktalar = Array.from({ length: adet() }, () => {
      const [x, y] = egilim();
      const z = Math.random();
      return { x, y, hx: x, hy: y, vx: 0, vy: 0, bekle: 0, renk: z < 0.7 ? 0 : z < 0.92 ? 1 : 2 };
    });
    hedefle(SEKILLER[sira].ad);
  };

  boyutla();
  new ResizeObserver(boyutla).observe(tuval);
  new MutationObserver(() => requestAnimationFrame(boyutla)).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-tema', 'data-gorunum'],
  });

  tuval.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    fare = [e.offsetX, e.offsetY];
    calistir();
  });
  tuval.addEventListener('pointerleave', () => {
    fare = null;
    calistir();
  });
  dugme?.addEventListener('click', () => {
    if (!en) return;
    sira = (sira + 1) % SEKILLER.length;
    hedefle(SEKILLER[sira].ad);
  });
}
