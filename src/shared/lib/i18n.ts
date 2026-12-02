import type { LangCode } from '@/shared/types/shajara';

export interface TranslationPack {
  nav: {
    home: string;
    features: string;
    howItWorks: string;
    heritage: string;
    tryDemo: string;
    login: string;
    register: string;
    openBuilder: string;
  };
  hero: {
    badge: string;
    titleStart: string;
    titleHighlight: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    guestNote: string;
    previewLabel: string;
    previewHint: string;
    quote: string;
  };
  features: {
    heading: string;
    subheading: string;
    items: Array<{ title: string; desc: string }>;
  };
  stats: Array<{ value: string; label: string }>;
  howItWorks: {
    heading: string;
    subheading: string;
    steps: Array<{ step: string; title: string; desc: string }>;
  };
  heritage: {
    badge: string;
    heading: string;
    desc: string;
    points: Array<{ term: string; meaning: string }>;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    nameLabel: string;
    emailLabel: string;
    passwordLabel: string;
    loginBtn: string;
    registerBtn: string;
    noAccount: string;
    hasAccount: string;
    backHome: string;
    guestContinue: string;
  };
  footer: {
    tagline: string;
    rights: string;
  };
}

const UZ_LAT: TranslationPack = {
  nav: {
    home: 'Asosiy',
    features: 'Imkoniyatlar',
    howItWorks: 'Qanday ishlaydi',
    heritage: 'Shajara nima?',
    tryDemo: 'Daraxt yasash',
    login: 'Kirish',
    register: 'Ro‘yxatdan o‘tish',
    openBuilder: 'Shajaramga o‘tish',
  },
  hero: {
    badge: 'Yetti pusht va zamonaviy oila arxivi',
    titleStart: 'Oila tarixingizni ',
    titleHighlight: 'avlodlarga qoldiring',
    subtitle:
      'Qarindoshlarni bir zumda bog‘lang, interaktiv shajara daraxtini yarating, surat va tarjimayi hollarni saqlang hamda vektorli SVG, PNG va PDF ko‘rinishida yuklab oling.',
    primaryCta: 'Shajara yaratishni boshlash',
    secondaryCta: 'Imkoniyatlarni ko‘rish',
    guestNote: 'Oddiy 1-bosqichli hisob oching va oila daraxtingizni xavfsiz saqlang.',
    previewLabel: 'Jonli interaktiv namuna — kartochkani bosing',
    previewHint: '7-pusht zanjiri avtomatik ajratib ko‘rsatiladi',
    quote: '“Biz kim ekanimizni bilsak, kelajagimiz yanada mustahkam bo‘ladi.”',
  },
  features: {
    heading: 'Zamonaviy shajara uchun barcha qulayliklar',
    subheading: 'Murakkab sozlamalarsiz, tez va yengil ishlaydigan professional vositalar.',
    items: [
      {
        title: 'Cheksiz interaktiv xarita',
        desc: 'Silliq pan va zoom, mini-xarita, vertikal hamda gorizontal yo‘nalishlarda toza Bézier bog‘lanishlar.',
      },
      {
        title: 'Bento-profil va suratlar',
        desc: 'Har bir qarindosh uchun fotosurat, tug‘ilgan/vafot sanalari, kasbi, manzili va eslatmalar bir joyda.',
      },
      {
        title: 'Yetti pusht va Fokus rejimi',
        desc: 'Istalgan insonni tanlab ota-bobolar chizig‘ini bir zumda yoritib ko‘ring va qarindoshlik darajasini aniqlang.',
      },
      {
        title: 'Yuqori sifatli PNG, SVG va PDF',
        desc: 'Tayyor oila daraxtini chop etishga tayyor vektorli PDF, SVG yoki 2x tiniqlikdagi PNG qilib yuklab oling.',
      },
      {
        title: 'Tezkor + qo‘shish tugmalari',
        desc: 'Kartochkaning o‘zidan + Ota, + Ona, + Juft, + Farzand yoki + Aka/Uka tugmalari orqali daraxtni kengaytiring.',
      },
      {
        title: 'Oddiy kirish va SQLite saqlash',
        desc: 'Ortiqcha tasdiqlashlarsiz sodda email/parol kirishi va tezkor mahalliy ma’lumotlar bazasi.',
      },
    ],
  },
  stats: [
    { value: '60 fps', label: 'Tez va yengil SVG kanvas' },
    { value: '7 pusht', label: 'Avtomatik nasab zanjiri' },
    { value: 'PNG / PDF', label: 'Tiniq chop etish eksporti' },
    { value: '2 rejim', label: 'Tungi va Kunduzgi arxiv uslubi' },
  ],
  howItWorks: {
    heading: '3 ta oddiy qadamda oila daraxti',
    subheading: 'Boshlash uchun bor-yo‘g‘i bir daqiqa kifoya.',
    steps: [
      {
        step: '01',
        title: 'O‘zingizdan yoki bobongizdan boshlang',
        desc: 'Tayyor namuna asosida yoki toza sahifadan o‘zingiz va ota-onangiz ma’lumotlarini kiriting.',
      },
      {
        step: '02',
        title: 'Qarindoshlarni bir bosishda ulang',
        desc: 'Har bir karta ustidagi + tugmalari orqali ajdodlar va avlodlarni chalkashmasdan qo‘shib boring.',
      },
      {
        step: '03',
        title: 'Saqlang va avlodlarga ulashing',
        desc: 'Hisobingizga xavfsiz saqlang yoki chiroyli plakat shaklida PNG/PDF qilib yuklab oling.',
      },
    ],
  },
  heritage: {
    badge: 'Madaniy va ilmiy asos',
    heading: 'Shajara nima va nima uchun muhim?',
    desc: '“Shajara” arabcha “daraxt” so‘zidan olingan bo‘lib, avlodlar va qon-qarindoshlik rishtalarini aks ettiruvchi nasabnomadir. Zamonaviy tizimlarda u xalqaro GEDCOM ma’lumotlar modeliga asoslanadi.',
    points: [
      { term: 'Shajara', meaning: 'Ota-bobolar va avlodlar ketma-ketligini aks ettiruvchi yaxlit tarixiy tarmoq.' },
      { term: 'Nasabnoma', meaning: 'Har bir shaxsning tug‘ilgan yili, joyi, kasbi va hayot yo‘li bitilgan hujjatli arxiv.' },
      { term: 'Yetti pusht', meaning: 'O‘zbek an’anasida o‘zidan boshlab yetti ajdodni bilish va qadrlash madaniyati.' },
      { term: 'GEDCOM modeli', meaning: 'Shaxs (Person) va Oila birligi (Union) bog‘lanishlariga tayangan zamonaviy standart.' },
    ],
  },
  auth: {
    loginTitle: 'Tizimga kirish',
    loginSubtitle: 'Shajaralaringizni saqlash va tahrirlash uchun hisobingizga kiring.',
    registerTitle: 'Oddiy ro‘yxatdan o‘tish',
    registerSubtitle: 'Atigi ism, email va parol — bir soniyada tayyor.',
    nameLabel: 'Ismingiz',
    emailLabel: 'Email manzil',
    passwordLabel: 'Parol',
    loginBtn: 'Kirish',
    registerBtn: 'Hisob yaratish',
    noAccount: 'Akkauntingiz yo‘qmi?',
    hasAccount: 'Akkauntingiz bormi?',
    backHome: 'Asosiy sahifaga',
    guestContinue: 'Hisobsiz sinab ko‘rish →',
  },
  footer: {
    tagline: 'Oila tarixingiz — kelajak avlodlar uchun eng qimmatli meros.',
    rights: '© 2026 Shajara. Zamonaviy oila daraxti platformasi.',
  },
};

