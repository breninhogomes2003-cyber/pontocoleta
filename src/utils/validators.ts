export function maskCnpj(value: string): string {
  const v = value.replace(/\D/g, '').slice(0, 14);
  return v
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

export function maskCpf(value: string): string {
  const v = value.replace(/\D/g, '').slice(0, 11);
  return v
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1-$2');
}

export function maskTel(value: string): string {
  const v = value.replace(/\D/g, '').slice(0, 11);
  if (v.length > 10) {
    return v.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
  }
  return v.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
}

export function maskCep(value: string): string {
  const v = value.replace(/\D/g, '').slice(0, 8);
  return v.replace(/(\d{5})(\d)/, '$1-$2');
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validaCNPJ(cnpj: string): boolean {
  const clean = cnpj.replace(/\D/g, '');
  if (clean.length !== 14 || /^(\d)\1+$/.test(clean)) return false;
  const t = clean.length - 2;
  const d = clean.substring(t);
  const d1 = parseInt(d.charAt(0), 10);
  const d2 = parseInt(d.charAt(1), 10);

  const calc = (x: number) => {
    const n = clean.substring(0, x);
    let y = x - 7;
    let s = 0;
    for (let i = x; i >= 1; i--) {
      s += parseInt(n.charAt(x - i), 10) * y--;
      if (y < 2) y = 9;
    }
    const r = 11 - (s % 11);
    return r > 9 ? 0 : r;
  };

  return calc(t) === d1 && calc(t + 1) === d2;
}

export function validaCPF(cpf: string): boolean {
  const clean = cpf.replace(/\D/g, '');
  if (clean.length !== 11 || /^(\d)\1+$/.test(clean)) return false;

  let s = 0;
  for (let i = 0; i < 9; i++) {
    s += parseInt(clean.charAt(i), 10) * (10 - i);
  }
  let d1 = 11 - (s % 11);
  if (d1 > 9) d1 = 0;
  if (parseInt(clean.charAt(9), 10) !== d1) return false;

  s = 0;
  for (let i = 0; i < 10; i++) {
    s += parseInt(clean.charAt(i), 10) * (11 - i);
  }
  let d2 = 11 - (s % 11);
  if (d2 > 9) d2 = 0;
  return parseInt(clean.charAt(10), 10) === d2;
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}
