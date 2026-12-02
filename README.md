# Shajara — Zamonaviy Oila Daraxti Platformasi

Tez, yengil va zamonaviy **Feature-Sliced React + TypeScript + Tailwind CSS v4 + Node 24 (`node:sqlite`)** arxitekturasida qurilgan shajara daraxti platformasi.

## Arxitektura
- **Frontend (`src/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, React Router.
  - `features/landing`: Jonli interaktiv daraxt namunasiga ega zamonaviy kirish sahifasi (`UZ`, `ЎЗ`, `РУ`, `EN` tillari + Dark/Light rejim).
  - `features/auth`: Sodda 1-bosqichli Login va Registratsiya (`Ism`, `Email`, `Parol`). `/builder` sahifasiga faqat tizimga kirgandan keyin kirish mumkin.
  - `features/admin`: Admin panel (`/admin`) — barcha foydalanuvchilar, ularning shajaralari va harakatlar jurnali (`activity_logs`).
  - `features/tree`: Cheksiz pan/zoom kanvas, nol ustma-ust tushishsiz (`layoutEngine.ts`) vertikal/gorizontal daraxt hisoblagichi, **Yetti pusht** zanjiri (`yettiPusht.ts`), Bento-profil muharriri va **PNG / SVG / PDF** eksport.
- **Backend (`server/`)**: Tashqi og‘ir ORM va kompilyatsiyalarsiz Node 24 ning ichki **`node:sqlite`** bazasi hamda `scrypt` + `HttpOnly` cookie autentifikatsiyasi. Standart admin hisob (`ADMIN_EMAIL` / `ADMIN_PASSWORD`, default `admin@shajara.uz` / `admin12345`).
- **Hujjatlar (`docs/`)**: `MYSHAJARA_ANALYSIS.md` va `SHAJARA_GUIDE.md`.

## Ishga tushirish
```bash
npm install
npm run dev
```
- Frontend: `http://localhost:5173`
- API Server: `http://127.0.0.1:4000`

## Tekshiruv va testlar
```bash
npm test
npm run build
```

## Bepul ochiq serverga joylash (Deploy)
- **GitHub Pages (100% bepul statik deploy):** `.github/workflows/deploy.yml` tayyor. Repozitoriy **Settings → Pages → Source: GitHub Actions** yoqilgach, har bir `main` push’da avtomatik sayt chiqadi (brauzer `localStorage` rejimida ham hisob/shajara ishlaydi).
- **Render (bepul Node 24 + SQLite to‘liq server):** `render.yaml` va `Dockerfile` tayyor — Render’da GitHub repozitoriyni ulash kifoya.

