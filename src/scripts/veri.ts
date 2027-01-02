/* Panelin bilgileri: Firestore'u canlı dinler, değişiklikleri yazar.
   Buradaki yetki listesi yalnızca ekranda neyin görüneceğini belirler; asıl koruma firestore.rules dosyasında. */
import {
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
} from 'firebase/firestore';
import { ekipSecenekleri } from '../icerik';
import { afisYaz, type Afis } from './afis';
import { auth, db } from './fb';

export type Rol = 'baskan' | 'yardimci' | 'lider' | 'uye';
export type Is = 'basvuru' | 'uyeler' | 'rol' | 'ekip' | 'etkinlik' | 'toplanti' | 'duyuru' | 'yoklama' | 'grafik' | 'ilanSil';

/** Başkalarının da gördüğü kısa bilgi */
export interface Kunye {
  ad: string;
  bolum: string;
  sinif: string;
  ekip: string;
}
export interface Uye extends Kunye {
  id: string;
  rol: Rol;
  onayli: boolean;
  dogrulandi: boolean;
  tarih: Date;
  /** Bildirimlere en son baktığı an */
  okundu: Date;
}
export interface EtkinlikBilgi {
  tur: string;
  ad: string;
  aciklama: string;
  /** '2027-03-15' */
  tarih: string;
  saat: string;
  yer: string;
  /** 0: sınır yok */
  kontenjan: number;
  online: boolean;
  meet: string;
  odul: string;
  takim: string;
  sonBasvuru: string;
  baglanti: string;
  /** Her satır bir program maddesi */
  program: string;
  altBaslik: string;
  /** Birden çok gün sürüyorsa son günü, yoksa boş */
  bitis: string;
  /** Her satır bir koşul */
  kosullar: string;
  /** Afişin listede görünen küçük hâli (data: adresi) */
  kapak: string;
  /** Takımların başvurduğu Google Forms adresi (yalnızca hackathon); dışarıya gösterilmez */
  form: string;
  /** Bir hackathonun hazırlık eğitimiyse o hackathonun belge adı, değilse boş */
  ust: string;
}
export interface Etkinlik extends EtkinlikBilgi {
  id: string;
  sayi: number;
  gelen: number;
  yoklama: boolean;
  eklendi?: Date;
  ekleyen?: string;
}
export interface Katilim {
  etkinlik: string;
  uid: string;
  ad: string;
  bolum: string;
  sinif: string;
  geldi: boolean;
}
export interface ToplantiBilgi {
  ekip: string;
  konu: string;
  tarih: string;
  saat: string;
  meet: string;
}
export type Toplanti = ToplantiBilgi & { id: string; eklendi?: Date; ekleyen?: string };
export interface Duyuru {
  id: string;
  baslik: string;
  metin: string;
  tarih: Date;
  /** Etkinliğin belge adı; herkese yazıldıysa boş */
  etkinlik: string;
  onemli: boolean;
  ekleyen?: string;
}
export interface IlanBilgi {
  yarisma: string;
  tarih: string;
  metin: string;
  aranan: string[];
  kisi: number;
  /** Paneldeki etkinliğin belge adı; başka bir yarışmaysa boş */
  etkinlik: string;
  takimAdi: string;
}
/** Hackathon başvurusu: takımı kuran başvurur, yönetim seçer */
export type TakimDurumu = '' | 'basvurdu' | 'secildi' | 'secilmedi';
export interface Ilan extends IlanBilgi {
  durum: TakimDurumu;
  durumZamani?: Timestamp;
  id: string;
  sahip: string;
  uyeler: string[];
  kisiler: Record<string, Kunye & { katildi?: Timestamp }>;
}
export interface Istek extends Kunye {
  ilan: string;
  uid: string;
  sahip: string;
  tarih: Date;
}
export type Durum = 'yukleniyor' | 'girissiz' | 'dogrulanmamis' | 'basvurusuz' | 'bekliyor' | 'uye' | 'hata';

export const rolAdi: Record<Rol, string> = {
  baskan: 'Başkan',
  yardimci: 'Başkan yardımcısı',
  lider: 'Ekip lideri',
  uye: 'Üye',
};
export const yetki: Record<Rol, Is[]> = {
  baskan: ['basvuru', 'uyeler', 'rol', 'etkinlik', 'toplanti', 'duyuru', 'yoklama', 'grafik', 'ilanSil'],
  yardimci: ['basvuru', 'uyeler', 'etkinlik', 'toplanti', 'duyuru', 'yoklama', 'grafik', 'ilanSil'],
  lider: ['ekip', 'toplanti', 'yoklama'],
  uye: [],
};
export const ekipler = ekipSecenekleri.map((e) => e.ad);
export const kararsiz = 'Kararsızım';
export const beceriler = ['Kod', 'Veri', 'Tasarım', 'Sunum'];
export const turler = ['Buluşma', 'Atölye', 'Seminer', 'Hackathon', 'Gezi'];

