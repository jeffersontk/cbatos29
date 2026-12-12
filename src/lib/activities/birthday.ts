/** Extract an anniversary without inventing a birth year for legacy profiles. */
export function birthdayMonthDay(value: string): string | null {
  const text = value.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const numeric = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(text);
  const written = /^(\d{1,2}) de ([a-z]+)(?: de (\d{4}))?$/.exec(text);
  const months = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const month = iso ? +iso[2] : numeric ? +numeric[2] : written ? months.indexOf(written[2]) + 1 : 0;
  const day = iso ? +iso[3] : numeric ? +numeric[1] : written ? +written[1] : 0;
  const year = iso ? +iso[1] : numeric?.[3] ? +numeric[3] : written?.[3] ? +written[3] : 2000;
  if (year < 1000 || month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
