/**
 * Localized messages for Bot 1 (Customer Mini App) and automatic notifications.
 * Supports: English (en), Uzbek (uz), Russian (ru).
 */

export const SUPPORTED_LOCALES = ["en", "uz", "ru"];

export function normalizeLocale(input) {
  const code = String(input || "").toLowerCase().slice(0, 2);
  if (code === "uz" || code === "ru" || code === "en") return code;
  return "en";
}

export const BOT_TEXT = {
  en: {
    welcomeTitle: "Welcome to Tashkent Grill House!",
    welcomeBody:
      "Authentic Uzbek cuisine & Josper charcoal grill in Naperville, IL.\n\n1995 Springbrook Square Dr, #107\nOrder fresh pickup or delivery right inside Telegram.",
    btnOpenMenu: "🍽 Open Menu",
    btnMyOrders: "🧾 My Orders",
    btnContact: "📍 Contact Restaurant",
    btnLanguage: "🌐 Language",
    chooseLanguage: "Choose your preferred language:",
    languageSaved: "Language updated to English.",
    contactBody:
      "📍 Tashkent Grill House\n1995 Springbrook Square Dr, #107\nNaperville, IL 60564, USA\n\nTap Open Menu to browse dishes and place an order.",
    helpBody:
      "Available commands:\n/start — Welcome & menu\n/menu — Open ordering menu\n/orders — View your orders\n/contact — Restaurant location\n/language — Change language (EN/UZ/RU)\n/help — Show this help message",
    noOrders: "You have no orders linked to this Telegram account yet. Tap Open Menu to place your first order!",
    ordersHeader: "Your Recent Orders:",
    menuPrompt: "Tap below to open the Tashkent Grill House ordering menu:",
  },
  uz: {
    welcomeTitle: "Tashkent Grill House ga xush kelibsiz!",
    welcomeBody:
      "Naperville, IL da haqiqiy oʻzbek taomlari va Josper koʻmir grili.\n\n1995 Springbrook Square Dr, #107\nTelegram ichida qulay buyurtma bering.",
    btnOpenMenu: "🍽 Menyuni ochish",
    btnMyOrders: "🧾 Buyurtmalarim",
    btnContact: "📍 Bogʻlanish",
    btnLanguage: "🌐 Til",
    chooseLanguage: "Tilni tanlang:",
    languageSaved: "Til oʻzbek tiliga oʻzgartirildi.",
    contactBody:
      "📍 Tashkent Grill House\n1995 Springbrook Square Dr, #107\nNaperville, IL 60564, USA\n\nTaomlarni koʻrish uchun Menyuni oching.",
    helpBody:
      "Mavjud buyruqlar:\n/start — Asosiy menyu\n/menu — Buyurtma menyusini ochish\n/orders — Buyurtmalaringiz\n/contact — Manzil va aloqa\n/language — Tilni oʻzgartirish (EN/UZ/RU)\n/help — Yordam",
    noOrders: "Ushbu Telegram akkauntga bogʻlangan buyurtmalar hozircha yoʻq.",
    ordersHeader: "Soʻnggi buyurtmalaringiz:",
    menuPrompt: "Buyurtma berish uchun menyuni oching:",
  },
  ru: {
    welcomeTitle: "Добро пожаловать в Tashkent Grill House!",
    welcomeBody:
      "Аутентичная узбекская кухня и гриль Josper в Naperville, IL.\n\n1995 Springbrook Square Dr, #107\nЗаказывайте прямо в Telegram.",
    btnOpenMenu: "🍽 Открыть меню",
    btnMyOrders: "🧾 Мои заказы",
    btnContact: "📍 Контакты",
    btnLanguage: "🌐 Язык",
    chooseLanguage: "Выберите язык:",
    languageSaved: "Язык изменён на русский.",
    contactBody:
      "📍 Tashkent Grill House\n1995 Springbrook Square Dr, #107\nNaperville, IL 60564, USA\n\nОткройте меню для просмотра блюд и оформления заказа.",
    helpBody:
      "Доступные команды:\n/start — Главное меню\n/menu — Открыть меню\n/orders — Мои заказы\n/contact — Адрес и контакты\n/language — Сменить язык (EN/UZ/RU)\n/help — Помощь",
    noOrders: "У этого аккаунта Telegram пока нет заказов.",
    ordersHeader: "Ваши последние заказы:",
    menuPrompt: "Нажмите ниже, чтобы открыть меню:",
  },
};

