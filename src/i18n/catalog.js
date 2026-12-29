import { MENU_ITEMS } from "../data/menu.js";

/**
 * Complete EN / UZ (Latin) / RU localization catalog for all 8 categories
 * and all 55 menu items of Tashkent Grill House.
 *
 * Precedence:
 *   1. Owner-entered Supabase DB fields (`name_uz`, `name_ru`, `description_uz`, `description_ru`)
 *   2. Verified fallback catalog below
 *   3. Original English `name` / `description`
 *
 * Never invents ingredients, prices, allergens, or restaurant policies.
 */

export const CATEGORY_TRANSLATIONS = {
  appetizers: {
    en: {
      name: "Appetizers",
      description: "Cold starters, pickles, baked pastries, and traditional bread.",
    },
    uz: {
      name: "Gazaklar",
      description: "Sovuq gazaklar, tuzlamalar, pishiriqlar va anʼanaviy non.",
    },
    ru: {
      name: "Закуски",
      description: "Холодные закуски, соленья, выпечка и традиционный хлеб.",
    },
  },
  soups: {
    en: {
      name: "Soups",
      description: "Hearty Central Asian broths and traditional house soups.",
    },
    uz: {
      name: "Shoʻrvalar",
      description: "Toʻyimli Markaziy Osiyo shoʻrvalari va anʼanaviy uy taomlari.",
    },
    ru: {
      name: "Супы",
      description: "Наваристые среднеазиатские бульоны и традиционные домашние супы.",
    },
  },
  "kids-menu": {
    en: {
      name: "Kids' Menu",
      description: "From Emin & Safia — approachable favorites for younger guests.",
    },
    uz: {
      name: "Bolalar menyusi",
      description: "Emin va Safiadan — kichik mehmonlar uchun sevimli taomlar.",
    },
    ru: {
      name: "Детское меню",
      description: "От Эмина и Сафии — любимые блюда для маленьких гостей.",
    },
  },
  "main-courses": {
    en: {
      name: "Main Courses",
      description: "Signature plov, hand-pulled noodles, steamed dumplings, and roasts.",
    },
    uz: {
      name: "Asosiy taomlar",
      description: "Maxsus palov, qoʻlda choʻzilgan lagʻmon, manti va goʻshtli taomlar.",
    },
    ru: {
      name: "Основные блюда",
      description: "Фирменный плов, тянутая лапша, манты на пару и жаркое.",
    },
  },
  "from-the-grill": {
    en: {
      name: "From the Grill",
      description: "Cooked in a josper grill over natural wood charcoal.",
    },
    uz: {
      name: "Grilda pishirilgan taomlar",
      description: "Tabiiy yogʻoch koʻmirida Josper grilida pishirilgan.",
    },
    ru: {
      name: "Блюда на гриле",
      description: "Приготовлено на гриле Josper на натуральных древесных углях.",
    },
  },
  salads: {
    en: {
      name: "Salads",
      description: "Fresh, warm, and composed plates from the cold kitchen.",
    },
    uz: {
      name: "Salatlar",
      description: "Yangi, issiq va anʼanaviy salatlar.",
    },
    ru: {
      name: "Салаты",
      description: "Свежие, тёплые и авторские салаты холодного цеха.",
    },
  },
  sides: {
    en: {
      name: "Sides",
      description: "Accompaniments prepared to pair with any main or grill item.",
    },
    uz: {
      name: "Garnirlar",
      description: "Har qanday asosiy yoki gril taomga mos qoʻshimchalar.",
    },
    ru: {
      name: "Гарниры",
      description: "Дополнения к любым основным блюдам и блюдам с гриля.",
    },
  },
  desserts: {
    en: {
      name: "Desserts",
      description: "Layered honey cakes and classic pastry finishes.",
    },
    uz: {
      name: "Shirinliklar",
      description: "Qavatli asal tortlari va klassik shirinliklar.",
    },
    ru: {
      name: "Десерты",
      description: "Слоёные медовики и классические кондитерские изделия.",
    },
  },
};

