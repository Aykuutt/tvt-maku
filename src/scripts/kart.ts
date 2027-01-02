/* Üye kartını doldurur ve adın harflerinden grafiğini çizer */
export interface KartBilgi {
  ad?: string;
  bolum?: string;
  sinif?: string;
  ekip?: string;
  rol?: string;
  /** Yanan sütun sayısı; verilmezse hepsi yanar */
  yanan?: number;
}

export const sinifYaz = (s = '') => (/^\d$/.test(s) ? `${s}. sınıf` : s);

/* Her harf bir sütun: alfabedeki yeri sütunun boyunu belirler */
const harfler = 'abcçdefgğhıijklmnoöprsştuüvyzqwx';

export const grafikCiz = (desen: Element, ad: string, yanan = Infinity) => {
  const dizi = [...(ad || 'tvt makü topluluk').toLocaleLowerCase('tr')].filter((h) => harfler.includes(h)).slice(0, 14);
  const bas = (280 - dizi.length * 20) / 2 + 10;
  desen.replaceChildren(
    ...dizi.flatMap((h, x) => {
      const boy = 1 + Math.round((harfler.indexOf(h) / (harfler.length - 1)) * 7);
      return Array.from({ length: 8 }, (_, y) => {
        const n = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        n.setAttribute('cx', String(bas + x * 20));
        n.setAttribute('cy', String(150 - y * 20));
        n.setAttribute('r', y < boy ? '6' : '2');
        n.setAttribute('class', y >= boy ? 'bos-nokta' : x >= yanan ? 'sonuk' : y === boy - 1 ? 'tepe' : 'dolu');
        return n;
      });
    }),
  );
};

export const kartDoldur = (kok: ParentNode, b: KartBilgi) => {
  const yaz = (k: string, deger: string) => (kok.querySelector(`[data-k="${k}"]`)!.textContent = deger);
  yaz('ad', b.ad || 'Adın soyadın');
  yaz('bolum', [b.bolum, sinifYaz(b.sinif)].filter(Boolean).join(', ') || 'Bölümün');
  yaz('ekip', b.ekip || 'Ekibin');
  yaz('rol', b.rol || 'Üye adayı');
  grafikCiz(kok.querySelector('.desen')!, b.ad ?? '', b.yanan);
};
