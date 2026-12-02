import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuthSession } from '../auth/AuthProvider';
import { db } from '../supabase';
import { createDemoRepo } from './demoRepo';
import { createSupabaseRepo } from './supabaseRepo';
import type {
  Invoice,
  NewInvoiceInput,
  PickedImage,
  Product,
  ProductInput,
  Profile,
  ProfilePatch,
  ProfileSync,
  Repo,
  Store,
  StoreInput,
  Supplier,
  SupplierInput,
} from './types';

type Snapshot = {
  /** Repo del que salieron estos datos: si el usuario cambia, se descartan. */
  repo: Repo;
  store: Store | null;
  suppliers: Supplier[];
  products: Product[];
  invoices: Invoice[];
};

type DataContextValue = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  store: Store | null;
  suppliers: Supplier[];
  products: Product[];
  invoices: Invoice[];
  /** Perfil guardado en la base de datos (puede tardar un instante en llegar). */
  profile: Profile | null;
  /** Foto a mostrar: la subida por el usuario, la de Google o ninguna. */
  avatarUrl: string | null;
  displayName: string | null;
  repo: Repo | null;
  refresh: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
  changeAvatar: (image: PickedImage) => Promise<void>;
  saveStore: (input: StoreInput) => Promise<void>;
  saveSupplier: (input: SupplierInput, id?: string) => Promise<Supplier>;
  deleteSupplier: (id: string) => Promise<void>;
  saveProduct: (input: ProductInput, id?: string) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  createInvoice: (input: NewInvoiceInput) => Promise<Invoice>;
  voidInvoice: (id: string) => Promise<void>;
};

const DataContext = createContext<DataContextValue | null>(null);

async function loadAll(repo: Repo): Promise<Snapshot> {
  const [store, suppliers, products, invoices] = await Promise.all([
    repo.getStore(),
    repo.listSuppliers(),
    repo.listProducts(),
    repo.listInvoices(),
  ]);
  return { repo, store, suppliers, products, invoices };
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function DataProvider({ children }: { children: ReactNode }) {
  const { user, isDemo } = useAuthSession();
  const userId = user?.id ?? null;

  const repo = useMemo<Repo | null>(() => {
    if (!userId) return null;
    return isDemo ? createDemoRepo(userId) : createSupabaseRepo(db!, userId);
  }, [userId, isDemo]);

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [failure, setFailure] = useState<{ repo: Repo; message: string } | null>(null);
  const [profileState, setProfileState] = useState<{ repo: Repo; profile: Profile } | null>(null);

  // Datos de la sesión que se copian al perfil (nombre, correo y foto de Google).
  const email = user?.email ?? null;
  const name = user?.name ?? null;
  const method = user?.method ?? 'email';
  const imageUrl = user?.imageUrl ?? null;
  const syncInput = useMemo<ProfileSync>(
    () => ({ email, full_name: name, provider: method, provider_avatar_url: imageUrl }),
    [email, name, method, imageUrl],
  );

  useEffect(() => {
    if (!repo) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const sync = (attempt: number) =>
      repo
        .syncProfile(syncInput)
        .then((profile) => {
          if (active) setProfileState({ repo, profile });
        })
        .catch((e: unknown) => {
          if (!active) return;
          // Un reintento (p. ej. si la red o el token tardaron); sin perfil la app sigue
          // funcionando con los datos de la sesión.
          if (attempt === 0) retry = setTimeout(() => sync(1), 2000);
          else console.warn('No se pudo sincronizar el perfil:', message(e));
        });
    sync(0);
    return () => {
      active = false;
      if (retry) clearTimeout(retry);
    };
  }, [repo, syncInput]);

  useEffect(() => {
    if (!repo) return;
    let active = true;
    loadAll(repo)
      .then((next) => {
        if (active) setSnapshot(next);
      })
      .catch((e: unknown) => {
        if (active) setFailure({ repo, message: message(e) });
      });
    return () => {
      active = false;
    };
  }, [repo]);

  // Solo se usan los datos que pertenecen al usuario actual.
  const current = snapshot && snapshot.repo === repo ? snapshot : null;
  const currentFailure = failure && failure.repo === repo ? failure : null;
  const status: DataContextValue['status'] = !repo ? 'idle' : current ? 'ready' : currentFailure ? 'error' : 'loading';
  const profile = profileState && profileState.repo === repo ? profileState.profile : null;

  const refresh = useCallback(async () => {
    if (!repo) return;
    setFailure(null);
    try {
      setSnapshot(await loadAll(repo));
    } catch (e) {
      setFailure({ repo, message: message(e) });
    }
  }, [repo]);

  const patch = useCallback(
    (changes: Partial<Omit<Snapshot, 'repo'>>) =>
      setSnapshot((prev) => (prev && prev.repo === repo ? { ...prev, ...changes } : prev)),
    [repo],
  );

  const requireRepo = () => {
    if (!repo) throw new Error('No hay sesión activa.');
    return repo;
  };

  const value: DataContextValue = {
    status,
    error: currentFailure?.message ?? null,
    store: current?.store ?? null,
    suppliers: current?.suppliers ?? [],
    products: current?.products ?? [],
    invoices: current?.invoices ?? [],
    profile,
    avatarUrl: profile?.avatar_url ?? profile?.provider_avatar_url ?? imageUrl,
    displayName: profile?.full_name ?? name,
    repo,
    refresh,
    updateProfile: async (changes) => {
      const r = requireRepo();
      setProfileState({ repo: r, profile: await r.updateProfile(changes) });
    },
    changeAvatar: async (image) => {
      const r = requireRepo();
      const url = await r.uploadAvatar(image);
      setProfileState({ repo: r, profile: await r.updateProfile({ avatar_url: url }) });
    },
    saveStore: async (input) => {
      patch({ store: await requireRepo().saveStore(input) });
    },
    saveSupplier: async (input, id) => {
      const r = requireRepo();
      const saved = await r.saveSupplier(input, id);
      patch({ suppliers: await r.listSuppliers() });
      return saved;
    },
    deleteSupplier: async (id) => {
      const r = requireRepo();
      await r.deleteSupplier(id);
      const [suppliers, products] = await Promise.all([r.listSuppliers(), r.listProducts()]);
      patch({ suppliers, products });
    },
    saveProduct: async (input, id) => {
      const r = requireRepo();
      const saved = await r.saveProduct(input, id);
      patch({ products: await r.listProducts() });
      return saved;
    },
    deleteProduct: async (id) => {
      const r = requireRepo();
      await r.deleteProduct(id);
      patch({ products: await r.listProducts() });
    },
    createInvoice: async (input) => {
      const r = requireRepo();
      const created = await r.createInvoice(input);
      const [invoices, products] = await Promise.all([r.listInvoices(), r.listProducts()]);
      patch({ invoices, products });
      return created;
    },
    voidInvoice: async (id) => {
      const r = requireRepo();
      await r.voidInvoice(id);
      const [invoices, products] = await Promise.all([r.listInvoices(), r.listProducts()]);
      patch({ invoices, products });
    },
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData debe usarse dentro de <DataProvider>');
  return ctx;
}
