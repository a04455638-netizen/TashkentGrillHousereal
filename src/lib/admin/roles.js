export const ADMIN_ROLES = {
  OWNER: "owner",
  MANAGER: "manager",
  KITCHEN: "kitchen",
  DEVELOPER: "developer",
};

export const ROLE_LABELS = {
  owner: "Owner",
  manager: "Manager",
  kitchen: "Kitchen",
  developer: "Developer",
};

export function hasRole(role, allowedRoles = []) {
  if (!role) return false;
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.includes(role);
}

export const PERMISSIONS = {
  dashboard: ["owner", "manager", "kitchen", "developer"],
  orders: ["owner", "manager", "kitchen"],
  payments: ["owner", "manager"],
  menu: ["owner", "manager", "developer"],
  categories: ["owner", "manager", "developer"],
  customers: ["owner", "manager"],
  analytics: ["owner", "manager"],
  gallery: ["owner", "manager", "developer"],
  settings: ["owner", "developer"],
  paymentSettings: ["owner"],
  staff: ["owner"],
  system: ["owner", "developer"],
};

export function canAccess(role, section) {
  return hasRole(role, PERMISSIONS[section] || ["owner"]);
}
