/* Etkinlik afişi: seçilen resmi tarayıcıda küçültür, kaydeder ve gösterir.
   Ücretsiz planda dosya deposu olmadığı için afiş veritabanında durur: büyük hâli `afisler` belgesinde,
   listede görünen küçük kapağı etkinliğin kendisinde. */
import { Bytes, doc, getDoc, type WriteBatch } from 'firebase/firestore';
import { db } from './fb';

const enCokBayt = 690_000;
const enCokKapak = 44_000;

const ciz = (resim: ImageBitmap, en: number, boy: number) => {
  const oran = Math.min(1, en / resim.width, boy / resim.height);
  const tuval = document.createElement('canvas');
  tuval.width = Math.round(resim.width * oran);
  tuval.height = Math.round(resim.height * oran);
  const c = tuval.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, tuval.width, tuval.height);
  c.imageSmoothingQuality = 'high';
  c.drawImage(resim, 0, 0, tuval.width, tuval.height);
  return tuval;
};

export interface Afis {
  veri: Uint8Array;
  kapak: string;
}
export const afisHazirla = async (dosya: File): Promise<Afis> => {
  const resim = await createImageBitmap(dosya);
  let veri: Uint8Array | null = null;
  for (let boy = 1500; !veri && boy >= 600; boy -= 300)
    for (const kalite of [0.88, 0.78, 0.66]) {
      const b = await new Promise<Blob | null>((r) => ciz(resim, boy, boy).toBlob(r, 'image/jpeg', kalite));
      if (b && b.size <= enCokBayt) {
        veri = new Uint8Array(await b.arrayBuffer());
        break;
      }
    }
  let kapak = '';
  for (let en = 340; en >= 120; en -= 40) {
    kapak = ciz(resim, en, en * 1.6).toDataURL('image/jpeg', 0.74);
    if (kapak.length <= enCokKapak) break;
  }
  resim.close();
  if (!veri || kapak.length > enCokKapak) throw new Error('Afiş küçültülemedi');
  return { veri, kapak };
};

/** Etkinlikle aynı anda yazılır; null gelirse afiş silinir */
export const afisYaz = (b: WriteBatch, etkinlik: string, a: Afis | null) =>
  a ? b.set(doc(db, 'afisler', etkinlik), { veri: Bytes.fromUint8Array(a.veri) }) : b.delete(doc(db, 'afisler', etkinlik));

/* Açılan afiş bir kez indirilir; panel yeniden çizilince aynı resim kullanılır */
const acilan = new Map<string, HTMLImageElement>();
export const afisResmi = (etkinlik: string, kapak: string, ad: string) => {
  const anahtar = `${etkinlik}|${kapak.length}|${kapak.slice(-80)}`;
  const eski = acilan.get(anahtar);
  if (eski) return eski;
  const resim = Object.assign(new Image(), { src: kapak, alt: `${ad} afişi`, className: 'afis' });
  acilan.set(anahtar, resim);
  getDoc(doc(db, 'afisler', etkinlik)).then((s) => {
    const veri = s.data()?.veri as Bytes | undefined;
    if (veri) resim.src = URL.createObjectURL(new Blob([new Uint8Array(veri.toUint8Array())], { type: 'image/jpeg' }));
  }, console.error);
  return resim;
};