export const PRODUCT_TRANSLATIONS = {
  // ── Appetizers (9) ──────────────────────────────────────────────────────────
  "app-tashkent-style-suzma": {
    uz: {
      name: "Toshkentcha suzma",
      description: "Tetiklantiruvchi nordon taʼmli anʼanaviy quyuq suzma.",
    },
    ru: {
      name: "Сузьма по-ташкентски",
      description: "Традиционная густая, нежная сузьма с освежающей кислинкой.",
    },
  },
  "app-eggplant-rolls": {
    uz: {
      name: "Baqlajon ruletlari",
      description: "Mazali ichlik bilan oʻralgan yumshoq baqlajon boʻlaklari.",
    },
    ru: {
      name: "Рулетики из баклажанов",
      description: "Нежные ломтики баклажана с пикантной начинкой.",
    },
  },
  "app-assorted-pickles": {
    uz: {
      name: "Tuzlamalar assortisi",
      description: "Anʼanaviy tuzlangan sabzavotlarning mazali toʻplami.",
    },
    ru: {
      name: "Ассорти солений",
      description: "Ароматный набор традиционных маринованных и солёных овощей.",
    },
  },
  "app-adjarian-khachapuri": {
    uz: {
      name: "Ajaricha xachapuri",
      description: "Eritilgan pishloq va tuxum bilan toʻldirilgan qayiqcha shaklidagi gruzin noni.",
    },
    ru: {
      name: "Хачапури по-аджарски",
      description: "Грузинская лодочка из теста с расплавленным сыром и яйцом.",
    },
  },
  "app-imeretian-khachapuri": {
    uz: {
      name: "Imeretincha xachapuri",
      description: "Toʻyimli eritilgan pishloq solingan yumshoq gruzin noni.",
    },
    ru: {
      name: "Хачапури по-имеретински",
      description: "Мягкая грузинская лепёшка, щедро начинённая расплавленным сыром.",
    },
  },
  "app-samsa": {
    uz: {
      name: "Somsa",
      description: "Mazali ichlik bilan toʻldirilgan oltinrang qatlama pishiriq.",
    },
    ru: {
      name: "Самса",
      description: "Золотистая слоёная выпечка с сочной пикантной начинкой.",
    },
  },
  "app-dolma": {
    uz: {
      name: "Doʻlma",
      description: "Ziravorli mazali ichlik bilan toʻldirilgan anʼanaviy sabzavotli taom.",
    },
    ru: {
      name: "Долма",
      description: "Традиционное блюдо с ароматной начинкой со специями.",
    },
  },
  "app-kazy-4-pcs": {
    uz: {
      name: "Qazi (4 boʻlak)",
      description: "Boʻlaklab tortiladigan anʼanaviy kolbasa.",
    },
    ru: {
      name: "Казы (4 шт.)",
      description: "Традиционная колбаса, подаётся в нарезке.",
    },
  },
  "app-uzbek-flatbread-lepeshka": {
    uz: {
      name: "Oʻzbek noni (Lepeshka)",
      description: "Anʼanaviy oʻzbek noni.",
    },
    ru: {
      name: "Узбекская лепёшка",
      description: "Традиционная узбекская лепёшка.",
    },
  },

  // ── Soups (5) ───────────────────────────────────────────────────────────────
  "soup-lamb-shurpa": {
    uz: {
      name: "Qoʻy goʻshtli shoʻrva",
      description: "Sabzavotlar va xushboʻy bulyon bilan tayyorlangan toʻyimli Markaziy Osiyo qoʻy goʻshtli shoʻrvasi.",
    },
    ru: {
      name: "Шурпа из баранины",
      description: "Наваристый среднеазиатский суп из баранины с овощами и ароматным бульоном.",
    },
  },
  "soup-beef-borscht": {
    uz: {
      name: "Mol goʻshtli borsh",
      description: "Yumshoq mol goʻshti va sabzavotlar bilan tayyorlangan anʼanaviy lavlagili shoʻrva.",
    },
    ru: {
      name: "Борщ с говядиной",
      description: "Традиционный свекольный суп с нежной говядиной и овощами.",
    },
  },
  "soup-creamy-lentil-soup": {
    uz: {
      name: "Qaymoqli yasmiq shoʻrvasi",
      description: "Nozik ziravorlar bilan tayyorlangan yumshoq va iliq yasmiq shoʻrvasi.",
    },
    ru: {
      name: "Крем-суп из чечевицы",
      description: "Нежный, согревающий суп из чечевицы с деликатными специями.",
    },
  },
  "soup-dumpling-soup": {
    uz: {
      name: "Chuchvara shoʻrva",
      description: "Iliq va xushboʻy bulyonda tortiladigan chuchvaralar.",
    },
    ru: {
      name: "Суп с пельменями",
      description: "Пельмени в горячем ароматном бульоне.",
    },
  },
  "soup-mastava-bochka": {
    uz: {
      name: "Mastava bochka",
      description: "Sabzavotlar va boy taʼmga ega toʻyimli oʻzbek guruchli shoʻrvasi.",
    },
    ru: {
      name: "Мастава в бочонке",
      description: "Сытный узбекский рисовый суп с овощами и насыщенным вкусом.",
    },
  },

  // ── Kids' Menu (5) ──────────────────────────────────────────────────────────
  "kids-chicken-nuggets-6-pcs": {
    uz: {
      name: "Tovuq naggetslari (6 dona)",
      description: "Qarsildoq, oltinrang tovuq boʻlakchalari.",
    },
    ru: {
      name: "Куриные наггетсы (6 шт.)",
      description: "Хрустящие золотистые кусочки курицы.",
    },
  },
  "kids-noodles-with-chicken": {
    uz: {
      name: "Tovuqli lapsha",
      description: "Yumshoq tovuq goʻshtli ugra.",
    },
    ru: {
      name: "Лапша с курицей",
      description: "Лапша с нежной курицей.",
    },
  },
  "kids-french-fries": {
    uz: {
      name: "Kartoshka fri",
      description: "Klassik oltinrang, qarsildoq va mazali kartoshka fri.",
    },
    ru: {
      name: "Картофель фри",
      description: "Классический золотистый хрустящий картофель фри.",
    },
  },
  "kids-chuchvara-dumpling-soup": {
    uz: {
      name: "Bolalar chuchvara shoʻrvasi",
      description: "Iliq va mazali bulyonda tortiladigan kichik oʻzbek chuchvaralari.",
    },
    ru: {
      name: "Суп с чучварой",
      description: "Миниатюрные узбекские пельмени в тёплом наваристом бульоне.",
    },
  },
  "kids-ice-cream": {
    uz: {
      name: "Muzqaymoq",
      description: "Vanil, shokolad yoki qulupnay taʼmli.",
    },
    ru: {
      name: "Мороженое",
      description: "Ванильное, шоколадное или клубничное.",
    },
  },

  // ── Main Courses (11) ───────────────────────────────────────────────────────
  "main-tashkent-plov": {
    uz: {
      name: "Toshkent palovi",
      description: "Yumshoq goʻsht, sabzi va xushboʻy ziravorlar bilan tayyorlangan anʼanaviy oʻzbek palovi.",
    },
    ru: {
      name: "Ташкентский плов",
      description: "Традиционный узбекский плов с нежным мясом, морковью и ароматными специями.",
    },
  },
  "main-plov-combo": {
    uz: {
      name: "Palov kombo",
      description: "Qazi bilan tortiladigan Toshkent palovi.",
    },
    ru: {
      name: "Плов комбо",
      description: "Ташкентский плов с подачей казы.",
    },
  },
  "main-lagman": {
    uz: {
      name: "Lagʻmon",
      description: "Goʻsht va sabzavotli mazali qaylada qoʻlda choʻzilgan ugra.",
    },
    ru: {
      name: "Лагман",
      description: "Тянутая вручную лапша с мясом и овощами в ароматном соусе.",
    },
  },
  "main-fried-lagman": {
    uz: {
      name: "Qovurma lagʻmon",
      description: "Goʻsht va sabzavotlar bilan qovurilgan ugra.",
    },
    ru: {
      name: "Жареный лагман",
      description: "Обжаренная лапша с мясом и овощами.",
    },
  },
  "main-lamb-manti-4-pcs": {
    uz: {
      name: "Qoʻy goʻshtli manti (4 dona)",
      description: "Shirali, ziravorli qoʻy goʻshti solingan bugʻda pishirilgan manti.",
    },
    ru: {
      name: "Манты с бараниной (4 шт.)",
      description: "Приготовленные на пару манты с сочной пряной бараниной.",
    },
  },
  "main-beef-khinkali-3-pcs": {
    uz: {
      name: "Mol goʻshtli xinkali (3 dona)",
      description: "Ziravorli mol goʻshti va xushboʻy bulyon bilan toʻldirilgan anʼanaviy gruzin xinkalilari.",
    },
    ru: {
      name: "Хинкали с говядиной (3 шт.)",
      description: "Традиционные грузинские хинкали с пряной говядиной и ароматным бульоном.",
    },
  },
  "main-beef-stroganoff": {
    uz: {
      name: "Befstroganov",
      description: "Boy qaymoqli qoʻziqorin sousidagi yumshoq mol goʻshti.",
    },
    ru: {
      name: "Бефстроганов",
      description: "Нежная говядина в насыщенном сливочно-грибном соусе.",
    },
  },
  "main-beshbarmak": {
    uz: {
      name: "Beshbarmoq",
      description: "Yumshoq goʻsht va qoʻlda tayyorlangan xamirdan iborat anʼanaviy Markaziy Osiyo taomi.",
    },
    ru: {
      name: "Бешбармак",
      description: "Традиционное среднеазиатское блюдо из нежного мяса и домашней лапши.",
    },
  },
  "main-veal-qurutob": {
    uz: {
      name: "Buzoq goʻshtli qurutob",
      description: "Yumshoq buzoq goʻshti va boy taʼmli anʼanaviy Markaziy Osiyo taomi.",
    },
    ru: {
      name: "Курутоб с телятиной",
      description: "Традиционное среднеазиатское блюдо с нежной телятиной и насыщенным вкусом.",
    },
  },
  "main-chicken-tabaka": {
    uz: {
      name: "Tovuq tabaka",
      description: "Oltinrang va qarsildoq boʻlguncha qovurilgan gruzincha yassilangan tovuq.",
    },
    ru: {
      name: "Цыплёнок табака",
      description: "Традиционный грузинский сплющенный цыплёнок, обжаренный до золотистой корочки.",
    },
  },
  "main-lamb-special-with-potatoes": {
    uz: {
      name: "Kartoshkali maxsus qoʻy goʻshti",
      description: "Kartoshka bilan tortiladigan yumshoq qoʻy goʻshti.",
    },
    ru: {
      name: "Фирменная баранина с картофелем",
      description: "Нежная баранина с картофелем.",
    },
  },

  // ── From the Grill (5) ──────────────────────────────────────────────────────
  "grill-rack-of-lamb-with-vegetables": {
    uz: {
      name: "Sabzavotli qoʻy qovurgʻalari",
      description: "Yumshoq sabzavotlar bilan tortiladigan shirali gril qoʻy qovurgʻalari.",
    },
    ru: {
      name: "Каре ягнёнка с овощами",
      description: "Сочные бараньи рёбрышки на гриле с нежными овощами.",
    },
  },
  "grill-ribeye-steak-with-vegetables": {
    uz: {
      name: "Sabzavotli Ribay steyk",
      description: "Sabzavotlar bilan tortiladigan shirali, mukammal pishirilgan ribay steyk.",
    },
    ru: {
      name: "Стейк рибай с овощами",
      description: "Сочный, идеально прожаренный стейк рибай с овощами.",
    },
  },
  "grill-grilled-chicken-thigh": {
    uz: {
      name: "Grilda pishirilgan tovuq soni",
      description: "Oltinrang qobiq bilan grilda pishirilgan yumshoq va shirali tovuq soni.",
    },
    ru: {
      name: "Куриное бедро на гриле",
      description: "Нежное, сочное куриное бедро, обжаренное на гриле до золотистой корочки.",
    },
  },
  "grill-grilled-salmon": {
    uz: {
      name: "Grilda pishirilgan losos",
      description: "Mazali va yumshoq qilib grilda pishirilgan losos.",
    },
    ru: {
      name: "Лосось на гриле",
      description: "Нежно приготовленный на гриле лосось с ароматной сочной серединой.",
    },
  },
  "grill-tashkent-mixed-grill-platter": {
    uz: {
      name: "Toshkent assorti gril lagani",
      description: "Qoʻy qovurgʻalari, steyk, tovuq sonlari, losos, gril sabzavotlar va guruch.",
    },
    ru: {
      name: "Ташкентское гриль-ассорти",
      description: "Каре ягнёнка, стейк, куриные бёдра, лосось, овощи на гриле и рис.",
    },
  },

  // ── Salads (9) ──────────────────────────────────────────────────────────────
  "salad-warm-veal-salad": {
    uz: {
      name: "Issiq buzoq goʻshtli salat",
      description: "Yangi sabzavotlar bilan issiq tortiladigan yumshoq buzoq goʻshti.",
    },
    ru: {
      name: "Тёплый салат с телятиной",
      description: "Нежная телятина, подаётся тёплой со свежими овощами.",
    },
  },
  "salad-greek-salad": {
    uz: {
      name: "Grek salati",
      description: "Qarsildoq sabzavotlar va feta pishlogʻining tetiklantiruvchi aralashmasi.",
    },
    ru: {
      name: "Греческий салат",
      description: "Освежающий микс хрустящих овощей и сыра фета.",
    },
  },
  "salad-caesar-salad-with-chicken-or-salmon": {
    uz: {
      name: "Tovuq yoki lososli Sezar salati",
      description: "Tanlovingizga koʻra tovuq yoki losos bilan bezatilgan klassik Sezar salati.",
    },
    ru: {
      name: "Салат Цезарь с курицей или лососем",
      description: "Классический салат Цезарь с курицей или лососем на ваш выбор.",
    },
  },
  "salad-crispy-eggplant-with-stracciatella": {
    uz: {
      name: "Strachatella bilan qarsildoq baqlajon",
      description: "Qaymoqli strachatella pishlogʻi bilan uygʻunlashgan oltinrang qarsildoq baqlajon.",
    },
    ru: {
      name: "Хрустящий баклажан со страчателлой",
      description: "Золотистый хрустящий баклажан в сочетании с нежным сыром страчателла.",
    },
  },
  "salad-tashkent-salad": {
    uz: {
      name: "Toshkent salati",
      description: "Yorqin va mazali taʼmga ega oʻzbekcha anʼanaviy salat.",
    },
    ru: {
      name: "Салат Ташкент",
      description: "Традиционный салат в узбекском стиле с выразительным насыщенным вкусом.",
    },
  },
  "salad-lazzat-salad-vegetarian": {
    uz: {
      name: "Lazzat salati (Vegetarian)",
      description: "Yangi masalliqlardan tayyorlangan mazali vegetarian salat.",
    },
    ru: {
      name: "Салат Лаззат (вегетарианский)",
      description: "Ароматный вегетарианский салат из свежих ингредиентов.",
    },
  },
  "salad-achichuk-salad": {
    uz: {
      name: "Achchiq-chuchuk salati",
      description: "Yupqa toʻgʻralgan pomidor va piyozdan tayyorlangan anʼanaviy oʻzbek salati.",
    },
    ru: {
      name: "Салат Ачичук",
      description: "Традиционный узбекский салат из тонко нарезанных томатов и лука.",
    },
  },
  "salad-burrata-salad": {
    uz: {
      name: "Burrata salati",
      description: "Boy qaymoqli burrata pishlogʻi bilan tortiladigan yangi sabzavotlar.",
    },
    ru: {
      name: "Салат с бурратой",
      description: "Свежие овощи в сочетании с нежным сливочным сыром буррата.",
    },
  },
  "salad-chiroqchi-salad": {
    uz: {
      name: "Chiroqchi salati",
      description: "Yorqin taʼmga ega tetiklantiruvchi anʼanaviy salat.",
    },
    ru: {
      name: "Салат Чирокчи",
      description: "Освежающий традиционный салат с ярким вкусом.",
    },
  },

  // ── Sides (5) ───────────────────────────────────────────────────────────────
  "side-steamed-rice": {
    uz: {
      name: "Bugʻda pishirilgan guruch",
      description: "Mukammal pishirilgan yengil va dona-dona guruch.",
    },
    ru: {
      name: "Рис на пару",
      description: "Лёгкий рассыпчатый рис, идеально приготовленный на пару.",
    },
  },
  "side-french-fries": {
    uz: {
      name: "Kartoshka fri",
      description: "Ichi yumshoq, oltinrang qarsildoq kartoshka fri.",
    },
    ru: {
      name: "Картофель фри",
      description: "Золотистый хрустящий картофель фри с нежной серединой.",
    },
  },
  "side-mashed-potatoes": {
    uz: {
      name: "Kartoshka pyure",
      description: "Mayin, qaymoqli kartoshka pyuresi.",
    },
    ru: {
      name: "Картофельное пюре",
      description: "Нежное сливочное картофельное пюре.",
    },
  },
  "side-grilled-vegetables": {
    uz: {
      name: "Gril sabzavotlar",
      description: "Yumshoq boʻlguncha grilda pishirilgan mavsumiy sabzavotlar.",
    },
    ru: {
      name: "Овощи на гриле",
      description: "Сезонные овощи, запечённые на гриле до мягкости.",
    },
  },
  "side-asparagus": {
    uz: {
      name: "Sparja",
      description: "Oddiy va mazali tayyorlangan yumshoq sparja.",
    },
    ru: {
      name: "Спаржа",
      description: "Нежная спаржа простого приготовления.",
    },
  },

  // ── Desserts (6) ────────────────────────────────────────────────────────────
  "dessert-medovik-honey-cake": {
    uz: {
      name: "Medovik asal torti",
      description: "Mayin kremli qavatma asal torti.",
    },
    ru: {
      name: "Медовик",
      description: "Нежные медовые коржи с лёгким сливочным кремом.",
    },
  },
  "dessert-raffaello-cake": {
    uz: {
      name: "Raffaello torti",
      description: "Yumshoq, qaymoqli kokos taʼmli tort.",
    },
    ru: {
      name: "Торт Раффаэлло",
      description: "Нежный сливочный торт с кокосовыми нотками.",
    },
  },
  "dessert-snickers-cake": {
    uz: {
      name: "Snikers torti",
      description: "Karamel va yongʻoq taʼmli boy shokoladli tort.",
    },
    ru: {
      name: "Торт Сникерс",
      description: "Насыщенный шоколадный торт с карамелью и ореховым вкусом.",
    },
  },
  "dessert-eclair": {
    uz: {
      name: "Ekler",
      description: "Shirin krem bilan toʻldirilgan yengil qovurma xamir shirinligi.",
    },
    ru: {
      name: "Эклер",
      description: "Лёгкое заварное пирожное со сладким кремом.",
    },
  },
  "dessert-cheesecake": {
    uz: {
      name: "Chizkeyk",
      description: "Nozik asosli boy, qaymoqli chizkeyk.",
    },
    ru: {
      name: "Чизкейк",
      description: "Нежный сливочный чизкейк на тонкой основе.",
    },
  },
  "dessert-raspberry-choux-pastry": {
    uz: {
      name: "Malinali shu shirinligi",
      description: "Malina taʼmli krem bilan toʻldirilgan nozik qovurma xamir shirinligi.",
    },
    ru: {
      name: "Заварное пирожное с малиной",
      description: "Нежное заварное пирожное с малиновым кремом.",
    },
  },
};

