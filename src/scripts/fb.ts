/* Firebase bağlantısı. `npm run deneme` ile açılınca gerçek proje yerine bu bilgisayardaki sahte Firebase kullanılır. */
import { FirebaseError, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { firebaseAyar } from '../firebase-ayar';
import { yol } from '../icerik';

const deneme = import.meta.env.DEV && import.meta.env.PUBLIC_DENEME === '1';
const uygulama = initializeApp(deneme ? { ...firebaseAyar, projectId: 'demo-tvt' } : firebaseAyar);

export const auth = getAuth(uygulama);
export const db = getFirestore(uygulama);
auth.languageCode = 'tr';

if (deneme) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

/** E-postalardaki bağlantıya basan kişi işi bitince buraya döner */
export const donus = () => ({ url: new URL(yol('/giris'), location.origin).href });

const hatalar: Record<string, string> = {
  'auth/email-already-in-use': 'Bu e-postayla açılmış bir hesap var. Giriş yap ya da şifreni yenile.',
  'auth/invalid-credential': 'E-posta ya da şifre yanlış.',
  'auth/wrong-password': 'E-posta ya da şifre yanlış.',
  'auth/user-not-found': 'E-posta ya da şifre yanlış.',
  'auth/user-disabled': 'Bu hesap kapatılmış. Yönetime yaz.',
  'auth/invalid-email': 'E-posta adresini kontrol et.',
  'auth/weak-password': 'Daha uzun bir şifre seç.',
  'auth/password-does-not-meet-requirements': 'Daha güçlü bir şifre seç.',
  'auth/too-many-requests': 'Çok fazla deneme oldu. Birkaç dakika sonra tekrar dene.',
  'auth/network-request-failed': 'İnternet bağlantını kontrol et.',
  'auth/expired-action-code': 'Bu bağlantının süresi dolmuş. Yenisini iste.',
  'auth/invalid-action-code': 'Bu bağlantı daha önce kullanılmış. Yenisini iste.',
  'permission-denied': 'Bunu yapmaya yetkin yok ya da bilgiler az önce değişti. Sayfayı yenile.',
  unavailable: 'İnternet bağlantını kontrol et.',
  'resource-exhausted': 'Bugünkü ücretsiz kullanım doldu. Yarın tekrar dene.',
};
export const hataKodu = (e: unknown) => (e instanceof FirebaseError ? e.code : '');
export const hataYaz = (e: unknown) => {
  const kod = hataKodu(e);
  if (!hatalar[kod]) console.error(e);
  return hatalar[kod] ?? 'Bir şeyler ters gitti. Tekrar dene.';
};
