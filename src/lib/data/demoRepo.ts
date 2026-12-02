import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';

import { round2, splitLine } from './invoiceMath';
import type { Invoice, InvoiceItem, Product, Profile, Repo, Store, Supplier } from './types';

type DemoDb = {
  profile: Profile | null;
  store: Store | null;
  suppliers: Supplier[];
  products: Product[];
  invoices: Invoice[];
  items: InvoiceItem[];
};

const empty = (): DemoDb => ({ profile: null, store: null, suppliers: [], products: [], invoices: [], items: [] });
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'es');

/** Modo demo: misma interfaz que Supabase, pero guardado en el dispositivo (por usuario). */
export function createDemoRepo(userId: string): Repo {
  const key = `cajaclara:demo-db:${userId}`;

  async function load(): Promise<DemoDb> {
    const raw = await AsyncStorage.getItem(key);
    return raw ? { ...empty(), ...(JSON.parse(raw) as DemoDb) } : empty();
  }
  async function save(data: DemoDb) {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  }
  async function mutate<T>(fn: (data: DemoDb) => T): Promise<T> {
    const data = await load();
    const result = fn(data);
    await save(data);
    return result;
  }
  const now = () => new Date().toISOString();

  return {
    syncProfile: (input) =>
      mutate((data) => {
        const prev = data.profile;
        data.profile = {
          id: userId,
          created_at: prev?.created_at ?? now(),
          updated_at: now(),
          avatar_url: prev?.avatar_url ?? null,
          ...input,
          full_name: prev?.full_name ?? input.full_name,
        };
        return data.profile;
      }),
    updateProfile: (patch) =>
      mutate((data) => {
        if (!data.profile) throw new Error('No hay perfil.');
        data.profile = { ...data.profile, ...patch, updated_at: now() };
        return data.profile;
      }),
    // En modo demo la foto se guarda como data URI en el dispositivo.
    uploadAvatar: async ({ base64, mimeType }) => `data:${mimeType};base64,${base64}`,

    async getStore() {
      return (await load()).store;
    },
    saveStore: (input) =>
      mutate((data) => {
        data.store = { owner_id: userId, created_at: data.store?.created_at ?? now(), ...input };
        return data.store;
      }),

    async listSuppliers() {
      return (await load()).suppliers.sort(byName);
    },
    saveSupplier: (input, id) =>
      mutate((data) => {
        const existing = data.suppliers.find((s) => s.id === id);
        if (existing) return Object.assign(existing, input);
        const created: Supplier = { id: randomUUID(), created_at: now(), ...input };
        data.suppliers.push(created);
        return created;
      }),
    deleteSupplier: (id) =>
      mutate((data) => {
        data.suppliers = data.suppliers.filter((s) => s.id !== id);
        for (const p of data.products) if (p.supplier_id === id) p.supplier_id = null;
      }),

    async listProducts() {
      return (await load()).products.sort(byName);
    },
    saveProduct: (input, id) =>
      mutate((data) => {
        const existing = data.products.find((p) => p.id === id);
        if (existing) return Object.assign(existing, input);
        const created: Product = { id: randomUUID(), created_at: now(), ...input };
        data.products.push(created);
        return created;
      }),
    deleteProduct: (id) =>
      mutate((data) => {
        data.products = data.products.filter((p) => p.id !== id);
        for (const item of data.items) if (item.product_id === id) item.product_id = null;
      }),

    async listInvoices() {
      return (await load()).invoices.sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getInvoice(id) {
      const data = await load();
      const invoice = data.invoices.find((i) => i.id === id);
      return invoice ? { ...invoice, items: data.items.filter((it) => it.invoice_id === id) } : null;
    },
    createInvoice: (input) =>
      mutate((data) => {
        if (input.items.length === 0) throw new Error('La factura no tiene productos.');
        const invoice: Invoice = {
          id: randomUUID(),
          number: data.invoices.reduce((max, i) => Math.max(max, i.number), 0) + 1,
          customer_name: input.customer_name,
          customer_doc: input.customer_doc,
          payment_method: input.payment_method,
          subtotal: 0,
          tax: 0,
          total: 0,
          status: 'pagada',
          created_at: now(),
        };
        // Validar todo antes de tocar el inventario.
        const lines = input.items.map((line) => {
          const product = data.products.find((p) => p.id === line.product_id);
          if (!product) throw new Error('Un producto de la factura ya no existe.');
          if (!(line.quantity > 0)) throw new Error('Cantidad inválida.');
          return { product, quantity: line.quantity };
        });
        const needed = new Map<string, number>();
        for (const { product, quantity } of lines) needed.set(product.id, (needed.get(product.id) ?? 0) + quantity);
        for (const { product } of lines) {
          if (product.stock < (needed.get(product.id) ?? 0)) throw new Error(`Stock insuficiente para ${product.name}.`);
        }

        for (const { product, quantity } of lines) {
          const split = splitLine(product.price, quantity, product.tax_rate);
          invoice.total += split.total;
          invoice.tax += split.tax;
          product.stock = round2(product.stock - quantity);
          data.items.push({
            id: randomUUID(),
            invoice_id: invoice.id,
            product_id: product.id,
            product_name: product.name,
            quantity,
            unit_price: product.price,
            tax_rate: product.tax_rate,
            line_total: split.total,
          });
        }
        invoice.total = round2(invoice.total);
        invoice.tax = round2(invoice.tax);
        invoice.subtotal = round2(invoice.total - invoice.tax);
        data.invoices.push(invoice);
        return invoice;
      }),
    voidInvoice: (id) =>
      mutate((data) => {
        const invoice = data.invoices.find((i) => i.id === id);
        if (!invoice || invoice.status === 'anulada') return;
        invoice.status = 'anulada';
        for (const item of data.items.filter((it) => it.invoice_id === id)) {
          const product = data.products.find((p) => p.id === item.product_id);
          if (product) product.stock = round2(product.stock + item.quantity);
        }
      }),
  };
}