function normLoc(locale) {
  const code = String(locale || "en").toLowerCase().slice(0, 2);
  if (code === "uz" || code === "ru") return code;
  return "en";
}

/**
 * Resolve localized category name & description.
 * Owner-entered Supabase values (`nameUz`/`nameRu`/`descriptionUz`/`descriptionRu`)
 * take precedence over fallback dictionary entries.
 */
export function localizeCategory(cat, locale = "en") {
  if (!cat) return { name: "", description: "" };
  const loc = normLoc(locale);
  if (loc === "en") {
    return { name: cat.name || "", description: cat.description || "" };
  }
  const dbName = loc === "uz" ? cat.nameUz || cat.name_uz : cat.nameRu || cat.name_ru;
  const dbDesc =
    loc === "uz"
      ? cat.descriptionUz || cat.description_uz
      : cat.descriptionRu || cat.description_ru;
  const fb = CATEGORY_TRANSLATIONS[cat.id]?.[loc] || CATEGORY_TRANSLATIONS[cat.slug]?.[loc] || {};
  return {
    name: dbName || fb.name || cat.name || "",
    description: dbDesc || fb.description || cat.description || "",
  };
}

const PRODUCT_NAME_INDEX = new Map();
const PRODUCT_SLUG_INDEX = new Map();
for (const item of MENU_ITEMS) {
  if (item?.id && PRODUCT_TRANSLATIONS[item.id]) {
    if (item.name) {
      const k = item.name.trim().toLowerCase();
      if (!PRODUCT_NAME_INDEX.has(k)) PRODUCT_NAME_INDEX.set(k, item.id);
    }
    if (item.slug && !PRODUCT_SLUG_INDEX.has(item.slug)) {
      PRODUCT_SLUG_INDEX.set(item.slug, item.id);
    }
  }
}

