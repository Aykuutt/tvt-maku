import { defineConfig } from 'astro/config';

// GitHub Pages siteyi /tvt-maku altında açar; bilgisayarda kök adres kullanılır.
// Kendi alan adı alınınca YAYIN_SITE ve YAYIN_YOLU yayinla.yml içinden değişir.
export default defineConfig({
  site: process.env.YAYIN_SITE,
  base: process.env.YAYIN_YOLU || '/',
});
