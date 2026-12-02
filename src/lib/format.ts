import type { PaymentMethod } from './data/types';

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export const money = (value: number) => cop.format(value || 0);

export const qty = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toLocaleString('es-CO', { maximumFractionDigits: 3 });

export const invoiceCode = (n: number) => `FAC-${String(n).padStart(4, '0')}`;

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  nequi: 'Nequi',
  daviplata: 'Daviplata',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
};

/** Convierte lo que escribe el usuario ("12.500", "3,5") en número. */
export function parseNumber(text: string): number {
  const clean = text.replace(/\s/g, '').replace(/\$/g, '');
  // "12.500" (miles) → 12500 ; "3,5" (decimal) → 3.5
  const normalized = /,\d{1,3}$/.test(clean) ? clean.replace(/\./g, '').replace(',', '.') : clean.replace(/[.,](?=\d{3}(\D|$))/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

export const isSameDay = (iso: string, ref = new Date()) => {
  const d = new Date(iso);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate();
};

export const isSameMonth = (iso: string, ref = new Date()) => {
  const d = new Date(iso);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
};