/**
 * Resolve localized product name & description.
 * Preserves owner-entered Supabase values first, then falls back to catalog, then EN.
 */
export function localizeProduct(item, locale = "en") {
  if (!item) return { name: "", description: "" };
  const loc = normLoc(locale);
  if (loc === "en") {
    return { name: item.name || "", description: item.description || "" };
  }
  const dbName = loc === "uz" ? item.nameUz || item.name_uz : item.nameRu || item.name_ru;
  const dbDesc =
    loc === "uz"
      ? item.descriptionUz || item.description_uz
      : item.descriptionRu || item.description_ru;
  const fallbackKey =
    (item.id && PRODUCT_TRANSLATIONS[item.id] && item.id) ||
    (item.product_id && PRODUCT_TRANSLATIONS[item.product_id] && item.product_id) ||
    (item.slug && PRODUCT_TRANSLATIONS[item.slug] && item.slug) ||
    (item.slug && PRODUCT_SLUG_INDEX.get(item.slug)) ||
    (item.name && PRODUCT_NAME_INDEX.get(String(item.name).trim().toLowerCase())) ||
    null;
  const fb = fallbackKey ? PRODUCT_TRANSLATIONS[fallbackKey]?.[loc] || {} : {};
  return {
    name: dbName || fb.name || item.name || "",
    description: dbDesc || fb.description || item.description || "",
  };
}
