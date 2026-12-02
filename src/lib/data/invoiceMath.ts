/** Los precios incluyen IVA. De cada línea se separa la base y el IVA (igual que la función SQL). */
export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function splitLine(price: number, quantity: number, taxRate: number) {
  const total = round2(price * quantity);
  const tax = round2(total - total / (1 + taxRate / 100));
  return { total, tax, base: round2(total - tax) };
}

export function invoiceTotals(lines: { price: number; quantity: number; taxRate: number }[]) {
  let total = 0;
  let tax = 0;
  for (const line of lines) {
    const split = splitLine(line.price, line.quantity, line.taxRate);
    total += split.total;
    tax += split.tax;
  }
  return { total: round2(total), tax: round2(tax), subtotal: round2(total - tax) };
}
