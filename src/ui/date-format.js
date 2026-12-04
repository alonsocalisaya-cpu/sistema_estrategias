export function dateToISO(value) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return '';
  const [, day, month, year] = match.map(Number);
  if (year < 1000 || year > 9999) return '';
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}

export function dateToDisplay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

export function dateError(display, { min = '', max = '', required = false } = {}) {
  if (!display.trim()) return required ? 'Indica una fecha en formato dd/mm/aaaa.' : '';
  const iso = dateToISO(display);
  if (!iso) return 'Escribe una fecha válida en formato dd/mm/aaaa.';
  if (min && iso < min) return `La fecha debe ser igual o posterior al ${dateToDisplay(min)}.`;
  if (max && iso > max) return `La fecha debe ser igual o anterior al ${dateToDisplay(max)}.`;
  return '';
}
