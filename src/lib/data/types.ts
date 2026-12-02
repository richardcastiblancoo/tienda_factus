export type Store = {
  owner_id: string;
  name: string;
  owner_name: string | null;
  nit: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
};

export type StoreInput = Pick<Store, 'name' | 'owner_name' | 'nit' | 'phone' | 'address'>;

export type Supplier = {
  id: string;
  name: string;
  nit: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
};

export type SupplierInput = Omit<Supplier, 'id' | 'created_at'>;

export const TAX_RATES = [0, 5, 19] as const;

export type Product = {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  /** Precio de venta con IVA incluido (COP). */
  price: number;
  cost: number;
  stock: number;
  min_stock: number;
  tax_rate: number;
  supplier_id: string | null;
  created_at: string;
};

export type ProductInput = Omit<Product, 'id' | 'created_at'>;

export const PAYMENT_METHODS = ['efectivo', 'nequi', 'daviplata', 'tarjeta', 'transferencia'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type Invoice = {
  id: string;
  number: number;
  customer_name: string;
  customer_doc: string | null;
  payment_method: PaymentMethod;
  /** Base gravable (total sin IVA). */
  subtotal: number;
  tax: number;
  total: number;
  status: 'pagada' | 'anulada';
  created_at: string;
};

export type InvoiceItem = {
  id: string;
  invoice_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  line_total: number;
};

export type InvoiceWithItems = Invoice & { items: InvoiceItem[] };

export type NewInvoiceInput = {
  customer_name: string;
  customer_doc: string | null;
  payment_method: PaymentMethod;
  items: { product_id: string; quantity: number }[];
};

/** Lo que cada fuente de datos (Supabase o demo) debe implementar. */
export interface Repo {
  getStore(): Promise<Store | null>;
  saveStore(input: StoreInput): Promise<Store>;
  listSuppliers(): Promise<Supplier[]>;
  saveSupplier(input: SupplierInput, id?: string): Promise<Supplier>;
  deleteSupplier(id: string): Promise<void>;
  listProducts(): Promise<Product[]>;
  saveProduct(input: ProductInput, id?: string): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  listInvoices(): Promise<Invoice[]>;
  getInvoice(id: string): Promise<InvoiceWithItems | null>;
  createInvoice(input: NewInvoiceInput): Promise<Invoice>;
  voidInvoice(id: string): Promise<void>;
}
