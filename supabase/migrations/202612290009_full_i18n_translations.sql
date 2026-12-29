-- =============================================================================
-- Tashkent Grill House — Incremental Migration 0009:
-- FULL EN / UZ (Latin) / RU MENU & CATEGORY LOCALIZATION
--
-- Non-destructive & idempotent:
--   - Adds description_uz and description_ru to categories & products.
--   - Fills ONLY missing/empty translations (preserves owner-entered values
--     such as Achichuk Salad's existing UZ/RU names).
--   - Does NOT modify prices, availability, previous migrations, or orders.
-- =============================================================================

alter table public.categories
  add column if not exists description_uz text,
  add column if not exists description_ru text;

alter table public.products
  add column if not exists description_uz text,
  add column if not exists description_ru text;

-- ─── Categories (8) ───────────────────────────────────────────────────────────
update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Gazaklar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Закуски' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Sovuq gazaklar, tuzlamalar, pishiriqlar va anʼanaviy non.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Холодные закуски, соленья, выпечка и традиционный хлеб.' else description_ru end
where id = 'appetizers';

update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Shoʻrvalar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Супы' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Toʻyimli Markaziy Osiyo shoʻrvalari va anʼanaviy uy taomlari.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Наваристые среднеазиатские бульоны и традиционные домашние супы.' else description_ru end
where id = 'soups';

update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Bolalar menyusi' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Детское меню' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Emin va Safiadan — kichik mehmonlar uchun sevimli taomlar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'От Эмина и Сафии — любимые блюда для маленьких гостей.' else description_ru end
where id = 'kids-menu';

update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Asosiy taomlar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Основные блюда' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Maxsus palov, qoʻlda choʻzilgan lagʻmon, manti va goʻshtli taomlar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Фирменный плов, тянутая лапша, манты на пару и жаркое.' else description_ru end
where id = 'main-courses';

update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Grilda pishirilgan taomlar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Блюда на гриле' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Tabiiy yogʻoch koʻmirida Josper grilida pishirilgan.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Приготовлено на гриле Josper на натуральных древесных углях.' else description_ru end
where id = 'from-the-grill';

update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Salatlar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Салаты' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yangi, issiq va anʼanaviy salatlar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Свежие, тёплые и авторские салаты холодного цеха.' else description_ru end
where id = 'salads';

update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Garnirlar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Гарниры' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Har qanday asosiy yoki gril taomga mos qoʻshimchalar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Дополнения к любым основным блюдам и блюдам с гриля.' else description_ru end
where id = 'sides';

update public.categories set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Shirinliklar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Десерты' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Qavatli asal tortlari va klassik shirinliklar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Слоёные медовики и классические кондитерские изделия.' else description_ru end
where id = 'desserts';

-- ─── Products (55) ────────────────────────────────────────────────────────────
update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Toshkentcha suzma' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Сузьма по-ташкентски' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Tetiklantiruvchi nordon taʼmli anʼanaviy quyuq suzma.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционная густая, нежная сузьма с освежающей кислинкой.' else description_ru end
where id = 'app-tashkent-style-suzma';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Baqlajon ruletlari' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Рулетики из баклажанов' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Mazali ichlik bilan oʻralgan yumshoq baqlajon boʻlaklari.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежные ломтики баклажана с пикантной начинкой.' else description_ru end
where id = 'app-eggplant-rolls';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Tuzlamalar assortisi' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Ассорти солений' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Anʼanaviy tuzlangan sabzavotlarning mazali toʻplami.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Ароматный набор традиционных маринованных и солёных овощей.' else description_ru end
where id = 'app-assorted-pickles';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Ajaricha xachapuri' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Хачапури по-аджарски' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Eritilgan pishloq va tuxum bilan toʻldirilgan qayiqcha shaklidagi gruzin noni.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Грузинская лодочка из теста с расплавленным сыром и яйцом.' else description_ru end
where id = 'app-adjarian-khachapuri';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Imeretincha xachapuri' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Хачапури по-имеретински' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Toʻyimli eritilgan pishloq solingan yumshoq gruzin noni.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Мягкая грузинская лепёшка, щедро начинённая расплавленным сыром.' else description_ru end
where id = 'app-imeretian-khachapuri';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Somsa' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Самса' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Mazali ichlik bilan toʻldirilgan oltinrang qatlama pishiriq.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Золотистая слоёная выпечка с сочной пикантной начинкой.' else description_ru end
where id = 'app-samsa';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Doʻlma' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Долма' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Ziravorli mazali ichlik bilan toʻldirilgan anʼanaviy sabzavotli taom.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционное блюдо с ароматной начинкой со специями.' else description_ru end
where id = 'app-dolma';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Qazi (4 boʻlak)' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Казы (4 шт.)' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Boʻlaklab tortiladigan anʼanaviy kolbasa.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционная колбаса, подаётся в нарезке.' else description_ru end
where id = 'app-kazy-4-pcs';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Oʻzbek noni (Lepeshka)' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Узбекская лепёшка' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Anʼanaviy oʻzbek noni.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционная узбекская лепёшка.' else description_ru end
where id = 'app-uzbek-flatbread-lepeshka';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Qoʻy goʻshtli shoʻrva' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Шурпа из баранины' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Sabzavotlar va xushboʻy bulyon bilan tayyorlangan toʻyimli Markaziy Osiyo qoʻy goʻshtli shoʻrvasi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Наваристый среднеазиатский суп из баранины с овощами и ароматным бульоном.' else description_ru end
where id = 'soup-lamb-shurpa';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Mol goʻshtli borsh' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Борщ с говядиной' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq mol goʻshti va sabzavotlar bilan tayyorlangan anʼanaviy lavlagili shoʻrva.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционный свекольный суп с нежной говядиной и овощами.' else description_ru end
where id = 'soup-beef-borscht';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Qaymoqli yasmiq shoʻrvasi' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Крем-суп из чечевицы' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Nozik ziravorlar bilan tayyorlangan yumshoq va iliq yasmiq shoʻrvasi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежный, согревающий суп из чечевицы с деликатными специями.' else description_ru end
where id = 'soup-creamy-lentil-soup';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Chuchvara shoʻrva' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Суп с пельменями' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Iliq va xushboʻy bulyonda tortiladigan chuchvaralar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Пельмени в горячем ароматном бульоне.' else description_ru end
where id = 'soup-dumpling-soup';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Mastava bochka' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Мастава в бочонке' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Sabzavotlar va boy taʼmga ega toʻyimli oʻzbek guruchli shoʻrvasi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Сытный узбекский рисовый суп с овощами и насыщенным вкусом.' else description_ru end
where id = 'soup-mastava-bochka';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Tovuq naggetslari (6 dona)' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Куриные наггетсы (6 шт.)' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Qarsildoq, oltinrang tovuq boʻlakchalari.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Хрустящие золотистые кусочки курицы.' else description_ru end
where id = 'kids-chicken-nuggets-6-pcs';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Tovuqli lapsha' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Лапша с курицей' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq tovuq goʻshtli ugra.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Лапша с нежной курицей.' else description_ru end
where id = 'kids-noodles-with-chicken';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Kartoshka fri' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Картофель фри' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Klassik oltinrang, qarsildoq va mazali kartoshka fri.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Классический золотистый хрустящий картофель фри.' else description_ru end
where id = 'kids-french-fries';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Bolalar chuchvara shoʻrvasi' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Суп с чучварой' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Iliq va mazali bulyonda tortiladigan kichik oʻzbek chuchvaralari.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Миниатюрные узбекские пельмени в тёплом наваристом бульоне.' else description_ru end
where id = 'kids-chuchvara-dumpling-soup';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Muzqaymoq' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Мороженое' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Vanil, shokolad yoki qulupnay taʼmli.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Ванильное, шоколадное или клубничное.' else description_ru end
where id = 'kids-ice-cream';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Toshkent palovi' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Ташкентский плов' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq goʻsht, sabzi va xushboʻy ziravorlar bilan tayyorlangan anʼanaviy oʻzbek palovi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционный узбекский плов с нежным мясом, морковью и ароматными специями.' else description_ru end
where id = 'main-tashkent-plov';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Palov kombo' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Плов комбо' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Qazi bilan tortiladigan Toshkent palovi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Ташкентский плов с подачей казы.' else description_ru end
where id = 'main-plov-combo';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Lagʻmon' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Лагман' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Goʻsht va sabzavotli mazali qaylada qoʻlda choʻzilgan ugra.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Тянутая вручную лапша с мясом и овощами в ароматном соусе.' else description_ru end
where id = 'main-lagman';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Qovurma lagʻmon' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Жареный лагман' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Goʻsht va sabzavotlar bilan qovurilgan ugra.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Обжаренная лапша с мясом и овощами.' else description_ru end
where id = 'main-fried-lagman';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Qoʻy goʻshtli manti (4 dona)' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Манты с бараниной (4 шт.)' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Shirali, ziravorli qoʻy goʻshti solingan bugʻda pishirilgan manti.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Приготовленные на пару манты с сочной пряной бараниной.' else description_ru end
where id = 'main-lamb-manti-4-pcs';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Mol goʻshtli xinkali (3 dona)' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Хинкали с говядиной (3 шт.)' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Ziravorli mol goʻshti va xushboʻy bulyon bilan toʻldirilgan anʼanaviy gruzin xinkalilari.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционные грузинские хинкали с пряной говядиной и ароматным бульоном.' else description_ru end
where id = 'main-beef-khinkali-3-pcs';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Befstroganov' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Бефстроганов' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Boy qaymoqli qoʻziqorin sousidagi yumshoq mol goʻshti.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежная говядина в насыщенном сливочно-грибном соусе.' else description_ru end
where id = 'main-beef-stroganoff';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Beshbarmoq' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Бешбармак' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq goʻsht va qoʻlda tayyorlangan xamirdan iborat anʼanaviy Markaziy Osiyo taomi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционное среднеазиатское блюдо из нежного мяса и домашней лапши.' else description_ru end
where id = 'main-beshbarmak';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Buzoq goʻshtli qurutob' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Курутоб с телятиной' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq buzoq goʻshti va boy taʼmli anʼanaviy Markaziy Osiyo taomi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционное среднеазиатское блюдо с нежной телятиной и насыщенным вкусом.' else description_ru end
where id = 'main-veal-qurutob';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Tovuq tabaka' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Цыплёнок табака' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Oltinrang va qarsildoq boʻlguncha qovurilgan gruzincha yassilangan tovuq.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционный грузинский сплющенный цыплёнок, обжаренный до золотистой корочки.' else description_ru end
where id = 'main-chicken-tabaka';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Kartoshkali maxsus qoʻy goʻshti' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Фирменная баранина с картофелем' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Kartoshka bilan tortiladigan yumshoq qoʻy goʻshti.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежная баранина с картофелем.' else description_ru end
where id = 'main-lamb-special-with-potatoes';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Sabzavotli qoʻy qovurgʻalari' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Каре ягнёнка с овощами' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq sabzavotlar bilan tortiladigan shirali gril qoʻy qovurgʻalari.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Сочные бараньи рёбрышки на гриле с нежными овощами.' else description_ru end
where id = 'grill-rack-of-lamb-with-vegetables';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Sabzavotli Ribay steyk' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Стейк рибай с овощами' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Sabzavotlar bilan tortiladigan shirali, mukammal pishirilgan ribay steyk.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Сочный, идеально прожаренный стейк рибай с овощами.' else description_ru end
where id = 'grill-ribeye-steak-with-vegetables';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Grilda pishirilgan tovuq soni' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Куриное бедро на гриле' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Oltinrang qobiq bilan grilda pishirilgan yumshoq va shirali tovuq soni.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежное, сочное куриное бедро, обжаренное на гриле до золотистой корочки.' else description_ru end
where id = 'grill-grilled-chicken-thigh';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Grilda pishirilgan losos' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Лосось на гриле' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Mazali va yumshoq qilib grilda pishirilgan losos.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежно приготовленный на гриле лосось с ароматной сочной серединой.' else description_ru end
where id = 'grill-grilled-salmon';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Toshkent assorti gril lagani' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Ташкентское гриль-ассорти' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Qoʻy qovurgʻalari, steyk, tovuq sonlari, losos, gril sabzavotlar va guruch.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Каре ягнёнка, стейк, куриные бёдра, лосось, овощи на гриле и рис.' else description_ru end
where id = 'grill-tashkent-mixed-grill-platter';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Issiq buzoq goʻshtli salat' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Тёплый салат с телятиной' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yangi sabzavotlar bilan issiq tortiladigan yumshoq buzoq goʻshti.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежная телятина, подаётся тёплой со свежими овощами.' else description_ru end
where id = 'salad-warm-veal-salad';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Grek salati' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Греческий салат' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Qarsildoq sabzavotlar va feta pishlogʻining tetiklantiruvchi aralashmasi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Освежающий микс хрустящих овощей и сыра фета.' else description_ru end
where id = 'salad-greek-salad';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Tovuq yoki lososli Sezar salati' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Салат Цезарь с курицей или лососем' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Tanlovingizga koʻra tovuq yoki losos bilan bezatilgan klassik Sezar salati.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Классический салат Цезарь с курицей или лососем на ваш выбор.' else description_ru end
where id = 'salad-caesar-salad-with-chicken-or-salmon';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Strachatella bilan qarsildoq baqlajon' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Хрустящий баклажан со страчателлой' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Qaymoqli strachatella pishlogʻi bilan uygʻunlashgan oltinrang qarsildoq baqlajon.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Золотистый хрустящий баклажан в сочетании с нежным сыром страчателла.' else description_ru end
where id = 'salad-crispy-eggplant-with-stracciatella';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Toshkent salati' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Салат Ташкент' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yorqin va mazali taʼmga ega oʻzbekcha anʼanaviy salat.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционный салат в узбекском стиле с выразительным насыщенным вкусом.' else description_ru end
where id = 'salad-tashkent-salad';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Lazzat salati (Vegetarian)' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Салат Лаззат (вегетарианский)' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yangi masalliqlardan tayyorlangan mazali vegetarian salat.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Ароматный вегетарианский салат из свежих ингредиентов.' else description_ru end
where id = 'salad-lazzat-salad-vegetarian';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Achchiq-chuchuk salati' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Салат Ачичук' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yupqa toʻgʻralgan pomidor va piyozdan tayyorlangan anʼanaviy oʻzbek salati.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Традиционный узбекский салат из тонко нарезанных томатов и лука.' else description_ru end
where id = 'salad-achichuk-salad';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Burrata salati' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Салат с бурратой' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Boy qaymoqli burrata pishlogʻi bilan tortiladigan yangi sabzavotlar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Свежие овощи в сочетании с нежным сливочным сыром буррата.' else description_ru end
where id = 'salad-burrata-salad';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Chiroqchi salati' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Салат Чирокчи' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yorqin taʼmga ega tetiklantiruvchi anʼanaviy salat.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Освежающий традиционный салат с ярким вкусом.' else description_ru end
where id = 'salad-chiroqchi-salad';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Bugʻda pishirilgan guruch' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Рис на пару' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Mukammal pishirilgan yengil va dona-dona guruch.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Лёгкий рассыпчатый рис, идеально приготовленный на пару.' else description_ru end
where id = 'side-steamed-rice';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Kartoshka fri' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Картофель фри' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Ichi yumshoq, oltinrang qarsildoq kartoshka fri.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Золотистый хрустящий картофель фри с нежной серединой.' else description_ru end
where id = 'side-french-fries';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Kartoshka pyure' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Картофельное пюре' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Mayin, qaymoqli kartoshka pyuresi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежное сливочное картофельное пюре.' else description_ru end
where id = 'side-mashed-potatoes';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Gril sabzavotlar' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Овощи на гриле' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq boʻlguncha grilda pishirilgan mavsumiy sabzavotlar.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Сезонные овощи, запечённые на гриле до мягкости.' else description_ru end
where id = 'side-grilled-vegetables';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Sparja' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Спаржа' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Oddiy va mazali tayyorlangan yumshoq sparja.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежная спаржа простого приготовления.' else description_ru end
where id = 'side-asparagus';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Medovik asal torti' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Медовик' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Mayin kremli qavatma asal torti.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежные медовые коржи с лёгким сливочным кремом.' else description_ru end
where id = 'dessert-medovik-honey-cake';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Raffaello torti' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Торт Раффаэлло' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Yumshoq, qaymoqli kokos taʼmli tort.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежный сливочный торт с кокосовыми нотками.' else description_ru end
where id = 'dessert-raffaello-cake';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Snikers torti' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Торт Сникерс' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Karamel va yongʻoq taʼmli boy shokoladli tort.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Насыщенный шоколадный торт с карамелью и ореховым вкусом.' else description_ru end
where id = 'dessert-snickers-cake';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Ekler' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Эклер' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Shirin krem bilan toʻldirilgan yengil qovurma xamir shirinligi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Лёгкое заварное пирожное со сладким кремом.' else description_ru end
where id = 'dessert-eclair';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Chizkeyk' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Чизкейк' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Nozik asosli boy, qaymoqli chizkeyk.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежный сливочный чизкейк на тонкой основе.' else description_ru end
where id = 'dessert-cheesecake';

update public.products set
  name_uz = case when nullif(trim(name_uz), '') is null then 'Malinali shu shirinligi' else name_uz end,
  name_ru = case when nullif(trim(name_ru), '') is null then 'Заварное пирожное с малиной' else name_ru end,
  description_uz = case when nullif(trim(description_uz), '') is null then 'Malina taʼmli krem bilan toʻldirilgan nozik qovurma xamir shirinligi.' else description_uz end,
  description_ru = case when nullif(trim(description_ru), '') is null then 'Нежное заварное пирожное с малиновым кремом.' else description_ru end
where id = 'dessert-raspberry-choux-pastry';