const UZ_CYR: TranslationPack = {
  ...UZ_LAT,
  nav: {
    home: 'Асосий',
    features: 'Имкониятлар',
    howItWorks: 'Қандай ишлайди',
    heritage: 'Шажара нима?',
    tryDemo: 'Дарахт ясаш',
    login: 'Кириш',
    register: 'Рўйхатдан ўтиш',
    openBuilder: 'Шажарамга ўтиш',
  },
  hero: {
    ...UZ_LAT.hero,
    badge: 'Етти пушт ва замонавий оила архиви',
    titleStart: 'Оила тарихингизни ',
    titleHighlight: 'авлодларга қолдиринг',
    subtitle:
      'Қариндошларни бир зумда боғланг, интерактив шажара дарахтини яратинг, сурат ва таржимаи ҳолларни сақланг ҳамда векторли SVG, PNG ва PDF кўринишида юклаб олинг.',
    primaryCta: 'Шажара яратишни бошлаш',
    secondaryCta: 'Имкониятларни кўриш',
    guestNote: 'Оддий 1-босқичли ҳисоб очинг ва оила дарахтингизни хавфсиз сақланг.',
  },
  auth: {
    loginTitle: 'Тизимга кириш',
    loginSubtitle: 'Шажараларингизни сақлаш ва таҳрирлаш учун ҳисобингизга киринг.',
    registerTitle: 'Оддий рўйхатдан ўтиш',
    registerSubtitle: 'Атиги исм, email ва парол — бир сонияда тайёр.',
    nameLabel: 'Исмингиз',
    emailLabel: 'Email манзил',
    passwordLabel: 'Парол',
    loginBtn: 'Кириш',
    registerBtn: 'Ҳисоб яратиш',
    noAccount: 'Аккаунтингиз йўқми?',
    hasAccount: 'Аккаунтингиз борми?',
    backHome: 'Асосий саҳифага',
    guestContinue: 'Ҳисобсиз синаб кўриш →',
  },
};

