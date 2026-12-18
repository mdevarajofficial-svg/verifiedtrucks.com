export const ADMIN_EMAILS = [
  "mdevarajofficial@gmail.com",
];

export const ADMIN_PHONES = [
  "6363655596",
];

export function digits(value) {
  return String(value || "").replace(/\D/g, "");
}

export function isAdminContact(email, phone) {
  const clean = String(email || "").trim().toLowerCase();
  const num = digits(phone).slice(-10);
  return (Boolean(clean) && ADMIN_EMAILS.includes(clean))
    || (num.length === 10 && ADMIN_PHONES.includes(num));
}

export function isAdminUser(user) {
  if (!user) return false;
  return isAdminContact(user.email, user.phoneNumber);
}

export function nameIsLocked(profile = {}) {
  return String(profile.name || "").trim().length >= 2;
}

export function phoneIsLocked(profile = {}) {
  return /^\d{10}$/.test(digits(profile.phone));
}

export function detailsAreLocked(profile = {}) {
  return profile.detailsLocked === true || (nameIsLocked(profile) && phoneIsLocked(profile));
}
