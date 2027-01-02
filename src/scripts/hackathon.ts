/* Herkese açık hackathon sayfası: giriş yapmayan da görür. Yalnızca `vitrin` ve afiş okunur. */
import { onAuthStateChanged } from 'firebase/auth';
import { collection, getDocs } from 'firebase/firestore';
import { yol } from '../icerik';
import { anlat, bolumu, kalanYazi, kosullar, oduller, program, ustAlan, type Vitrin } from './etkinlik-parca';
import { auth, db } from './fb';
import { aralik, bitti, gecti, gunKutu, gunYaz, h, liste, rozet, satir } from './panel-parca';

const kok = document.querySelector<HTMLElement>('#hackathon')!;
const bos = document.querySelector<HTMLElement>('#hackathon-yok')!;
let hepsi: Vitrin[] = [];
let egitimler: Vitrin[] = [];
let girisli = false;

const git = (ad: string, href: string, sinif = '') => h('a', { className: `dugme ${sinif}`, href }, ad);
const katilma = (e: Vitrin) => {
  if (bitti(e)) return [];
  const acik = !gecti(e.tarih) && !(e.sonBasvuru && gecti(e.sonBasvuru));
  if (girisli) return [git(acik ? 'Başvur' : 'Panelde aç', `${yol('/panel')}#etkinlik/${e.id}`, 'dugme-ana')];
  return [acik && git('Başvurmak için üye ol', yol('/kayit'), 'dugme-ana'), git('Üyeyim, giriş yap', yol('/giris'))];
};
const ciz = () => {
  const secili = hepsi.find((e) => e.id === location.hash.slice(1)) ?? hepsi.find((e) => !bitti(e));
  const digerleri = hepsi.filter((e) => e !== secili);
  const diger = digerleri.length > 0 && bolumu(secili ? 'Diğer hackathonlar' : 'Geçmiş hackathonlar', h('ul', { className: 'hk-diger' }, ...digerleri.map((e) => h('li', {}, h('a', { href: `#${e.id}` }, h('b', {}, e.ad), h('span', {}, `${aralik(e)}${bitti(e) ? ', bitti' : ''}`))))));
  bos.hidden = Boolean(secili);
  if (secili) document.title = `${secili.ad} | TVT MAKÜ`;
  const egitimi = egitimler.filter((x) => x.ust === secili?.id);
  const egitim =
    egitimi.length > 0 &&
    bolumu(
      `Online eğitimler (${egitimi.length})`,
      h(
        'div',
        { className: 'hk-kutu panel-dikey' },
        liste(egitimi.map((x) => satir(x.ad, `${gunYaz(x.tarih)}, ${x.saat}`, { on: gunKutu(x.tarih) }, bitti(x) && rozet('Bitti'), !bitti(x) && girisli && git('Yayına gir', `${yol('/panel')}#etkinlik/${x.id}`, 'dugme-ana'))), ''),
        !girisli && h('p', { className: 'soluk' }, 'Başvuranlar yayına panelinden girer.'),
      ),
    );
  const adimlar =
    secili &&
    !bitti(secili) &&
    bolumu(
      'Nasıl katılırım?',
      h('ol', { className: 'hk-adim' }, ...[['Üye ol', 'E-postanla kaydol, yönetim onaylasın.'], ['Takımını kur', 'Panelden takım kur ya da bir takıma katıl. Takımdaki herkes siteye üye olmalı.'], ['Takımınla başvur', 'Takımı kuran başvuru formunu doldurur. Seçilen takımlar panelden öğrenir.']].map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b)))),
    );
  /* Telefonda altta hep duran kısa yol: Başvur düğmesi aranmasın */
  const ilk = secili && katilma(secili)[0];
  const cubuk = ilk && h('div', { className: 'hk-cubuk' }, h('span', {}, h('b', {}, kalanYazi(secili)[0]), ` ${kalanYazi(secili)[1]}`), ilk);
  kok.replaceChildren(
    ...[secili && ustAlan(secili, 'h1', null, ...katilma(secili)), secili && anlat(secili), egitim, secili && program(secili), secili && oduller(secili), secili && kosullar(secili), adimlar, diger, cubuk].filter((x): x is HTMLElement => Boolean(x)),
  );
};

try {
  const d = await getDocs(collection(db, 'vitrin'));
  /* Önce yaklaşanlar yakından uzağa, sonra bitenler yeniden eskiye */
  const gelen = d.docs.map((x) => ({ ust: '', ...x.data(), id: x.id }) as Vitrin);
  egitimler = gelen.filter((e) => e.ust).sort((a, b) => `${a.tarih}${a.saat}`.localeCompare(`${b.tarih}${b.saat}`));
  hepsi = gelen
    .filter((e) => e.tur === 'Hackathon')
    .sort((a, b) => Number(bitti(a)) - Number(bitti(b)) || (bitti(a) ? b.tarih.localeCompare(a.tarih) : a.tarih.localeCompare(b.tarih)));
  ciz();
  onAuthStateChanged(auth, (u) => {
    if (girisli === Boolean(u)) return;
    girisli = Boolean(u);
    ciz();
  });
  window.addEventListener('hashchange', () => {
    ciz();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
} catch (e) {
  console.error(e);
  kok.replaceChildren(h('p', {}, 'Bilgiler gelmedi. İnternetini kontrol edip sayfayı yenile.'));
}
kok.removeAttribute('aria-busy');