/* ---------- OKUMA ---------- */
export const v = {
  durum: 'yukleniyor' as Durum,
  ben: null as Uye | null,
  uyeler: [] as Uye[],
  etkinlikler: [] as Etkinlik[],
  katilimim: new Map<string, Katilim>(),
  toplantilar: [] as Toplanti[],
  duyurular: [] as Duyuru[],
  ilanlar: [] as Ilan[],
  istekler: [] as Istek[],
  ekipOzeti: {} as Record<string, { lider: string; sayi: number }>,
};

const gunKodu = (fark: number) => {
  const t = new Date();
  t.setDate(t.getDate() + fark);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
const kol = (ad: string) => collection(db, ad);
const gune = (t: unknown) => (t instanceof Timestamp ? t.toDate() : undefined);
const uyeYap = (id: string, d: DocumentData): Uye => {
  const tarih = gune(d.tarih) ?? new Date();
  return { ...(d as Uye), id, tarih, okundu: gune(d.okundu) ?? tarih };
};
/* Yeni alanlar eklenmeden önce açılmış kayıtlarda boş değer kullanılır */
const etkinlikYap = (d: DocumentData) => ({ altBaslik: '', bitis: '', kosullar: '', kapak: '', ust: '', form: '', ...d, eklendi: gune(d.eklendi) }) as Etkinlik;
const istekYap = (d: DocumentData) => ({ ...d, tarih: gune(d.tarih) ?? new Date(0) }) as Istek;

let kapatilacak: (() => void)[] = [];
let beniBirak = () => {};
let degisince = () => {};
let imza = '';

const hepsiniBirak = () => {
  kapatilacak.forEach((f) => f());
  kapatilacak = [];
  imza = '';
  Object.assign(v, { uyeler: [], etkinlikler: [], katilimim: new Map(), toplantilar: [], duyurular: [], ilanlar: [], istekler: [], ekipOzeti: {} });
};

/** Sunucu onaylamadan ekranı değiştirmez: yanlış yoklama kodu bir an bile "geldi" görünmez. */
const dinle = (q: Query, al: (d: (DocumentData & { id: string })[]) => void) =>
  new Promise<void>((tamam) => {
    kapatilacak.push(
      onSnapshot(
        q,
        { includeMetadataChanges: true },
        (s) => {
          if (s.metadata.hasPendingWrites) return;
          al(s.docs.map((d) => ({ ...d.data(), id: d.id })));
          tamam();
          if (v.durum === 'uye') degisince();
        },
        (e) => {
          console.error(e);
          tamam();
        },
      ),
    );
  });

const uyeOlarakBasla = async (ben: Uye) => {
  const yonetim = yetki[ben.rol].includes('uyeler');
  const benim = imza;
  let gelenIstek: Istek[] = [];
  let gidenIstek: Istek[] = [];
  const istekleriYaz = () => (v.istekler = [...gidenIstek, ...gelenIstek]);
  const toplantiAl = (d: DocumentData[]) =>
    (v.toplantilar = d
      .map((t) => ({ ...t, eklendi: gune(t.eklendi) }) as Toplanti)
      .filter((t) => t.tarih >= gunKodu(-30))
      .sort((a, b) => `${a.tarih}${a.saat}`.localeCompare(`${b.tarih}${b.saat}`)));

  const isler = [
    dinle(query(kol('etkinlikler'), where('tarih', '>=', gunKodu(-365)), orderBy('tarih')), (d) => {
      v.etkinlikler = d.map(etkinlikYap).sort((a, b) => `${a.tarih}${a.saat}`.localeCompare(`${b.tarih}${b.saat}`));
    }),
    dinle(query(kol('katilim'), where('uid', '==', ben.id)), (d) => {
      v.katilimim = new Map((d as unknown as Katilim[]).map((k) => [k.etkinlik, k]));
    }),
    dinle(query(kol('duyurular'), orderBy('tarih', 'desc'), limit(60)), (d) => {
      v.duyurular = d.map((x) => ({ etkinlik: '', onemli: false, ...x, tarih: x.tarih.toDate() }) as unknown as Duyuru);
    }),
    /* Biten hackathonun takımları sayfasında bir süre daha görünür */
    dinle(query(kol('ilanlar'), where('tarih', '>=', gunKodu(-60)), orderBy('tarih')), (d) => {
      v.ilanlar = d.map((x) => ({ etkinlik: '', takimAdi: '', durum: '', ...x }) as unknown as Ilan);
    }),
    dinle(query(kol('istekler'), where('uid', '==', ben.id)), (d) => {
      gidenIstek = d.map(istekYap);
      istekleriYaz();
    }),
    dinle(query(kol('istekler'), where('sahip', '==', ben.id)), (d) => {
      gelenIstek = d.map(istekYap);
      istekleriYaz();
    }),
    yonetim
      ? dinle(query(kol('toplantilar'), where('tarih', '>=', gunKodu(-30))), toplantiAl)
      : dinle(query(kol('toplantilar'), where('ekip', 'in', ['Herkes', ben.ekip, ...(ben.rol === 'lider' ? ['Yönetim'] : [])])), toplantiAl),
    dinle(query(kol('topluluk')), (d) => {
      const { id: _, ...ozet } = d.find((x) => x.id === 'ekipler') ?? { id: '' };
      v.ekipOzeti = ozet as typeof v.ekipOzeti;
    }),
  ];
  const uyeAl = (d: (DocumentData & { id: string })[]) => {
    v.uyeler = d.map((x) => uyeYap(x.id, x)).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  };
  if (yonetim) isler.push(dinle(query(kol('uyeler')), (d) => { uyeAl(d); if (v.durum === 'uye') ozetiYaz(); }));
  else if (ben.rol === 'lider') isler.push(dinle(query(kol('uyeler'), where('ekip', '==', ben.ekip), where('onayli', '==', true)), uyeAl));

  await Promise.all(isler);
  if (benim !== imza) return;
  v.durum = 'uye';
  if (yonetim) {
    ozetiYaz();
    vitriniTamamla().catch(console.error);
  }
  degisince();
};

/** Üyeler tam listeyi göremez; lider adı ve kişi sayısını yönetimin paneli bu kısa özete yazar. */
const ozetiYaz = () => {
  const yeni: typeof v.ekipOzeti = {};
  ekipler.forEach((ekip) => {
    const k = v.uyeler.filter((u) => u.onayli && u.ekip === ekip);
    yeni[ekip] = { lider: k.find((u) => u.rol === 'lider')?.ad ?? '', sayi: k.length };
  });
  const ayni = Object.keys(v.ekipOzeti).length === ekipler.length && ekipler.every((e) => v.ekipOzeti[e]?.lider === yeni[e].lider && v.ekipOzeti[e]?.sayi === yeni[e].sayi);
  if (!ayni) setDoc(doc(db, 'topluluk/ekipler'), yeni).catch(console.error);
};

const kisiyiIzle = (u: User) => {
  beniBirak = onSnapshot(
    doc(db, 'uyeler', u.uid),
    { includeMetadataChanges: true },
    (s) => {
      if (s.metadata.hasPendingWrites || (!s.exists() && s.metadata.fromCache)) return;
      if (!s.exists()) {
        hepsiniBirak();
        v.ben = null;
        v.durum = 'basvurusuz';
        return degisince();
      }
      v.ben = uyeYap(s.id, s.data());
      if (!v.ben.dogrulandi) updateDoc(s.ref, { dogrulandi: true }).catch(console.error);
      if (!v.ben.onayli) {
        hepsiniBirak();
        v.durum = 'bekliyor';
        return degisince();
      }
      /* Yetki ya da ekip değişince görebileceği bilgiler de değişir: baştan dinle */
      const yeni = `${v.ben.id}|${v.ben.rol}|${v.ben.ekip}`;
      if (yeni === imza) return v.durum === 'uye' ? degisince() : undefined;
      hepsiniBirak();
      imza = yeni;
      v.durum = 'yukleniyor';
      uyeOlarakBasla(v.ben);
    },
    (e) => {
      console.error(e);
      v.durum = 'hata';
      degisince();
    },
  );
};

const girisDegisti = async (u: User | null) => {
  beniBirak();
  hepsiniBirak();
  v.ben = null;
  if (!u) v.durum = 'girissiz';
  else {
    if (!u.emailVerified) await u.reload().catch(() => {});
    v.durum = u.emailVerified ? 'yukleniyor' : 'dogrulanmamis';
    if (u.emailVerified) {
      const jeton = await u.getIdTokenResult();
      if (!jeton.claims.email_verified) await u.getIdToken(true);
      return kisiyiIzle(u);
    }
  }
  degisince();
};
export const basla = (f: () => void) => {
  degisince = f;
  onAuthStateChanged(auth, girisDegisti);
};
/** E-postasını doğrulayıp dönen kişi için */
export const yenidenBak = () => girisDegisti(auth.currentUser);

/** Etkinliğe kayıtlı mıyım? Hackathonda takımı başvuran da sayılır. */
export const katildigim = (id: string) =>
  v.katilimim.has(id) || v.ilanlar.some((i) => i.etkinlik === id && Boolean(i.durum) && i.uyeler.includes(v.ben!.id));

/** Yoklamayı yöneten kişinin açık penceresi: kayıtlılar ve kod */
export const yoklamaIzle = (etkinlik: string, al: (k: Katilim[], kod: string) => void) => {
  let kisiler: Katilim[] = [];
  let kod = '';
  const birak = [
    onSnapshot(query(kol('katilim'), where('etkinlik', '==', etkinlik)), (s) => {
      kisiler = s.docs.map((d) => d.data() as Katilim).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
      al(kisiler, kod);
    }, console.error),
    onSnapshot(doc(db, 'kodlar', etkinlik), (s) => {
      kod = s.data()?.kod ?? '';
      al(kisiler, kod);
    }, console.error),
  ];
  return () => birak.forEach((f) => f());
};
export const gecmisi = async (uid: string) =>
  (await getDocs(query(kol('katilim'), where('uid', '==', uid)))).docs.map((d) => d.data() as Katilim).filter((k) => k.geldi);
export const butunGelenler = async () =>
  (await getDocs(query(kol('katilim'), where('geldi', '==', true)))).docs.map((d) => d.data() as Katilim);

/* ---------- YAZMA ---------- */
const kunyem = (): Kunye => {
  const { ad, bolum, sinif, ekip } = v.ben!;
  return { ad, bolum, sinif, ekip };
};
const toplu = (...isler: ((b: ReturnType<typeof writeBatch>) => void)[]) => {
  const b = writeBatch(db);
  isler.forEach((f) => f(b));
  return b.commit();
};
const katilimYolu = (e: string, uid: string) => doc(db, 'katilim', `${e}_${uid}`);
const etkinlikYolu = (e: string) => doc(db, 'etkinlikler', e);

const katilimYaz = (e: Etkinlik, geldi: boolean, kod: string) => {
  const { ad, bolum, sinif, id: uid } = v.ben!;
  return toplu(
    (b) => b.set(katilimYolu(e.id, uid), { etkinlik: e.id, uid, ad, bolum, sinif, geldi, kod, tarih: serverTimestamp() }),
    (b) => b.update(etkinlikYolu(e.id), geldi ? { sayi: increment(1), gelen: increment(1) } : { sayi: increment(1) }),
  );
};
export const katil = (e: Etkinlik) => katilimYaz(e, false, '');
export const vazgec = (e: Etkinlik) =>
  toplu(
    (b) => b.delete(katilimYolu(e.id, v.ben!.id)),
    (b) => b.update(etkinlikYolu(e.id), { sayi: increment(-1) }),
  );
export const kodGir = (e: Etkinlik, kod: string) =>
  v.katilimim.has(e.id)
    ? toplu(
        (b) => b.update(katilimYolu(e.id, v.ben!.id), { geldi: true, kod }),
        (b) => b.update(etkinlikYolu(e.id), { gelen: increment(1) }),
      )
    : katilimYaz(e, true, kod);
export const geldiYap = (k: Katilim, geldi: boolean) =>
  toplu(
    (b) => b.update(katilimYolu(k.etkinlik, k.uid), { geldi }),
    (b) => b.update(etkinlikYolu(k.etkinlik), { gelen: increment(geldi ? 1 : -1) }),
  );
export const yoklamaAc = (e: Etkinlik) => {
  const kod = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
  return toplu(
    (b) => b.set(doc(db, 'kodlar', e.id), { kod }),
    (b) => b.update(etkinlikYolu(e.id), { yoklama: true }),
  );
};
export const yoklamaBitir = (e: Etkinlik) =>
  toplu(
    (b) => b.update(etkinlikYolu(e.id), { yoklama: false }),
    (b) => b.delete(doc(db, 'kodlar', e.id)),
  );

const ekleyenBilgi = () => ({ eklendi: serverTimestamp(), ekleyen: v.ben!.id });
const vitrinYolu = (e: string) => doc(db, 'vitrin', e);
/** Hackathonun herkese açık kopyası: Meet adresi ve başvuru formu bilerek dışarıda bırakılır */
const vitrinBilgi = ({ tur, ad, aciklama, tarih, saat, yer, kontenjan, online, odul, takim, sonBasvuru, baglanti, program, altBaslik, bitis, kosullar, kapak, ust }: EtkinlikBilgi) => ({
  tur, ad, aciklama, tarih, saat, yer, kontenjan, online, odul, takim, sonBasvuru, baglanti, program, altBaslik, bitis, kosullar, kapak, ust,
});
const herkeseAcik = (e: EtkinlikBilgi) => e.tur === 'Hackathon' || Boolean(e.ust);
/** Herkese açık sayfa yokken eklenmiş hackathonları da oraya koyar */
const vitriniTamamla = async () => {
  const olan = new Set((await getDocs(kol('vitrin'))).docs.map((d) => d.id));
  for (const e of v.etkinlikler) if (herkeseAcik(e) && !olan.has(e.id)) {
      const acik = vitrinBilgi(e);
      /* Eski kayıtta eksik alan varsa önce o tamamlanır, yoksa kural iki kopyayı eşit saymaz */
      await toplu(
        (b) => b.update(etkinlikYolu(e.id), { ...acik, form: e.form }),
        (b) => b.set(vitrinYolu(e.id), acik),
      );
    }
};
/** `afis`: yeni afiş, null: afişi kaldır, undefined: afişe dokunma */
export const etkinlikKaydet = (bilgi: EtkinlikBilgi, afis: Afis | null | undefined, id?: string) => {
  const yer = id ? etkinlikYolu(id) : doc(kol('etkinlikler'));
  return toplu(
    (b) => (id ? b.update(yer, { ...bilgi }) : b.set(yer, { ...bilgi, sayi: 0, gelen: 0, yoklama: false, ...ekleyenBilgi() })),
    (b) => (herkeseAcik(bilgi) ? b.set(vitrinYolu(yer.id), vitrinBilgi(bilgi)) : id && b.delete(vitrinYolu(id))),
    (b) => afis !== undefined && (id || afis) && afisYaz(b, yer.id, afis),
  );
};
export const etkinlikSil = async (e: Etkinlik) => {
  const kayitlar = (await getDocs(query(kol('katilim'), where('etkinlik', '==', e.id)))).docs;
  for (let i = 0; i < kayitlar.length; i += 400) await toplu((b) => kayitlar.slice(i, i + 400).forEach((d) => b.delete(d.ref)));
  const duyurular = (await getDocs(query(kol('duyurular'), where('etkinlik', '==', e.id)))).docs;
  await toplu(
    (b) => duyurular.slice(0, 400).forEach((d) => b.delete(d.ref)),
    (b) => afisYaz(b, e.id, null),
    (b) => b.delete(vitrinYolu(e.id)),
    /* Hackathon silinince hazırlık eğitimleri sıradan etkinlik olarak kalır */
    (b) =>
      v.etkinlikler.filter((x) => x.ust === e.id).forEach((x) => {
        b.update(etkinlikYolu(x.id), { ust: '' });
        b.delete(vitrinYolu(x.id));
      }),
    (b) => b.delete(doc(db, 'kodlar', e.id)),
    (b) => b.delete(etkinlikYolu(e.id)),
  );
};

export const toplantiKaydet = (bilgi: ToplantiBilgi, id?: string) =>
  id ? updateDoc(doc(db, 'toplantilar', id), { ...bilgi }) : addDoc(kol('toplantilar'), { ...bilgi, ...ekleyenBilgi() });
export const toplantiSil = (t: Toplanti) => deleteDoc(doc(db, 'toplantilar', t.id));
export const duyuruYayinla = (bilgi: Pick<Duyuru, 'baslik' | 'metin' | 'etkinlik' | 'onemli'>) =>
  addDoc(kol('duyurular'), { ...bilgi, ekleyen: v.ben!.id, tarih: serverTimestamp() });
export const okunduYap = () => updateDoc(doc(db, 'uyeler', v.ben!.id), { okundu: serverTimestamp() });
export const duyuruSil = (d: Duyuru) => deleteDoc(doc(db, 'duyurular', d.id));

export const ilanYayinla = (bilgi: IlanBilgi) =>
  addDoc(kol('ilanlar'), { ...bilgi, sahip: v.ben!.id, uyeler: [v.ben!.id], kisiler: { [v.ben!.id]: kunyem() } });
export const ilanKaldir = async (id: string) => {
  const istekler = (await getDocs(query(kol('istekler'), where('ilan', '==', id), ...(yetki[v.ben!.rol].includes('ilanSil') ? [] : [where('sahip', '==', v.ben!.id)])))).docs;
  await toplu(
    (b) => istekler.forEach((d) => b.delete(d.ref)),
    (b) => b.delete(doc(db, 'ilanlar', id)),
  );
};
export const istekGonder = (i: Ilan) =>
  setDoc(doc(db, 'istekler', `${i.id}_${v.ben!.id}`), { ilan: i.id, uid: v.ben!.id, sahip: i.sahip, tarih: serverTimestamp(), ...kunyem() });
export const istekSil = (ilan: string, uid: string) => deleteDoc(doc(db, 'istekler', `${ilan}_${uid}`));
export const takimaAl = ({ ilan, uid, ad, bolum, sinif, ekip }: Istek) =>
  toplu(
    (b) => b.update(doc(db, 'ilanlar', ilan), { uyeler: arrayUnion(uid), [`kisiler.${uid}`]: { ad, bolum, sinif, ekip, katildi: serverTimestamp() } }),
    (b) => b.delete(doc(db, 'istekler', `${ilan}_${uid}`)),
  );
export const takimDurumu = (i: Ilan, durum: TakimDurumu) => updateDoc(doc(db, 'ilanlar', i.id), { durum, durumZamani: serverTimestamp() });
const takimdanCikar = (ilan: string, uid: string) =>
  updateDoc(doc(db, 'ilanlar', ilan), { uyeler: arrayRemove(uid), [`kisiler.${uid}`]: deleteField() });
export const takimdanAyril = (i: Ilan) => takimdanCikar(i.id, v.ben!.id);

const uyeYolu = (u: string) => doc(db, 'uyeler', u);
export const onayla = (u: Uye) => updateDoc(uyeYolu(u.id), { onayli: true });
export const basvuruSil = (u: Uye) => deleteDoc(uyeYolu(u.id));
export const ekipVer = (u: Uye, ekip: string) =>
  updateDoc(uyeYolu(u.id), ekip === kararsiz && u.rol === 'lider' ? { ekip, rol: 'uye' } : { ekip });
export const rolVer = (u: Uye, rol: Rol) => updateDoc(uyeYolu(u.id), { rol });
export const devret = (u: Uye) =>
  toplu(
    (b) => b.update(uyeYolu(u.id), { rol: 'baskan' }),
    (b) => b.update(uyeYolu(v.ben!.id), { rol: 'uye', devir: u.id }),
  );
export const bilgimiKaydet = (ad: string, bolum: string, sinif: string) => updateDoc(uyeYolu(v.ben!.id), { ad, bolum, sinif });

/** Kişinin etkinlik kayıtlarını, ilanlarını ve takım isteklerini siler */
const izleriniSil = async (uid: string) => {
  const al = async (q: Query) => (await getDocs(q)).docs;
  for (const d of await al(query(kol('katilim'), where('uid', '==', uid))))
    await toplu(
      (b) => b.delete(d.ref),
      (b) => b.update(etkinlikYolu(d.data().etkinlik), { sayi: increment(-1), ...(d.data().geldi ? { gelen: increment(-1) } : {}) }),
    );
  for (const d of await al(query(kol('istekler'), where('uid', '==', uid)))) await deleteDoc(d.ref);
  for (const d of await al(query(kol('ilanlar'), where('uyeler', 'array-contains', uid))))
    await (d.data().sahip === uid ? ilanKaldir(d.id) : takimdanCikar(d.id, uid));
};
export const uyeCikar = async (u: Uye) => {
  await izleriniSil(u.id);
  await deleteDoc(uyeYolu(u.id));
};
export const hesabimiSil = async (sifre: string) => {
  const u = auth.currentUser!;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, sifre));
  if (v.ben?.onayli) await izleriniSil(u.uid);
  beniBirak();
  hepsiniBirak();
  if (v.ben) await deleteDoc(uyeYolu(u.uid));
  await deleteUser(u);
};
export const cikis = () => signOut(auth);
