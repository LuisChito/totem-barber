/** Solo dígitos, sin el prefijo de país 52 / 521. */
export function cleanPhone(s: string): string {
  let d = (s || '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  return d;
}

/** 10 dígitos de México (no empieza en 0 ni 1). */
export function isValidMX(s: string): boolean {
  return /^[2-9]\d{9}$/.test(cleanPhone(s));
}