const RU: TranslationPack = {
  ...UZ_LAT,
  nav: {
    home: 'Главная',
    features: 'Возможности',
    howItWorks: 'Как это работает',
    heritage: 'О шаджаре',
    tryDemo: 'Конструктор',
    login: 'Войти',
    register: 'Регистрация',
    openBuilder: 'Моё древо',
  },
  hero: {
    badge: 'Етти пушт и современный семейный архив',
    titleStart: 'Сохраните историю семьи ',
    titleHighlight: 'для будущих поколений',
    subtitle:
      'Связывайте родственников в один клик, создавайте интерактивное генеалогическое древо, храните фото и биографии, экспортируйте в SVG, PNG и PDF.',
    primaryCta: 'Создать семейное древо',
    secondaryCta: 'Смотреть возможности',
    guestNote: 'Создайте простой аккаунт в 1 шаг, чтобы открыть редактор и сохранить древо.',
    previewLabel: 'Живое превью — нажмите на карточку',
    previewHint: 'Прямая линия предков подсвечивается автоматически',
    quote: '«Зная свои корни, мы строим более крепкое будущее.»',
  },
  auth: {
    loginTitle: 'Вход в аккаунт',
    loginSubtitle: 'Войдите, чтобы сохранять и редактировать семейные древа.',
    registerTitle: 'Простая регистрация',
    registerSubtitle: 'Только имя, email и пароль — без лишних шагов.',
    nameLabel: 'Ваше имя',
    emailLabel: 'Email',
    passwordLabel: 'Пароль',
    loginBtn: 'Войти',
    registerBtn: 'Создать аккаунт',
    noAccount: 'Нет аккаунта?',
    hasAccount: 'Уже есть аккаунт?',
    backHome: 'На главную',
    guestContinue: 'Попробовать без входа →',
  },
};

const EN: TranslationPack = {
  ...UZ_LAT,
  nav: {
    home: 'Home',
    features: 'Features',
    howItWorks: 'How it works',
    heritage: 'About Shajara',
    tryDemo: 'Tree Builder',
    login: 'Sign in',
    register: 'Register',
    openBuilder: 'Open my tree',
  },
  hero: {
    badge: 'Seven generations & modern family archive',
    titleStart: 'Preserve your family story ',
    titleHighlight: 'for generations to come',
    subtitle:
      'Connect relatives effortlessly, craft an interactive family tree, store portraits and biographies, and export print-ready SVG, PNG, and PDF charts.',
    primaryCta: 'Start building your tree',
    secondaryCta: 'Explore features',
    guestNote: 'Create a simple 1-step account to unlock the family tree builder and save your trees.',
    previewLabel: 'Live interactive preview — click any node',
    previewHint: 'Ancestral lineage highlights automatically',
    quote: '“When we know who we come from, our future stands stronger.”',
  },
  auth: {
    loginTitle: 'Sign in',
    loginSubtitle: 'Sign in to save and manage your family trees.',
    registerTitle: 'Simple registration',
    registerSubtitle: 'Just your name, email, and password — ready in seconds.',
    nameLabel: 'Full name',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    loginBtn: 'Sign in',
    registerBtn: 'Create account',
    noAccount: 'Don’t have an account?',
    hasAccount: 'Already have an account?',
    backHome: 'Back to home',
    guestContinue: 'Try without signing in →',
  },
};

export const TRANSLATIONS: Record<LangCode, TranslationPack> = {
  uz: UZ_LAT,
  uz_cyr: UZ_CYR,
  ru: RU,
  en: EN,
};
