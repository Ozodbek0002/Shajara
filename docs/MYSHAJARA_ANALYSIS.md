# `https://myshajara.uz/` Tahlili va Yaxshilash Rejasi

## 1. Asosiy Kirish Qismi (Landing Page) Tahlili
- **Header (`header.top`)**:
  - Chapda brend logotipi (`/img/logo.webp`), markazda 4 ta anchor (`Asosiy`, `Imkoniyatlar`, `Afzalliklar`, `Bog‘lanish`), o‘ngda `UZ • ЎЗ • РУ • EN` til almashtirgichi.
  - *Kamchilik*: `<= 980px` ekranlarda navigatsiya menyusi yashiriladi (`display: none`), lekin hamburger menyu qo‘yilmagan; header’da alohida “Kirish” tugmasi yo‘q.
- **Hero (`#home.hero`)**:
  - 2 ustunli asimmetrik grid (`1.02fr .98fr`): chapda badge, yorqin zumrad (`#43df8f`) sarlavha (`clamp(42px, 5.2vw, 64px)`, `Manrope` 800), tavsif, 2 ta pill CTA (`Shajara yaratishni boshlash` -> `/login?lang=uz`, `Ko‘proq ma’lumot`), 4 ta avatarli ijtimoiy isbot (`1000+ foydalanuvchi`).
  - O‘ngda radial niqoblangan statik `.webp` rasm (`/img/hero-family-tree.webp`).
  - *Kamchilik*: Mehmon tashrif buyuruvchi ro‘yxatdan o‘tmasdan daraxt ko‘rinishini jonli bosib sinab ko‘ra olmaydi.
- **Qolgan bo‘limlar**:
  - 3 ustunli imkoniyatlar paneli (`Oila daraxti`, `Oilaviy suratlar`, `PNG va PDF eksport`)
  - 4 ustunli statistika (`1000+`, `5000+`, `20K+`, `100%`)
  - Mobil ilova vitrinasi (`Tez kunda`, `/img/mobile-app-preview.webp`)
  - Aloqa formasi (`Biz bilan bog‘laning`) va 4 ustunli Footer.
  - *Yetishmayotgan bo‘limlar*: “Qanday ishlaydi?” bosqichlari, Shajara tushunchasi haqida ma’rifiy bo‘lim, yorug‘ (Light) rejim.

## 2. Login va Registratsiya Tahlili
- `/login`: Soda markazlashgan glassmorphic karta (Email + Parol + “Eslab qolish”).
- `/register`: 2 bosqichli tanlov (`Email orqali` va `Telegram orqali` tasdiqlash kodi) va 4 ta maydon.
- *Bizning loyihadagi soddalashtirish*: Ro‘yxatdan o‘tish ortiqcha 2-bosqichsiz, atigi **Ism + Email + Parol** bilan 1 qadamda ishlaydi va hisobsiz **Mehmon rejimi**da ham darhol daraxt yasab ko‘rish imkoniyati beriladi.

## 3. Dizayn Tizimi (Style Audit)
- **Asosiy ranglar**: Chuqur to‘q ko‘k-zumrad gradient (`#020817` -> `#061421`), yorqin zumrad (`#43df8f`, `#22c55e`), oltin (`#fbbf24`), binafsha (`#a78bfa`).
- **Shrift**: Landing’da `Manrope`, Auth’da `Montserrat` ishlatilgan (bir xillik yo‘q).
- **Bizning yaxshilash**: Yagona `Plus Jakarta Sans` + `Cormorant Garamond` shrift juftligi, **Midnight Obsidian Dark** va **Warm Archival Parchment Light** qo‘shaloq mavzusi, Glassmorphism 2.0 panellar va haqiqiy interaktiv Hero daraxti.
