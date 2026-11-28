export class CommunityError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}
export function requireAccess(condition: unknown): asserts condition {
  if (!condition) throw new CommunityError("Você não tem permissão para esta operação.", 403);
}
export function valid(condition: unknown, message: string): asserts condition {
  if (!condition) throw new CommunityError(message);
}
export function object(value: unknown): Record<string, unknown> {
  valid(value !== null && typeof value === "object" && !Array.isArray(value), "Dados inválidos.");
  return value as Record<string, unknown>;
}
export function field(value: unknown, label: string, required = false, max = 250) {
  valid(typeof value === "string" && value.length <= max, `Revise o campo ${label}.`);
  const trimmed = value.trim();
  valid(!required || trimmed.length > 0, `Informe ${label}.`);
  return trimmed;
}
export function emailAddress(value: unknown) {
  const email = field(value, "e-mail", true, 254).toLowerCase();
  valid(/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email), "E-mail inválido.");
  return email;
}
export function boolean(value: unknown) {
  valid(typeof value === "boolean", "Valor lógico inválido.");
  return value;
}
export function count(value: unknown, label: string) {
  valid(typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 100000, `Revise ${label}.`);
  return value;
}
export function choice<T extends string>(value: unknown, options: readonly T[], label: string): T {
  valid(options.includes(value as T), `Revise ${label}.`);
  return value as T;
}
export function phoneNumber(value: unknown, required: boolean) {
  const phone = field(value, "telefone", required, 40);
  valid(!phone || (/^[\d\s()+.\-]+$/.test(phone) && /^\d{8,15}$/.test(phone.replace(/\D/g, ""))), "Telefone inválido.");
  return phone;
}