export function getCustomerNotificationTemplate(eventType, locale = "en", params = {}) {
  const loc = normalizeLocale(locale);
  const orderNum = params.orderNumber || "";
  const amount = params.amountFormatted || "";
  const reason = params.reason ? `\n${params.reason}` : "";

  const templates = {
    en: {
      receipt_received: {
        title: "Receipt Received",
        body: `We received your payment receipt for order ${orderNum} (${amount}).`,
      },
      payment_under_review: {
        title: "Payment Under Review",
        body: `Your payment for order ${orderNum} is being verified. Please wait for confirmation.`,
      },
      payment_approved: {
        title: "Payment Confirmed!",
        body: `Payment confirmed for order ${orderNum} (${amount})! Your order has been accepted.`,
      },
      payment_rejected: {
        title: "Payment Could Not Be Verified",
        body: `We could not verify your payment for order ${orderNum}.${reason}\nPlease check your transfer and upload the correct receipt.`,
      },
      recheck_requested: {
        title: "Payment Recheck Needed",
        body: `We have not received payment for order ${orderNum} yet. Please check your bank transaction status. If you have already been charged, do not send another payment — contact the restaurant for assistance.`,
      },
      order_accepted: {
        title: "Order Accepted",
        body: `Order ${orderNum} has been accepted and sent to our kitchen.`,
      },
      preparing: {
        title: "Preparing Your Order",
        body: `Our kitchen is now preparing order ${orderNum}!`,
      },
      ready: {
        title: params.fulfillmentType === "delivery" ? "Order Ready for Dispatch" : "Ready for Pickup",
        body:
          params.fulfillmentType === "delivery"
            ? `Order ${orderNum} is packed and ready for delivery.`
            : `Order ${orderNum} is hot and ready for pickup!`,
      },
      out_for_delivery: {
        title: "Out for Delivery",
        body: `Order ${orderNum} is on the way to you!`,
      },
      completed: {
        title: "Order Completed",
        body: `Thank you for ordering from Tashkent Grill House! Order ${orderNum} is complete.`,
      },
      cancelled: {
        title: "Order Cancelled",
        body: `Order ${orderNum} has been cancelled.${reason}`,
      },
    },
    uz: {
      receipt_received: {
        title: "Chek qabul qilindi",
        body: `${orderNum} buyurtma (${amount}) uchun toʻlov chekingiz qabul qilindi.`,
      },
      payment_under_review: {
        title: "Toʻlov tekshirilmoqda",
        body: `${orderNum} buyurtma toʻlovi tekshirilmoqda. Iltimos, tasdiqlashni kuting.`,
      },
      payment_approved: {
        title: "Toʻlov tasdiqlandi!",
        body: `${orderNum} buyurtma (${amount}) toʻlovi tasdiqlandi! Buyurtmangiz qabul qilindi.`,
      },
      payment_rejected: {
        title: "Toʻlov tasdiqlanmadi",
        body: `${orderNum} buyurtma toʻlovini tasdiqlay olmadik.${reason}\nIltimos, toʻlovni tekshiring va toʻgʻri chekni yuklang.`,
      },
      recheck_requested: {
        title: "Toʻlovni qayta tekshirish",
        body: `${orderNum} buyurtma uchun toʻlov hali koʻrinmayapti. Bank oʻtkazmangiz holatini tekshiring. Agar pul yechib olingan boʻlsa, qayta toʻlov qilmang — restoran bilan bogʻlaning.`,
      },
      order_accepted: {
        title: "Buyurtma qabul qilindi",
        body: `${orderNum} buyurtma qabul qilindi va oshxonaga yuborildi.`,
      },
      preparing: {
        title: "Tayyorlanmoqda",
        body: `${orderNum} buyurtmangiz oshxonada tayyorlanmoqda!`,
      },
      ready: {
        title: params.fulfillmentType === "delivery" ? "Yetkazishga tayyor" : "Olib ketishga tayyor",
        body:
          params.fulfillmentType === "delivery"
            ? `${orderNum} buyurtmangiz yetkazish uchun tayyor.`
            : `${orderNum} buyurtmangiz olib ketishga tayyor!`,
      },
      out_for_delivery: {
        title: "Yoʻlda",
        body: `${orderNum} buyurtmangiz sizga yetkazilmoqda!`,
      },
      completed: {
        title: "Buyurtma yakunlandi",
        body: `Tashkent Grill House ni tanlaganingiz uchun rahmat! ${orderNum} buyurtma yakunlandi.`,
      },
      cancelled: {
        title: "Buyurtma bekor qilindi",
        body: `${orderNum} buyurtma bekor qilindi.${reason}`,
      },
    },
    ru: {
      receipt_received: {
        title: "Чек получен",
        body: `Мы получили чек об оплате заказа ${orderNum} (${amount}).`,
      },
      payment_under_review: {
        title: "Платёж проверяется",
        body: `Оплата заказа ${orderNum} проверяется. Пожалуйста, ожидайте подтверждения.`,
      },
      payment_approved: {
        title: "Оплата подтверждена!",
        body: `Оплата заказа ${orderNum} (${amount}) подтверждена! Заказ принят.`,
      },
      payment_rejected: {
        title: "Не удалось подтвердить оплату",
        body: `Мы не смогли подтвердить оплату заказа ${orderNum}.${reason}\nПроверьте перевод и загрузите корректный чек.`,
      },
      recheck_requested: {
        title: "Требуется проверка перевода",
        body: `Оплата по заказу ${orderNum} пока не поступила. Проверьте статус транзакции в банке. Если средства уже списаны, не отправляйте повторный платёж — свяжитесь с рестораном.`,
      },
      order_accepted: {
        title: "Заказ принят",
        body: `Заказ ${orderNum} принят и передан на кухню.`,
      },
      preparing: {
        title: "Заказ готовится",
        body: `Наша кухня готовит заказ ${orderNum}!`,
      },
      ready: {
        title: params.fulfillmentType === "delivery" ? "Заказ готов к отправке" : "Заказ готов к выдаче",
        body:
          params.fulfillmentType === "delivery"
            ? `Заказ ${orderNum} собран и готов к доставке.`
            : `Заказ ${orderNum} готов к самовывозу!`,
      },
      out_for_delivery: {
        title: "В пути",
        body: `Заказ ${orderNum} уже едет к вам!`,
      },
      completed: {
        title: "Заказ завершён",
        body: `Спасибо за заказ в Tashkent Grill House! Заказ ${orderNum} завершён.`,
      },
      cancelled: {
        title: "Заказ отменён",
        body: `Заказ ${orderNum} отменён.${reason}`,
      },
    },
  };

  return templates[loc]?.[eventType] || templates.en[eventType] || {
    title: "Order Update",
    body: `Order ${orderNum} updated.`,
  };
}
