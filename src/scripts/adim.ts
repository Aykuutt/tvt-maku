/* Tek sayfadaki ekranlar arasında geçiş: <div data-adim="ad">, <button data-git="ad"> */
export const git = (ad: string) => {
  document.querySelectorAll<HTMLElement>('[data-adim]').forEach((a) => (a.hidden = a.dataset.adim !== ad));
  document.querySelector<HTMLElement>(`[data-adim="${ad}"] h1`)?.focus({ preventScroll: true });
  scrollTo({ top: 0 });
};

document.querySelectorAll<HTMLElement>('[data-git]').forEach((d) => d.addEventListener('click', () => git(d.dataset.git!)));

/* Şifreyi göster / gizle */
document.querySelectorAll<HTMLButtonElement>('.sifre button').forEach((d) =>
  d.addEventListener('click', () => {
    const kutu = d.parentElement!.querySelector('input')!;
    const acik = kutu.type === 'password';
    kutu.type = acik ? 'text' : 'password';
    d.textContent = acik ? 'Gizle' : 'Göster';
    d.setAttribute('aria-pressed', String(acik));
  }),
);
