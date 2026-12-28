export const ADMIN_LOCALES = [
  { code: "en", label: "EN", name: "English" },
  { code: "uz", label: "UZ", name: "Oʻzbekcha" },
  { code: "ru", label: "RU", name: "Русский" },
];

export const ADMIN_MESSAGES = {
  en: {
    brandLabel: "Admin Panel",
    logout: "Sign Out",
    viewStore: "View Website",
    nav: {
      dashboard: "Dashboard",
      orders: "Orders",
      payments: "Payments",
      menu: "Menu",
      categories: "Categories",
      customers: "Customers",
      analytics: "Analytics",
      gallery: "Content",
      settings: "Settings",
      staff: "Staff",
      system: "System Health",
    },
    quickActions: {
      addDish: "Add New Dish",
      manageMenu: "Manage Menu",
      reviewPayments: "Review Payments",
      viewOrders: "View Orders",
      pauseOrdering: "Pause Ordering",
      resumeOrdering: "Resume Ordering",
    },
  },
  uz: {
    brandLabel: "Boshqaruv paneli",
    logout: "Chiqish",
    viewStore: "Saytni koʻrish",
    nav: {
      dashboard: "Asosiy",
      orders: "Buyurtmalar",
      payments: "Toʻlovlar",
      menu: "Menyu",
      categories: "Boʻlimlar",
      customers: "Mijozlar",
      analytics: "Statistika",
      gallery: "Kontent",
      settings: "Sozlamalar",
      staff: "Xodimlar",
      system: "Tizim holati",
    },
    quickActions: {
      addDish: "Yangi taom qoʻshish",
      manageMenu: "Menyuni boshqarish",
      reviewPayments: "Toʻlovlarni tekshirish",
      viewOrders: "Buyurtmalarni koʻrish",
      pauseOrdering: "Buyurtmani toʻxtatish",
      resumeOrdering: "Buyurtmani davom ettirish",
    },
  },
  ru: {
    brandLabel: "Панель управления",
    logout: "Выйти",
    viewStore: "Открыть сайт",
    nav: {
      dashboard: "Главная",
      orders: "Заказы",
      payments: "Оплаты",
      menu: "Меню",
      categories: "Категории",
      customers: "Клиенты",
      analytics: "Аналитика",
      gallery: "Контент",
      settings: "Настройки",
      staff: "Персонал",
      system: "Состояние",
    },
    quickActions: {
      addDish: "Добавить блюдо",
      manageMenu: "Управление меню",
      reviewPayments: "Проверить оплаты",
      viewOrders: "Смотреть заказы",
      pauseOrdering: "Пауза заказов",
      resumeOrdering: "Возобновить заказы",
    },
  },
};

export function getAdminMessages(locale = "en") {
  return ADMIN_MESSAGES[locale] || ADMIN_MESSAGES.en;
}
