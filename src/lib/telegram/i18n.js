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
      "Authentic Uzbek cuisine & Josper charcoal grill in Naperville, IL.\n\n1995 Springbrook Square Dr, #107\nOrder fresh pickup right inside Telegram.",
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
  const isTest = Boolean(params.isTest);

  // Strict simulated TEST notification templates — never claim real food is being prepared or ready for pickup
  if (isTest) {
    const testTemplates = {
      en: {
        receipt_received: {
          title: "Test Receipt Received",
          body: `Simulated test receipt received for order #${orderNum} (${amount}). No real payment occurred.`,
        },
        payment_under_review: {
          title: "Test Payment Under Review",
          body: `Simulated payment for test order #${orderNum} is awaiting admin review. No real money is involved.`,
        },
        payment_approved: {
          title: "Simulated Payment Approved",
          body: `Test payment approved for #${orderNum} (${amount}). No real funds were charged and this order will NOT enter the real kitchen.`,
        },
        payment_rejected: {
          title: "Test Payment Rejected",
          body: `Test payment for #${orderNum} was rejected (simulation).${reason}\nYou may upload another test receipt.`,
        },
        recheck_requested: {
          title: "Test Payment Recheck Requested",
          body: `Recheck simulated for test order #${orderNum}. No real bank transfer is needed.`,
        },
        order_accepted: {
          title: "Simulated Order Accepted",
          body: `Test order #${orderNum} marked ACCEPTED (simulation only — NOT sent to the real kitchen).`,
        },
        preparing: {
          title: "Simulated Status: Preparing",
          body: `Test order #${orderNum} moved to PREPARING (simulation only — NO real food is being prepared).`,
        },
        ready: {
          title: "Simulated Status: Ready for Pickup",
          body: `Test order #${orderNum} moved to READY FOR PICKUP (simulation only — NO real order is waiting for pickup).`,
        },
        completed: {
          title: "Simulated Order Completed",
          body: `Test order #${orderNum} lifecycle COMPLETED (simulation only — no real food or payment occurred).`,
        },
        cancelled: {
          title: "Test Order Cancelled",
          body: `Test order #${orderNum} has been cancelled (simulation).${reason}`,
        },
      },
      uz: {
        receipt_received: {
          title: "Test chek qabul qilindi",
          body: `#${orderNum} test buyurtma (${amount}) uchun simulyatsiya cheki qabul qilindi. Haqiqiy toʻlov amalga oshirilmadi.`,
        },
        payment_under_review: {
          title: "Test toʻlov tekshirilmoqda",
          body: `#${orderNum} test buyurtma toʻlovi admin tekshiruvini kutmoqda. Haqiqiy pul yechilmagan.`,
        },
        payment_approved: {
          title: "Simulyatsiya toʻlov tasdiqlandi",
          body: `#${orderNum} (${amount}) test toʻlovi tasdiqlandi. Haqiqiy mablagʻ olinmadi va buyurtma haqiqiy oshxonaga YUBORILMAYDI.`,
        },
        payment_rejected: {
          title: "Test toʻlov rad etildi",
          body: `#${orderNum} test buyurtma toʻlovi rad etildi (simulyatsiya).${reason}\nYangi test chek yuklashingiz mumkin.`,
        },
        recheck_requested: {
          title: "Test toʻlovni qayta tekshirish",
          body: `#${orderNum} test buyurtma uchun qayta tekshirish simulyatsiya qilindi. Haqiqiy bank oʻtkazmasi kerak emas.`,
        },
        order_accepted: {
          title: "Simulyatsiya: Buyurtma qabul qilindi",
          body: `#${orderNum} test buyurtma QABUL QILINDI (faqat simulyatsiya — haqiqiy oshxonaga yuborilmadi).`,
        },
        preparing: {
          title: "Simulyatsiya: Tayyorlanmoqda",
          body: `#${orderNum} test buyurtma TAYYORLANMOQDA holatiga oʻtdi (faqat simulyatsiya — haqiqiy taom tayyorlanmayapti).`,
        },
        ready: {
          title: "Simulyatsiya: Olib ketishga tayyor",
          body: `#${orderNum} test buyurtma OLIB KETISHGA TAYYOR holatiga oʻtdi (faqat simulyatsiya — haqiqiy buyurtma olib ketish uchun tayyor emas).`,
        },
        completed: {
          title: "Simulyatsiya: Buyurtma yakunlandi",
          body: `#${orderNum} test buyurtma sikli YAKUNLANDI (faqat simulyatsiya — haqiqiy toʻlov va taom boʻlmadi).`,
        },
        cancelled: {
          title: "Test buyurtma bekor qilindi",
          body: `#${orderNum} test buyurtma bekor qilindi (simulyatsiya).${reason}`,
        },
      },
      ru: {
        receipt_received: {
          title: "Тестовый чек получен",
          body: `Получен тестовый чек для заказа #${orderNum} (${amount}). Реальная оплата не производилась.`,
        },
        payment_under_review: {
          title: "Тестовый платёж проверяется",
          body: `Тестовая оплата заказа #${orderNum} ожидает проверки администратором. Реальные деньги не списывались.`,
        },
        payment_approved: {
          title: "Симуляция оплаты подтверждена",
          body: `Тестовая оплата заказа #${orderNum} (${amount}) подтверждена. Деньги не списаны, заказ НЕ передаётся на реальную кухню.`,
        },
        payment_rejected: {
          title: "Тестовая оплата отклонена",
          body: `Тестовая оплата заказа #${orderNum} отклонена (симуляция).${reason}\nВы можете загрузить новый тестовый чек.`,
        },
        recheck_requested: {
          title: "Симуляция повторной проверки",
          body: `Для тестового заказа #${orderNum} запрошена повторная проверка (симуляция). Реальный банковский перевод не требуется.`,
        },
        order_accepted: {
          title: "Симуляция: Заказ принят",
          body: `Тестовый заказ #${orderNum} переведён в статус ПРИНЯТ (только симуляция — на реальную кухню НЕ передан).`,
        },
        preparing: {
          title: "Симуляция: Заказ готовится",
          body: `Тестовый заказ #${orderNum} переведён в статус ГОТОВИТСЯ (только симуляция — реальная еда НЕ готовится).`,
        },
        ready: {
          title: "Симуляция: Готов к выдаче",
          body: `Тестовый заказ #${orderNum} переведён в статус ГОТОВ К ВЫДАЧЕ (только симуляция — реальный заказ НЕ ожидает самовывоза).`,
        },
        completed: {
          title: "Симуляция: Заказ завершён",
          body: `Тестовый заказ #${orderNum} ЗАВЕРШЁН (только симуляция — реальной оплаты и еды не было).`,
        },
        cancelled: {
          title: "Тестовый заказ отменён",
          body: `Тестовый заказ #${orderNum} отменён (симуляция).${reason}`,
        },
      },
    };
    return (
      testTemplates[loc]?.[eventType] ||
      testTemplates.en[eventType] || {
        title: "Test Order Update",
        body: `Simulated update for test order #${orderNum}.`,
      }
    );
  }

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
        body: params.isTest
          ? `Test order ${orderNum} has been accepted (simulated — NOT sent to the real kitchen).`
          : `Order ${orderNum} has been accepted and sent to our kitchen.`,
      },
      preparing: {
        title: "Preparing Your Order",
        body: `Our kitchen is now preparing order ${orderNum}!`,
      },
      ready: {
        title: "Ready for Pickup",
        body: `Order ${orderNum} is hot and ready for pickup at 1995 Springbrook Square Dr, #107!`,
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
        body: params.isTest
          ? `${orderNum} test buyurtma qabul qilindi (simulyatsiya — haqiqiy oshxonaga yuborilmaydi).`
          : `${orderNum} buyurtma qabul qilindi va oshxonaga yuborildi.`,
      },
      preparing: {
        title: "Tayyorlanmoqda",
        body: `${orderNum} buyurtmangiz oshxonada tayyorlanmoqda!`,
      },
      ready: {
        title: "Olib ketishga tayyor",
        body: `${orderNum} buyurtmangiz issiq va olib ketishga tayyor! Manzil: 1995 Springbrook Square Dr, #107.`,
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
        body: params.isTest
          ? `Тестовый заказ ${orderNum} принят (симуляция — на реальную кухню не передаётся).`
          : `Заказ ${orderNum} принят и передан на кухню.`,
      },
      preparing: {
        title: "Заказ готовится",
        body: `Наша кухня готовит заказ ${orderNum}!`,
      },
      ready: {
        title: "Заказ готов к выдаче",
        body: `Заказ ${orderNum} готов к самовывозу по адресу: 1995 Springbrook Square Dr, #107!`,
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

export const STATUS_LABELS = {
  en: {
    pending: "Payment Pending",
    accepted: "Order Accepted",
    preparing: "Preparing",
    ready: "Ready for Pickup",
    completed: "Completed",
    cancelled: "Cancelled",
    AWAITING_PAYMENT: "Awaiting Payment",
    PENDING_REVIEW: "Pending Review",
    APPROVED: "Payment Approved",
    REJECTED: "Payment Rejected",
    RECHECK_REQUIRED: "Recheck Requested",
    CANCELLED: "Cancelled",
  },
  uz: {
    pending: "Toʻlov kutilmoqda",
    accepted: "Qabul qilindi",
    preparing: "Tayyorlanmoqda",
    ready: "Olib ketishga tayyor",
    completed: "Yakunlandi",
    cancelled: "Bekor qilindi",
    AWAITING_PAYMENT: "Toʻlov kutilmoqda",
    PENDING_REVIEW: "Tekshiruvda",
    APPROVED: "Toʻlov tasdiqlandi",
    REJECTED: "Toʻlov rad etildi",
    RECHECK_REQUIRED: "Qayta tekshirish",
    CANCELLED: "Bekor qilindi",
  },
  ru: {
    pending: "Ожидание оплаты",
    accepted: "Заказ принят",
    preparing: "Готовится",
    ready: "Готов к выдаче",
    completed: "Завершён",
    cancelled: "Отменён",
    AWAITING_PAYMENT: "Ожидание оплаты",
    PENDING_REVIEW: "На проверке",
    APPROVED: "Оплата подтверждена",
    REJECTED: "Оплата отклонена",
    RECHECK_REQUIRED: "Повторная проверка",
    CANCELLED: "Отменён",
  },
};

export function formatBotStatus(status, locale = "en") {
  const loc = normalizeLocale(locale);
  return STATUS_LABELS[loc]?.[status] || STATUS_LABELS.en[status] || String(status || "").replace(/_/g, " ");
}

export const ADMIN_BOT_TEXT = {
  en: {
    help: [
      "🔐 Tashkent Grill House — Admin Bot Commands",
      "",
      "/start — Welcome & quick status",
      "/pending — Payments waiting for review",
      "/orders — Active paid orders",
      "/payments — Recent payment submissions",
      "/today — Today's order & payment summary",
      "/revenue — Approved revenue summary",
      "/status — System & database check",
      "/language — Switch language (EN/UZ/RU)",
      "/help — Show this command list",
    ].join("\n"),
    unauthorized: "⛔ Access denied. This bot is strictly for authorized Tashkent Grill House administrators.",
    unauthorizedCb: "Unauthorized: Admin access required.",
    chooseLanguage: "Choose admin bot language:",
    languageSaved: "Admin bot language updated to English.",
    noPending: "✅ No payments pending review.",
    pendingHeader: "⏳ Pending Payment Reviews:",
    noActiveOrders: "No active paid orders right now.",
    noPayments: "No payment records yet.",
    paymentsHeader: "💳 Recent Payments:",
    summaryTitle: "📊 Tashkent Grill House Summary (America/Chicago)",
    todayOrders: "Today's Orders:",
    todayRevenue: "Today's Approved Revenue:",
    totalRevenue: "Total Approved Revenue:",
    systemOk: "🟢 System Operational",
    dbLabel: "Database:",
    productsLabel: "products",
    dbError: "🔴 Database error:",
    confirmReal: "Have you verified that the funds have actually arrived in the restaurant account?",
    confirmTest: "🧪 No real funds are required. Approving will mark this TEST order accepted and keep it BLOCKED from the real kitchen.",
    yesFunds: "✅ Yes, funds received",
    yesTest: "🧪 Yes, approve simulated test",
    goBack: "⬅️ Go back",
    rejectPrompt: "Select rejection reason for",
    notFound: "Payment submission not found.",
    approvedToast: "Payment approved & dispatched to kitchen once!",
    approvedTestToast: "TEST payment approved (blocked from real kitchen)!",
    rejectedToast: "Payment rejected.",
    recheckToast: "Recheck requested.",
    rejectReasons: [
      "Payment not received",
      "Incorrect amount",
      "Invalid receipt",
      "Unreadable receipt",
      "Duplicate receipt",
      "Other reason",
    ],
  },
  uz: {
    help: [
      "🔐 Tashkent Grill House — Admin bot buyruqlari",
      "",
      "/start — Xush kelibsiz va qisqa holat",
      "/pending — Tekshiruv kutayotgan toʻlovlar",
      "/orders — Faol toʻlangan buyurtmalar",
      "/payments — Oxirgi toʻlovlar",
      "/today — Bugungi xulosa",
      "/revenue — Tasdiqlangan daromad",
      "/status — Tizim va baza holati",
      "/language — Tilni oʻzgartirish (EN/UZ/RU)",
      "/help — Yordam",
    ].join("\n"),
    unauthorized: "⛔ Ruxsat yoʻq. Ushbu bot faqat vakolatli Tashkent Grill House administratorlari uchun.",
    unauthorizedCb: "Ruxsat yoʻq: Administrator huquqi kerak.",
    chooseLanguage: "Admin bot tilini tanlang:",
    languageSaved: "Admin bot tili oʻzbek tiliga oʻzgartirildi.",
    noPending: "✅ Tekshiruv kutayotgan toʻlovlar yoʻq.",
    pendingHeader: "⏳ Tekshiruv kutayotgan toʻlovlar:",
    noActiveOrders: "Hozircha faol toʻlangan buyurtmalar yoʻq.",
    noPayments: "Hozircha toʻlov yozuvlari yoʻq.",
    paymentsHeader: "💳 Oxirgi toʻlovlar:",
    summaryTitle: "📊 Tashkent Grill House xulosasi (America/Chicago)",
    todayOrders: "Bugungi buyurtmalar:",
    todayRevenue: "Bugungi tasdiqlangan daromad:",
    totalRevenue: "Jami tasdiqlangan daromad:",
    systemOk: "🟢 Tizim ishlamoqda",
    dbLabel: "Baza:",
    productsLabel: "taom",
    dbError: "🔴 Baza xatosi:",
    confirmReal: "Mablagʻ haqiqatan ham restoran hisobiga kelib tushganini tekshirdingizmi?",
    confirmTest: "🧪 Haqiqiy pul kerak emas. Tasdiqlash ushbu TEST buyurtmani qabul qiladi va haqiqiy oshxonadan BLOKLANGAN holda saqlaydi.",
    yesFunds: "✅ Ha, pul keldi",
    yesTest: "🧪 Ha, testni tasdiqlash",
    goBack: "⬅️ Orqaga",
    rejectPrompt: "Rad etish sababini tanlang:",
    notFound: "Toʻlov arizasi topilmadi.",
    approvedToast: "Toʻlov tasdiqlandi va oshxonaga yuborildi!",
    approvedTestToast: "TEST toʻlov tasdiqlandi (haqiqiy oshxonaga yuborilmaydi)!",
    rejectedToast: "Toʻlov rad etildi.",
    recheckToast: "Qayta tekshirish soʻraldi.",
    rejectReasons: [
      "Toʻlov kelib tushmadi",
      "Summa notoʻgʻri",
      "Chek yaroqsiz",
      "Chek oʻqilmaydi",
      "Takroriy chek",
      "Boshqa sabab",
    ],
  },
  ru: {
    help: [
      "🔐 Tashkent Grill House — Команды админ-бота",
      "",
      "/start — Приветствие и статус",
      "/pending — Оплаты на проверке",
      "/orders — Активные оплаченные заказы",
      "/payments — Последние оплаты",
      "/today — Сводка за сегодня",
      "/revenue — Подтверждённая выручка",
      "/status — Проверка системы и базы",
      "/language — Сменить язык (EN/UZ/RU)",
      "/help — Показать список команд",
    ].join("\n"),
    unauthorized: "⛔ Доступ запрещён. Этот бот предназначен только для авторизованных администраторов Tashkent Grill House.",
    unauthorizedCb: "Нет доступа: требуются права администратора.",
    chooseLanguage: "Выберите язык админ-бота:",
    languageSaved: "Язык админ-бота изменён на русский.",
    noPending: "✅ Нет оплат, ожидающих проверки.",
    pendingHeader: "⏳ Оплаты на проверке:",
    noActiveOrders: "Сейчас нет активных оплаченных заказов.",
    noPayments: "Записей об оплатах пока нет.",
    paymentsHeader: "💳 Последние оплаты:",
    summaryTitle: "📊 Сводка Tashkent Grill House (America/Chicago)",
    todayOrders: "Заказы сегодня:",
    todayRevenue: "Выручка сегодня:",
    totalRevenue: "Общая выручка:",
    systemOk: "🟢 Система работает",
    dbLabel: "База:",
    productsLabel: "блюд",
    dbError: "🔴 Ошибка базы:",
    confirmReal: "Вы проверили, что средства фактически поступили на счёт ресторана?",
    confirmTest: "🧪 Реальные деньги не требуются. Подтверждение отметит ТЕСТОВЫЙ заказ принятым и оставит его ЗАБЛОКИРОВАННЫМ для реальной кухни.",
    yesFunds: "✅ Да, деньги поступили",
    yesTest: "🧪 Да, подтвердить тест",
    goBack: "⬅️ Назад",
    rejectPrompt: "Выберите причину отклонения для",
    notFound: "Заявка на оплату не найдена.",
    approvedToast: "Оплата подтверждена и отправлена на кухню!",
    approvedTestToast: "ТЕСТОВАЯ оплата подтверждена (кухня заблокирована)!",
    rejectedToast: "Оплата отклонена.",
    recheckToast: "Запрошена повторная проверка.",
    rejectReasons: [
      "Оплата не поступила",
      "Неверная сумма",
      "Недействительный чек",
      "Нечитаемый чек",
      "Повторный чек",
      "Другая причина",
    ],
  },
};
