import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { isValidHttpsUrl } from '../lib/countries';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import { EDITORIAL_BUSINESS_IDEAS, normalizeCommunityCountry } from '../lib/community';
import type {
  AdminLog,
  AdminRole,
  Advertisement,
  AiChatMessage,
  AiConversation,
  AiUsage,
  Business,
  BusinessCommunityCategory,
  BusinessIdea,
  BusinessIdeaComment,
  BusinessIdeaReport,
  Customer,
  Expense,
  NotificationItem,
  Order,
  Payment,
  PlanConfig,
  PlanId,
  Product,
  ProductHistory,
  ReportItem,
  Sale,
  SaleItem,
  StaffRole,
  Store,
  StoreCatalogItem,
  TeamInvitation,
  UserProfile,
} from '../types';

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

export async function uploadMerchantImage(
  file: File,
  ownerId: string,
  folder: 'public' | 'receipts'
): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('A imagem excede o limite de 5 MB.');
  }
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`;
  const storageRef = ref(storage, `merchants/${ownerId}/${folder}/${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// ---------------------------------------------------------
// Users & Onboarding
// ---------------------------------------------------------
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createInitialUserProfile(
  uid: string,
  email: string,
  name: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const payload = {
    uid,
    email: email.slice(0, 200),
    name: (name || email.split('@')[0] || 'Comerciante').slice(0, 120),
    country: 'AO',
    city: '',
    language: 'pt' as const,
    currency: 'AOA',
    plan: 'FREE' as const,
    aiCredits: 10,
    aiUsedThisMonth: 0,
    onboardingCompleted: false,
    consentAccepted: false,
    status: 'active' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid), payload);
    return { ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function completeUserOnboarding(
  uid: string,
  input: {
    name: string;
    country: string;
    city: string;
    businessName: string;
    category: string;
    currency: string;
    language: 'pt' | 'en';
    phone?: string;
    consentAccepted: boolean;
  }
): Promise<string> {
  const businessId = makeId('biz');
  const storeId = makeId('store');
  const slugBase = input.businessName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'minha-loja';
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      name: input.name.trim().slice(0, 120),
      country: input.country.slice(0, 10),
      city: input.city.trim().slice(0, 100),
      currency: input.currency.slice(0, 10),
      language: input.language,
      onboardingCompleted: true,
      consentAccepted: input.consentAccepted,
      activeBusinessId: businessId,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'businesses', businessId), {
      id: businessId,
      ownerId: uid,
      name: input.businessName.trim().slice(0, 120),
      category: input.category.slice(0, 80),
      country: input.country.slice(0, 10),
      city: input.city.trim().slice(0, 100),
      currency: input.currency.slice(0, 10),
      language: input.language,
      phone: (input.phone || '').trim().slice(0, 40),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'stores', storeId), {
      id: storeId,
      ownerId: uid,
      businessId,
      slug,
      name: input.businessName.trim().slice(0, 120),
      description: '',
      whatsapp: (input.phone || '+244900000000').trim().slice(0, 40),
      location: input.city.trim().slice(0, 200),
      currency: input.currency.slice(0, 10),
      isPublished: false,
      featured: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return businessId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'name' | 'country' | 'city' | 'language' | 'currency' | 'activeBusinessId' | 'status'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// ---------------------------------------------------------
// Businesses
// ---------------------------------------------------------
export async function listUserBusinesses(ownerId: string): Promise<Business[]> {
  try {
    const q = query(collection(db, 'businesses'), where('ownerId', '==', ownerId), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Business);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'businesses');
  }
}

export async function createBusiness(
  ownerId: string,
  data: Omit<Business, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<Business> {
  const id = makeId('biz');
  const storeId = makeId('store');
  const slugBase = data.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'loja';
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    const batch = writeBatch(db);
    const bizDoc = {
      id,
      ownerId,
      name: data.name.trim().slice(0, 120),
      category: data.category.slice(0, 80),
      country: data.country.slice(0, 10),
      city: (data.city || '').trim().slice(0, 100),
      currency: data.currency.slice(0, 10),
      language: data.language || 'pt',
      phone: (data.phone || '').trim().slice(0, 40),
      status: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'businesses', id), bizDoc);
    batch.set(doc(db, 'stores', storeId), {
      id: storeId,
      ownerId,
      businessId: id,
      slug,
      name: bizDoc.name,
      description: '',
      whatsapp: bizDoc.phone || '+244900000000',
      location: bizDoc.city || '',
      currency: bizDoc.currency,
      isPublished: false,
      featured: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return bizDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `businesses/${id}`);
  }
}

export async function updateBusinessDetails(
  businessId: string,
  updates: Partial<Pick<Business, 'name' | 'category' | 'country' | 'city' | 'currency' | 'language' | 'phone'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `businesses/${businessId}`);
  }
}

// ---------------------------------------------------------
// Products & Stock History + Store Catalog Sync
// ---------------------------------------------------------
export async function listBusinessProducts(ownerId: string, businessId: string): Promise<Product[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function listProductHistory(ownerId: string, businessId: string): Promise<ProductHistory[]> {
  try {
    const q = query(
      collection(db, 'product_history'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProductHistory);
  } catch (error) {
    // Fallback without orderBy index if composite index isn't created yet
    try {
      const qFallback = query(
        collection(db, 'product_history'),
        where('ownerId', '==', ownerId),
        where('businessId', '==', businessId),
        limit(100)
      );
      const snap = await getDocs(qFallback);
      return snap.docs.map((d) => d.data() as ProductHistory);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, 'product_history');
    }
  }
}

export async function saveProduct(
  ownerId: string,
  businessId: string,
  storeId: string | null,
  input: {
    id?: string;
    name: string;
    description?: string;
    category?: string;
    sku?: string;
    costPrice: number;
    salePrice: number;
    quantity: number;
    lowStockThreshold?: number;
    status: 'available' | 'out_of_stock' | 'archived';
    imageUrl?: string;
    showInStore?: boolean;
  },
  previousProduct?: Product | null
): Promise<string> {
  const productId = input.id ?? makeId('prod');
  const historyId = makeId('hist');
  const effectiveStatus = input.quantity <= 0 && input.status === 'available' ? 'out_of_stock' : input.status;

  try {
    const batch = writeBatch(db);
    const prodRef = doc(db, 'products', productId);

    if (previousProduct) {
      batch.update(prodRef, {
        name: input.name.trim().slice(0, 140),
        description: (input.description || '').trim().slice(0, 1000),
        category: (input.category || 'Geral').trim().slice(0, 80),
        sku: (input.sku || '').trim().slice(0, 64),
        costPrice: Math.max(0, Number(input.costPrice) || 0),
        salePrice: Math.max(0, Number(input.salePrice) || 0),
        quantity: Math.max(0, Number(input.quantity) || 0),
        lowStockThreshold: Math.max(0, Number(input.lowStockThreshold ?? 5)),
        status: effectiveStatus,
        imageUrl: (input.imageUrl || '').trim().slice(0, 2000),
        showInStore: Boolean(input.showInStore),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(prodRef, {
        id: productId,
        ownerId,
        businessId,
        name: input.name.trim().slice(0, 140),
        description: (input.description || '').trim().slice(0, 1000),
        category: (input.category || 'Geral').trim().slice(0, 80),
        sku: (input.sku || '').trim().slice(0, 64),
        costPrice: Math.max(0, Number(input.costPrice) || 0),
        salePrice: Math.max(0, Number(input.salePrice) || 0),
        quantity: Math.max(0, Number(input.quantity) || 0),
        lowStockThreshold: Math.max(0, Number(input.lowStockThreshold ?? 5)),
        status: effectiveStatus,
        imageUrl: (input.imageUrl || '').trim().slice(0, 2000),
        showInStore: input.showInStore ?? true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'product_history', historyId), {
      id: historyId,
      ownerId,
      businessId,
      productId,
      productName: input.name.trim().slice(0, 140),
      action: previousProduct
        ? previousProduct.quantity !== input.quantity
          ? 'stock_adjusted'
          : 'updated'
        : 'created',
      previousQty: previousProduct ? previousProduct.quantity : 0,
      newQty: Math.max(0, Number(input.quantity) || 0),
      note: previousProduct ? 'Atualização de produto/stock' : 'Produto registado',
      createdAt: serverTimestamp(),
    });

    if (storeId) {
      const catRef = doc(db, 'stores', storeId, 'catalog', productId);
      if ((input.showInStore ?? true) && effectiveStatus !== 'archived') {
        batch.set(catRef, {
          id: productId,
          ownerId,
          storeId,
          name: input.name.trim().slice(0, 140),
          description: (input.description || '').trim().slice(0, 1000),
          category: (input.category || 'Geral').trim().slice(0, 80),
          salePrice: Math.max(0, Number(input.salePrice) || 0),
          inStock: input.quantity > 0 && effectiveStatus === 'available',
          imageUrl: (input.imageUrl || '').trim().slice(0, 2000),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.delete(catRef);
      }
    }

    await batch.commit();
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${productId}`);
  }
}

export async function deleteProduct(productId: string, storeId: string | null): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', productId));
    if (storeId) {
      batch.delete(doc(db, 'stores', storeId, 'catalog', productId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

// ---------------------------------------------------------
// Sales (Atomic Transaction Stock Deduction)
// ---------------------------------------------------------
export async function listBusinessSales(ownerId: string, businessId: string): Promise<Sale[]> {
  try {
    const q = query(
      collection(db, 'sales'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Sale);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sales');
  }
}

export async function recordSaleTransaction(input: {
  ownerId: string;
  businessId: string;
  storeId: string | null;
  items: Array<{ productId: string; quantity: number }>;
  discount: number;
  paymentMethod: string;
  customerId?: string;
  customerName?: string;
  saleDate: string;
  notes?: string;
  status: 'completed' | 'pending';
}): Promise<string> {
  const saleId = makeId('sale');

  try {
    await runTransaction(db, async (tx) => {
      const resolvedItems: SaleItem[] = [];
      let subtotal = 0;
      let totalCost = 0;

      const productSnaps = await Promise.all(
        input.items.map((item) => tx.get(doc(db, 'products', item.productId)))
      );

      let customerSnap = null;
      if (input.customerId) {
        customerSnap = await tx.get(doc(db, 'customers', input.customerId));
      }

      for (let i = 0; i < input.items.length; i++) {
        const reqItem = input.items[i];
        const snap = productSnaps[i];
        if (!snap.exists()) {
          throw new Error(`Produto não encontrado.`);
        }
        const prod = snap.data() as Product;
        if (prod.ownerId !== input.ownerId || prod.businessId !== input.businessId) {
          throw new Error(`Permissão inválida no produto ${prod.name}.`);
        }
        const qty = Math.floor(Number(reqItem.quantity));
        if (qty <= 0) {
          throw new Error(`Quantidade inválida para ${prod.name}.`);
        }
        if (prod.quantity < qty) {
          throw new Error(`Stock insuficiente para "${prod.name}". Disponível: ${prod.quantity}.`);
        }

        const lineTotal = prod.salePrice * qty;
        const lineCost = prod.costPrice * qty;
        subtotal += lineTotal;
        totalCost += lineCost;

        resolvedItems.push({
          productId: prod.id,
          name: prod.name,
          quantity: qty,
          unitPrice: prod.salePrice,
          unitCost: prod.costPrice,
          lineTotal,
        });

        const newQty = prod.quantity - qty;
        const newStatus = newQty <= 0 ? 'out_of_stock' : prod.status;

        tx.update(doc(db, 'products', prod.id), {
          quantity: newQty,
          status: newStatus,
          updatedAt: serverTimestamp(),
        });

        if (input.storeId && prod.showInStore) {
          tx.set(doc(db, 'stores', input.storeId, 'catalog', prod.id), {
            id: prod.id,
            ownerId: input.ownerId,
            storeId: input.storeId,
            name: prod.name,
            description: prod.description || '',
            category: prod.category || 'Geral',
            salePrice: prod.salePrice,
            inStock: newQty > 0 && newStatus === 'available',
            imageUrl: prod.imageUrl || '',
            updatedAt: serverTimestamp(),
          });
        }

        const histId = makeId('hist');
        tx.set(doc(db, 'product_history', histId), {
          id: histId,
          ownerId: input.ownerId,
          businessId: input.businessId,
          productId: prod.id,
          productName: prod.name,
          action: 'sale_deduction',
          previousQty: prod.quantity,
          newQty,
          note: `Venda ${saleId}`,
          createdAt: serverTimestamp(),
        });
      }

      const safeDiscount = Math.max(0, Math.min(subtotal, Number(input.discount) || 0));
      const total = Math.max(0, subtotal - safeDiscount);
      const grossProfit = total - totalCost;

      tx.set(doc(db, 'sales', saleId), {
        id: saleId,
        ownerId: input.ownerId,
        businessId: input.businessId,
        ...(input.customerId ? { customerId: input.customerId } : {}),
        ...(input.customerName ? { customerName: input.customerName.slice(0, 120) } : {}),
        items: resolvedItems,
        subtotal,
        discount: safeDiscount,
        total,
        totalCost,
        grossProfit,
        paymentMethod: input.paymentMethod.slice(0, 60),
        status: input.status,
        notes: (input.notes || '').trim().slice(0, 500),
        saleDate: input.saleDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (customerSnap && customerSnap.exists()) {
        const cust = customerSnap.data() as Customer;
        tx.update(doc(db, 'customers', cust.id), {
          totalPurchases: (cust.totalPurchases || 0) + 1,
          totalSpent: (cust.totalSpent || 0) + total,
          updatedAt: serverTimestamp(),
        });
      }
    });

    return saleId;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Stock insuficiente') || error.message.includes('Produto'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `sales/${saleId}`);
  }
}

export async function updateSaleStatus(saleId: string, status: 'completed' | 'pending' | 'cancelled'): Promise<void> {
  try {
    await updateDoc(doc(db, 'sales', saleId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sales/${saleId}`);
  }
}

export async function cancelSaleAndRestoreStock(
  saleId: string,
  ownerId: string,
  businessId: string,
  storeId: string | null
): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const saleRef = doc(db, 'sales', saleId);
      const saleSnap = await tx.get(saleRef);
      if (!saleSnap.exists()) throw new Error('Venda não encontrada.');
      const sale = saleSnap.data() as Sale;
      if (sale.ownerId !== ownerId || sale.businessId !== businessId) {
        throw new Error('Sem permissão para cancelar esta venda.');
      }
      if (sale.status === 'cancelled') {
        return;
      }

      const [prodSnaps, customerSnap] = await Promise.all([
        Promise.all(sale.items.map((item) => tx.get(doc(db, 'products', item.productId)))),
        sale.customerId ? tx.get(doc(db, 'customers', sale.customerId)) : Promise.resolve(null),
      ]);

      for (let i = 0; i < sale.items.length; i++) {
        const item = sale.items[i];
        const snap = prodSnaps[i];
        if (!snap.exists()) continue;
        const prod = snap.data() as Product;
        if (prod.ownerId !== ownerId || prod.businessId !== businessId) continue;

        const restoredQty = prod.quantity + item.quantity;
        const restoredStatus =
          prod.status === 'out_of_stock' && restoredQty > 0 ? 'available' : prod.status;

        tx.update(doc(db, 'products', prod.id), {
          quantity: restoredQty,
          status: restoredStatus,
          updatedAt: serverTimestamp(),
        });

        if (storeId && prod.showInStore) {
          tx.set(doc(db, 'stores', storeId, 'catalog', prod.id), {
            id: prod.id,
            ownerId,
            storeId,
            name: prod.name,
            description: prod.description || '',
            category: prod.category || 'Geral',
            salePrice: prod.salePrice,
            inStock: restoredQty > 0 && restoredStatus === 'available',
            imageUrl: prod.imageUrl || '',
            updatedAt: serverTimestamp(),
          });
        }

        const histId = makeId('hist');
        tx.set(doc(db, 'product_history', histId), {
          id: histId,
          ownerId,
          businessId,
          productId: prod.id,
          productName: prod.name,
          action: 'stock_adjusted',
          previousQty: prod.quantity,
          newQty: restoredQty,
          note: `Cancelamento da venda ${saleId}`,
          createdAt: serverTimestamp(),
        });
      }

      if (customerSnap && customerSnap.exists()) {
        const cust = customerSnap.data() as Customer;
        if (cust.ownerId === ownerId && cust.businessId === businessId) {
          tx.update(doc(db, 'customers', cust.id), {
            totalPurchases: Math.max(0, (cust.totalPurchases || 0) - 1),
            totalSpent: Math.max(0, (cust.totalSpent || 0) - (sale.total || 0)),
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(saleRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Venda') || error.message.includes('permissão'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `sales/${saleId}`);
  }
}

// ---------------------------------------------------------
// Expenses
// ---------------------------------------------------------
export async function listBusinessExpenses(ownerId: string, businessId: string): Promise<Expense[]> {
  try {
    const q = query(
      collection(db, 'expenses'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Expense);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'expenses');
  }
}

export async function saveExpense(
  ownerId: string,
  businessId: string,
  input: { id?: string; title: string; category: string; amount: number; expenseDate: string; notes?: string }
): Promise<string> {
  const id = input.id ?? makeId('exp');
  try {
    if (input.id) {
      await updateDoc(doc(db, 'expenses', id), {
        title: input.title.trim().slice(0, 140),
        category: input.category.slice(0, 80),
        amount: Math.max(0, Number(input.amount) || 0),
        expenseDate: input.expenseDate,
        notes: (input.notes || '').trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'expenses', id), {
        id,
        ownerId,
        businessId,
        title: input.title.trim().slice(0, 140),
        category: input.category.slice(0, 80),
        amount: Math.max(0, Number(input.amount) || 0),
        expenseDate: input.expenseDate,
        notes: (input.notes || '').trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `expenses/${id}`);
  }
}

export async function deleteExpense(expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `expenses/${expenseId}`);
  }
}

// ---------------------------------------------------------
// Customers (CRM)
// ---------------------------------------------------------
export async function listBusinessCustomers(ownerId: string, businessId: string): Promise<Customer[]> {
  try {
    const q = query(
      collection(db, 'customers'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Customer);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'customers');
  }
}

export async function saveCustomer(
  ownerId: string,
  businessId: string,
  input: {
    id?: string;
    name: string;
    phone: string;
    email?: string;
    preferences?: string;
    notes?: string;
    consentWhatsApp: boolean;
  }
): Promise<string> {
  const id = input.id ?? makeId('cust');
  try {
    if (input.id) {
      await updateDoc(doc(db, 'customers', id), {
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 40),
        email: (input.email || '').trim().slice(0, 200),
        preferences: (input.preferences || '').trim().slice(0, 300),
        notes: (input.notes || '').trim().slice(0, 500),
        consentWhatsApp: Boolean(input.consentWhatsApp),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'customers', id), {
        id,
        ownerId,
        businessId,
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 40),
        email: (input.email || '').trim().slice(0, 200),
        preferences: (input.preferences || '').trim().slice(0, 300),
        notes: (input.notes || '').trim().slice(0, 500),
        consentWhatsApp: Boolean(input.consentWhatsApp),
        totalPurchases: 0,
        totalSpent: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `customers/${id}`);
  }
}

export async function deleteCustomer(customerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customers/${customerId}`);
  }
}

// ---------------------------------------------------------
// Stores, Public Catalog & Orders
// ---------------------------------------------------------
export async function getBusinessStore(ownerId: string, businessId: string): Promise<Store | null> {
  try {
    const q = query(
      collection(db, 'stores'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as Store);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stores');
  }
}

export async function createStoreForBusiness(ownerId: string, business: Business): Promise<Store> {
  const storeId = makeId('store');
  const slugBase = business.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'minha-loja';
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;
  const storeDoc = {
    id: storeId,
    ownerId,
    businessId: business.id,
    slug,
    name: business.name,
    description: '',
    whatsapp: business.phone || '+244900000000',
    location: business.city || '',
    currency: business.currency,
    isPublished: false,
    featured: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'stores', storeId), storeDoc);
    return storeDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stores/${storeId}`);
  }
}

export async function saveStoreSettings(
  storeId: string,
  updates: Partial<Pick<Store, 'slug' | 'name' | 'description' | 'whatsapp' | 'email' | 'location' | 'currency' | 'logoUrl' | 'coverUrl' | 'isPublished'>>
): Promise<void> {
  try {
    if (updates.slug && updates.isPublished) {
      const dupSnap = await getDocs(
        query(
          collection(db, 'stores'),
          where('slug', '==', updates.slug),
          where('isPublished', '==', true),
          limit(2)
        )
      );
      if (dupSnap.docs.some((d) => d.id !== storeId)) {
        throw new Error('Este link personalizado já está a ser utilizado por outra loja publicada.');
      }
    }
    await updateDoc(doc(db, 'stores', storeId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('link personalizado')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `stores/${storeId}`);
  }
}

export async function getPublicStoreBySlug(slug: string): Promise<{ store: Store; catalog: StoreCatalogItem[] } | null> {
  try {
    const q = query(
      collection(db, 'stores'),
      where('slug', '==', slug.toLowerCase().trim()),
      where('isPublished', '==', true),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const store = snap.docs[0].data() as Store;
    const catSnap = await getDocs(query(collection(db, 'stores', store.id, 'catalog'), limit(200)));
    const catalog = catSnap.docs.map((d) => d.data() as StoreCatalogItem);
    return { store, catalog };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `stores/${slug}`);
  }
}

export async function listPublishedStores(): Promise<Store[]> {
  try {
    const q = query(collection(db, 'stores'), where('isPublished', '==', true), limit(24));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Store);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stores');
  }
}

export async function submitStorefrontOrder(input: {
  store: Store;
  customerName: string;
  customerPhone: string;
  items: Array<{ productId: string; name: string; quantity: number; unitPrice: number }>;
  notes?: string;
}): Promise<string> {
  const orderId = makeId('ord');
  const total = input.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  try {
    await setDoc(doc(db, 'orders', orderId), {
      id: orderId,
      ownerId: input.store.ownerId,
      businessId: input.store.businessId,
      storeId: input.store.id,
      customerName: input.customerName.trim().slice(0, 120),
      customerPhone: input.customerPhone.trim().slice(0, 40),
      items: input.items,
      total,
      notes: (input.notes || '').trim().slice(0, 500),
      status: 'pending',
      source: 'storefront',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function listBusinessOrders(ownerId: string, businessId: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatus(orderId: string, status: Order['status']): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ---------------------------------------------------------
// AI Usage & Conversations
// ---------------------------------------------------------
export async function recordAiExecution(input: {
  uid: string;
  businessId: string;
  feature: 'ad_studio' | 'assistant';
  model: string;
  promptTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  creditsUsed: number;
  currentCredits: number;
  currentUsedMonth: number;
}): Promise<void> {
  const usageId = makeId('aiu');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'ai_usage', usageId), {
      id: usageId,
      ownerId: input.uid,
      businessId: input.businessId,
      feature: input.feature,
      model: input.model,
      promptTokens: input.promptTokens,
      outputTokens: input.outputTokens,
      estimatedCostUsd: input.estimatedCostUsd,
      creditsUsed: input.creditsUsed,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', input.uid), {
      aiCredits: Math.max(0, input.currentCredits - input.creditsUsed),
      aiUsedThisMonth: input.currentUsedMonth + input.creditsUsed,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ai_usage/${usageId}`);
  }
}

export async function listAiConversations(ownerId: string, businessId: string): Promise<AiConversation[]> {
  try {
    const q = query(
      collection(db, 'ai_conversations'),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AiConversation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'ai_conversations');
  }
}

export async function saveAiConversation(
  ownerId: string,
  businessId: string,
  convId: string | null,
  title: string,
  messages: AiChatMessage[]
): Promise<string> {
  const id = convId ?? makeId('conv');
  const trimmed = messages.slice(-50);
  try {
    if (convId) {
      await updateDoc(doc(db, 'ai_conversations', id), {
        title: title.slice(0, 140),
        messages: trimmed,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'ai_conversations', id), {
        id,
        ownerId,
        businessId,
        title: title.slice(0, 140),
        messages: trimmed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ai_conversations/${id}`);
  }
}

// ---------------------------------------------------------
// Monetization, Plans, Payments & Notifications
// ---------------------------------------------------------
export async function listPlanConfigs(): Promise<PlanConfig[]> {
  try {
    const planIds: PlanId[] = ['FREE', 'PRO', 'BUSINESS'];
    const snaps = await Promise.all(planIds.map((id) => getDoc(doc(db, 'plan_configs', id))));
    return snaps.filter((s) => s.exists()).map((s) => s.data() as PlanConfig);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'plan_configs');
  }
}

export async function savePlanConfig(config: Omit<PlanConfig, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'plan_configs', config.id), {
      ...config,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `plan_configs/${config.id}`);
  }
}

export async function listUserPayments(ownerId: string): Promise<Payment[]> {
  try {
    const q = query(collection(db, 'payments'), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Payment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function submitManualPayment(input: {
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  itemType: Payment['itemType'];
  targetPlan?: PlanId;
  creditsAmount?: number;
  amount: number;
  currency: string;
  paymentMethod: string;
  reference: string;
  proofUrl?: string;
}): Promise<string> {
  const cleanProofUrl = (input.proofUrl || '').trim();
  if (cleanProofUrl && !isValidHttpsUrl(cleanProofUrl)) {
    throw new Error('O link do comprovativo deve começar por https://.');
  }
  const id = makeId('pay');
  try {
    await setDoc(doc(db, 'payments', id), {
      id,
      ownerId: input.ownerId,
      ownerEmail: input.ownerEmail.slice(0, 200),
      ownerName: input.ownerName.slice(0, 120),
      itemType: input.itemType,
      ...(input.targetPlan ? { targetPlan: input.targetPlan } : {}),
      ...(input.creditsAmount !== undefined ? { creditsAmount: input.creditsAmount } : {}),
      amount: Number(input.amount),
      currency: input.currency.slice(0, 10),
      paymentMethod: input.paymentMethod.slice(0, 80),
      reference: input.reference.trim().slice(0, 120),
      ...(cleanProofUrl ? { proofUrl: cleanProofUrl.slice(0, 2000) } : {}),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `payments/${id}`);
  }
}

export async function listActiveAdvertisements(): Promise<Advertisement[]> {
  try {
    const q = query(collection(db, 'advertisements'), where('status', '==', 'active'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Advertisement);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'advertisements');
  }
}

export async function listUserNotifications(userId: string): Promise<NotificationItem[]> {
  try {
    const q = query(collection(db, 'notifications'), where('userId', '==', userId), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as NotificationItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function submitAbuseReport(input: {
  reporterUid?: string;
  targetType: ReportItem['targetType'];
  targetId: string;
  reason: string;
}): Promise<string> {
  const id = makeId('rep');
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      ...(input.reporterUid ? { reporterUid: input.reporterUid } : {}),
      targetType: input.targetType,
      targetId: input.targetId.slice(0, 128),
      reason: input.reason.trim().slice(0, 600),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

// ---------------------------------------------------------
// Admin & RBAC Operations
// ---------------------------------------------------------
export async function getAdminRoleForUser(uid: string): Promise<AdminRole | null> {
  try {
    const snap = await getDoc(doc(db, 'admin_roles', uid));
    return snap.exists() ? (snap.data() as AdminRole) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admin_roles/${uid}`);
  }
}

export async function bootstrapSuperAdminRole(uid: string, email: string, name: string): Promise<AdminRole> {
  const payload = {
    uid,
    email,
    name: name.slice(0, 120),
    role: 'SUPER_ADMIN' as const,
    status: 'active' as const,
    assignedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'admin_roles', uid), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admin_roles/${uid}`);
  }
}

export async function listPendingInvitationsForEmail(email: string): Promise<TeamInvitation[]> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const q = query(collection(db, 'team_invitations'), where('email', '==', cleanEmail), limit(10));
    const snap = await getDocs(q);
    const now = Date.now();
    return snap.docs
      .map((d) => d.data() as TeamInvitation)
      .filter((inv) => inv.status === 'pending' && inv.expiresAtMs > now);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'team_invitations');
  }
}

export async function acceptTeamInvitation(
  invitation: TeamInvitation,
  uid: string,
  name: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admin_roles', uid), {
      uid,
      email: invitation.email,
      name: name.slice(0, 120),
      role: invitation.role,
      status: 'active',
      assignedBy: invitation.invitedBy,
      invitationId: invitation.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'team_invitations', invitation.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `team_invitations/${invitation.id}`);
  }
}

export async function fetchAdminDashboardSnapshot(role: StaffRole) {
  try {
    const [
      usersSnap,
      bizSnap,
      storesSnap,
      paySnap,
      aiSnap,
      adsSnap,
      repSnap,
      logsSnap,
      rolesSnap,
      invSnap,
      commIdeasSnap,
      commRepSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'businesses'), limit(200))),
      getDocs(query(collection(db, 'stores'), limit(150))),
      role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'FINANCE'
        ? getDocs(query(collection(db, 'payments'), limit(200)))
        : Promise.resolve(null),
      getDocs(query(collection(db, 'ai_usage'), limit(300))),
      role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MARKETING'
        ? getDocs(query(collection(db, 'advertisements'), limit(100)))
        : Promise.resolve(null),
      role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'SUPPORT'
        ? getDocs(query(collection(db, 'reports'), limit(100)))
        : Promise.resolve(null),
      getDocs(query(collection(db, 'admin_logs'), limit(100))),
      getDocs(query(collection(db, 'admin_roles'), limit(50))),
      role === 'SUPER_ADMIN'
        ? getDocs(query(collection(db, 'team_invitations'), limit(50)))
        : Promise.resolve(null),
      getDocs(query(collection(db, 'business_ideas'), limit(250))),
      role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'SUPPORT'
        ? getDocs(query(collection(db, 'business_idea_reports'), limit(150)))
        : Promise.resolve(null),
    ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserProfile),
      businesses: bizSnap.docs.map((d) => d.data() as Business),
      stores: storesSnap.docs.map((d) => d.data() as Store),
      payments: paySnap ? paySnap.docs.map((d) => d.data() as Payment) : [],
      aiUsage: aiSnap.docs.map((d) => d.data() as AiUsage),
      advertisements: adsSnap ? adsSnap.docs.map((d) => d.data() as Advertisement) : [],
      reports: repSnap ? repSnap.docs.map((d) => d.data() as ReportItem) : [],
      logs: logsSnap.docs.map((d) => d.data() as AdminLog),
      adminRoles: rolesSnap.docs.map((d) => d.data() as AdminRole),
      invitations: invSnap ? invSnap.docs.map((d) => d.data() as TeamInvitation) : [],
      communityIdeas: commIdeasSnap.docs.map((d) => d.data() as BusinessIdea),
      communityReports: commRepSnap ? commRepSnap.docs.map((d) => d.data() as BusinessIdeaReport) : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_snapshot');
  }
}

export async function logAdminAction(input: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetCollection?: string;
  targetId?: string;
  details?: string;
}): Promise<void> {
  const id = makeId('log');
  try {
    await setDoc(doc(db, 'admin_logs', id), {
      id,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: input.action.slice(0, 120),
      ...(input.targetCollection ? { targetCollection: input.targetCollection } : {}),
      ...(input.targetId ? { targetId: input.targetId } : {}),
      ...(input.details ? { details: input.details.slice(0, 600) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admin_logs/${id}`);
  }
}

export async function reviewManualPayment(input: {
  payment: Payment;
  decision: 'approved' | 'rejected';
  rejectionReason?: string;
  reviewerUid: string;
  reviewerEmail: string;
  reviewerRole: StaffRole;
  planConfigs: Record<PlanId, PlanConfig>;
}): Promise<void> {
  const { payment, decision } = input;
  try {
    await runTransaction(db, async (tx) => {
      const payRef = doc(db, 'payments', payment.id);
      const paySnap = await tx.get(payRef);
      if (!paySnap.exists()) throw new Error('Pagamento não encontrado.');
      const currentPay = paySnap.data() as Payment;
      if (currentPay.status !== 'pending') {
        throw new Error('Este pagamento já foi processado anteriormente.');
      }

      const userRef = doc(db, 'users', payment.ownerId);
      const userSnap = await tx.get(userRef);

      tx.update(payRef, {
        status: decision,
        reviewedBy: input.reviewerUid,
        ...(decision === 'rejected'
          ? { rejectionReason: (input.rejectionReason || 'Comprovativo inválido ou não localizado.').slice(0, 400) }
          : {}),
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved' && userSnap.exists()) {
        const userData = userSnap.data() as UserProfile;
        if (payment.itemType === 'plan' && payment.targetPlan) {
          const cfg = input.planConfigs[payment.targetPlan];
          tx.update(userRef, {
            plan: payment.targetPlan,
            aiCredits: (userData.aiCredits || 0) + (cfg?.monthlyAiCredits ?? 100),
            updatedAt: serverTimestamp(),
          });
          const subId = `sub_${payment.ownerId}`;
          const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
          tx.set(doc(db, 'subscriptions', subId), {
            id: subId,
            ownerId: payment.ownerId,
            plan: payment.targetPlan,
            status: 'active',
            approvedPaymentId: payment.id,
            startedAt: serverTimestamp(),
            expiresAt: nextMonth,
            updatedAt: serverTimestamp(),
          });
        } else if (payment.itemType === 'ai_credits' && payment.creditsAmount) {
          tx.update(userRef, {
            aiCredits: (userData.aiCredits || 0) + payment.creditsAmount,
            updatedAt: serverTimestamp(),
          });
        }
      }

      const notifId = makeId('notif');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: payment.ownerId,
        title: decision === 'approved' ? 'Pagamento aprovado' : 'Pagamento rejeitado',
        message:
          decision === 'approved'
            ? `O seu pagamento (${payment.reference}) foi validado com sucesso.`
            : `O pagamento (${payment.reference}) foi rejeitado: ${input.rejectionReason || 'Verifique o comprovativo.'}`,
        type: decision === 'approved' ? 'success' : 'warning',
        read: false,
        createdAt: serverTimestamp(),
      });

      const logId = makeId('log');
      tx.set(doc(db, 'admin_logs', logId), {
        id: logId,
        actorUid: input.reviewerUid,
        actorEmail: input.reviewerEmail,
        actorRole: input.reviewerRole,
        action: decision === 'approved' ? 'PAYMENT_APPROVED' : 'PAYMENT_REJECTED',
        targetCollection: 'payments',
        targetId: payment.id,
        details: `${payment.itemType} (${payment.amount} ${payment.currency}) ref ${payment.reference}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('processado')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
  }
}

export async function createTeamInvitation(input: {
  email: string;
  role: Exclude<StaffRole, 'SUPER_ADMIN'>;
  invitedByUid: string;
  invitedByEmail: string;
}): Promise<TeamInvitation> {
  const id = makeId('inv');
  const token = `${makeId('tk')}${Math.random().toString(36).slice(2, 10)}`;
  const expiresAtMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
  try {
    const batch = writeBatch(db);
    const invDoc = {
      id,
      email: input.email.trim().toLowerCase().slice(0, 200),
      role: input.role,
      token,
      status: 'pending' as const,
      invitedBy: input.invitedByUid,
      expiresAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'team_invitations', id), invDoc);
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.invitedByUid,
      actorEmail: input.invitedByEmail,
      actorRole: 'SUPER_ADMIN',
      action: 'TEAM_INVITATION_CREATED',
      targetCollection: 'team_invitations',
      targetId: id,
      details: `Convite para ${invDoc.email} (${invDoc.role})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return invDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `team_invitations/${id}`);
  }
}

export async function revokeTeamInvitation(input: {
  invitationId: string;
  email: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'team_invitations', input.invitationId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: 'SUPER_ADMIN',
      action: 'TEAM_INVITATION_REVOKED',
      targetCollection: 'team_invitations',
      targetId: input.invitationId,
      details: `Convite revogado para ${input.email}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `team_invitations/${input.invitationId}`);
  }
}

export async function updateStoreByAdmin(input: {
  storeId: string;
  storeName: string;
  featured: boolean;
  isPublished: boolean;
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stores', input.storeId), {
      featured: input.featured,
      isPublished: input.isPublished,
      updatedAt: serverTimestamp(),
    });
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'STORE_MODERATED',
      targetCollection: 'stores',
      targetId: input.storeId,
      details: `${input.storeName} · Destaque=${input.featured} · Publicada=${input.isPublished}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `stores/${input.storeId}`);
  }
}

export async function updateAdminRoleMember(input: {
  targetUid: string;
  role: StaffRole;
  status: 'active' | 'suspended' | 'revoked';
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  if (input.role === 'SUPER_ADMIN' && input.targetUid !== input.actorUid) {
    throw new Error('Não é permitido atribuir SUPER_ADMIN a outro utilizador.');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'admin_roles', input.targetUid), {
      role: input.role,
      status: input.status,
      assignedBy: input.actorUid,
      updatedAt: serverTimestamp(),
    });
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: 'SUPER_ADMIN',
      action: 'ADMIN_ROLE_UPDATED',
      targetCollection: 'admin_roles',
      targetId: input.targetUid,
      details: `Função: ${input.role} · Estado: ${input.status}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admin_roles/${input.targetUid}`);
  }
}

export async function saveAdvertisement(input: {
  id?: string;
  title: string;
  description: string;
  targetUrl?: string;
  storeSlug?: string;
  placement: Advertisement['placement'];
  status: Advertisement['status'];
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<void> {
  const cleanTargetUrl = (input.targetUrl || '').trim();
  if (cleanTargetUrl && !isValidHttpsUrl(cleanTargetUrl)) {
    throw new Error('O URL de destino do anúncio deve começar por https://.');
  }
  const id = input.id ?? makeId('ad');
  try {
    const batch = writeBatch(db);
    if (input.id) {
      batch.update(doc(db, 'advertisements', id), {
        title: input.title.trim().slice(0, 140),
        description: input.description.trim().slice(0, 400),
        targetUrl: cleanTargetUrl.slice(0, 500),
        storeSlug: (input.storeSlug || '').trim().slice(0, 80),
        placement: input.placement,
        status: input.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'advertisements', id), {
        id,
        title: input.title.trim().slice(0, 140),
        description: input.description.trim().slice(0, 400),
        targetUrl: cleanTargetUrl.slice(0, 500),
        storeSlug: (input.storeSlug || '').trim().slice(0, 80),
        placement: input.placement,
        status: input.status,
        createdBy: input.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: input.id ? 'AD_UPDATED' : 'AD_CREATED',
      targetCollection: 'advertisements',
      targetId: id,
      details: `${input.title} (${input.status})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `advertisements/${id}`);
  }
}

export async function updateReportResolution(input: {
  reportId: string;
  status: ReportItem['status'];
  resolutionNote: string;
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', input.reportId), {
      status: input.status,
      resolutionNote: input.resolutionNote.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'REPORT_UPDATED',
      targetCollection: 'reports',
      targetId: input.reportId,
      details: `${input.status}: ${input.resolutionNote.slice(0, 200)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${input.reportId}`);
  }
}

export async function updateUserStatusByAdmin(input: {
  targetUid: string;
  status: UserProfile['status'];
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', input.targetUid), {
      status: input.status,
      updatedAt: serverTimestamp(),
    });
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'USER_STATUS_CHANGED',
      targetCollection: 'users',
      targetId: input.targetUid,
      details: `Estado alterado para ${input.status}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${input.targetUid}`);
  }
}

// ---------------------------------------------------------
// Business Community (Comunidade de Negócios)
// ---------------------------------------------------------

function sanitizeCommunityImageUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') && trimmed.length <= 1000) {
    return trimmed;
  }
  return '';
}

export async function ensureEditorialIdeasSeeded(): Promise<void> {
  try {
    const snaps = await Promise.all(
      EDITORIAL_BUSINESS_IDEAS.map((seed) => getDoc(doc(db, 'business_ideas', seed.id)))
    );
    const missing = EDITORIAL_BUSINESS_IDEAS.filter((_, idx) => !snaps[idx].exists());
    if (missing.length === 0) return;

    const batch = writeBatch(db);
    for (const seed of missing) {
      batch.set(doc(db, 'business_ideas', seed.id), {
        id: seed.id,
        authorId: 'vendefacil_team',
        authorName: 'Equipa VENDEFÁCIL AI',
        authorBusinessName: 'Equipa VENDEFÁCIL AI',
        title: seed.title.slice(0, 140),
        description: seed.description.slice(0, 3000),
        category: seed.category,
        country: seed.country,
        howToStart: seed.howToStart.slice(0, 1500),
        resourcesNeeded: seed.resourcesNeeded.slice(0, 1500),
        firstCustomers: seed.firstCustomers.slice(0, 1500),
        challenges: seed.challenges.slice(0, 1500),
        personalExperience: seed.personalExperience.slice(0, 1500),
        improvementSuggestions: seed.improvementSuggestions.slice(0, 1500),
        isEditorial: true,
        featured: seed.featured,
        status: 'published',
        likesCount: 0,
        commentsCount: 0,
        bookmarksCount: 0,
        reportsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    // Non-fatal if racing with another user's first-load seed
    console.warn('Seed editorial ideas warning:', error);
  }
}

export async function listPublishedBusinessIdeas(): Promise<BusinessIdea[]> {
  try {
    const q = query(
      collection(db, 'business_ideas'),
      where('status', '==', 'published'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BusinessIdea);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_ideas');
  }
}

export async function listMyBusinessIdeas(uid: string): Promise<BusinessIdea[]> {
  try {
    const q = query(
      collection(db, 'business_ideas'),
      where('authorId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BusinessIdea);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_ideas');
  }
}

export async function listUserIdeaLikes(uid: string): Promise<string[]> {
  try {
    const q = query(
      collection(db, 'business_idea_likes'),
      where('userId', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => (d.data() as { ideaId: string }).ideaId);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_idea_likes');
  }
}

export async function listUserIdeaBookmarks(uid: string): Promise<string[]> {
  try {
    const q = query(
      collection(db, 'business_idea_bookmarks'),
      where('userId', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => (d.data() as { ideaId: string }).ideaId);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_idea_bookmarks');
  }
}

export async function listUserIdeaReports(uid: string): Promise<string[]> {
  try {
    const q = query(
      collection(db, 'business_idea_reports'),
      where('reporterUid', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => (d.data() as { ideaId: string }).ideaId);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_idea_reports');
  }
}

export async function saveBusinessIdea(
  uid: string,
  authorName: string,
  authorBusinessName: string | undefined,
  input: {
    id?: string;
    title: string;
    description: string;
    category: BusinessCommunityCategory;
    country: string;
    imageUrl?: string;
    personalExperience?: string;
    challenges?: string;
    improvementSuggestions?: string;
    howToStart?: string;
    resourcesNeeded?: string;
    firstCustomers?: string;
  }
): Promise<string> {
  const id = input.id ?? makeId('idea');
  const safeImage = sanitizeCommunityImageUrl(input.imageUrl);
  const normalizedCountry = normalizeCommunityCountry(input.country);
  const optionalContent = {
    ...(safeImage ? { imageUrl: safeImage } : { imageUrl: '' }),
    ...(input.personalExperience !== undefined
      ? { personalExperience: input.personalExperience.trim().slice(0, 1500) }
      : {}),
    ...(input.challenges !== undefined ? { challenges: input.challenges.trim().slice(0, 1500) } : {}),
    ...(input.improvementSuggestions !== undefined
      ? { improvementSuggestions: input.improvementSuggestions.trim().slice(0, 1500) }
      : {}),
    ...(input.howToStart !== undefined ? { howToStart: input.howToStart.trim().slice(0, 1500) } : {}),
    ...(input.resourcesNeeded !== undefined
      ? { resourcesNeeded: input.resourcesNeeded.trim().slice(0, 1500) }
      : {}),
    ...(input.firstCustomers !== undefined
      ? { firstCustomers: input.firstCustomers.trim().slice(0, 1500) }
      : {}),
  };

  try {
    if (input.id) {
      await updateDoc(doc(db, 'business_ideas', id), {
        title: input.title.trim().slice(0, 140),
        description: input.description.trim().slice(0, 3000),
        category: input.category,
        country: normalizedCountry,
        ...optionalContent,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'business_ideas', id), {
        id,
        authorId: uid,
        authorName: (authorName || 'Empreendedor').trim().slice(0, 120),
        ...(authorBusinessName ? { authorBusinessName: authorBusinessName.trim().slice(0, 120) } : {}),
        title: input.title.trim().slice(0, 140),
        description: input.description.trim().slice(0, 3000),
        category: input.category,
        country: normalizedCountry,
        ...optionalContent,
        isEditorial: false,
        featured: false,
        status: 'published',
        likesCount: 0,
        commentsCount: 0,
        bookmarksCount: 0,
        reportsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `business_ideas/${id}`);
  }
}

export async function deleteOwnBusinessIdea(ideaId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'business_ideas', ideaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `business_ideas/${ideaId}`);
  }
}

export async function toggleIdeaLike(ideaId: string, uid: string): Promise<boolean> {
  const likeId = `${ideaId}_${uid}`;
  const likeRef = doc(db, 'business_idea_likes', likeId);
  const ideaRef = doc(db, 'business_ideas', ideaId);
  try {
    return await runTransaction(db, async (tx) => {
      const [likeSnap, ideaSnap] = await Promise.all([tx.get(likeRef), tx.get(ideaRef)]);
      if (!ideaSnap.exists()) throw new Error('Ideia não encontrada.');
      const idea = ideaSnap.data() as BusinessIdea;
      if (likeSnap.exists()) {
        tx.delete(likeRef);
        tx.update(ideaRef, { likesCount: Math.max(0, (idea.likesCount || 0) - 1) });
        return false;
      }
      tx.set(likeRef, {
        id: likeId,
        ideaId,
        userId: uid,
        createdAt: serverTimestamp(),
      });
      tx.update(ideaRef, { likesCount: (idea.likesCount || 0) + 1 });
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `business_idea_likes/${likeId}`);
  }
}

export async function toggleIdeaBookmark(ideaId: string, uid: string): Promise<boolean> {
  const bookmarkId = `${ideaId}_${uid}`;
  const bookmarkRef = doc(db, 'business_idea_bookmarks', bookmarkId);
  const ideaRef = doc(db, 'business_ideas', ideaId);
  try {
    return await runTransaction(db, async (tx) => {
      const [bookmarkSnap, ideaSnap] = await Promise.all([tx.get(bookmarkRef), tx.get(ideaRef)]);
      if (!ideaSnap.exists()) throw new Error('Ideia não encontrada.');
      const idea = ideaSnap.data() as BusinessIdea;
      if (bookmarkSnap.exists()) {
        tx.delete(bookmarkRef);
        tx.update(ideaRef, { bookmarksCount: Math.max(0, (idea.bookmarksCount || 0) - 1) });
        return false;
      }
      tx.set(bookmarkRef, {
        id: bookmarkId,
        ideaId,
        userId: uid,
        createdAt: serverTimestamp(),
      });
      tx.update(ideaRef, { bookmarksCount: (idea.bookmarksCount || 0) + 1 });
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `business_idea_bookmarks/${bookmarkId}`);
  }
}

export async function listIdeaComments(ideaId: string): Promise<BusinessIdeaComment[]> {
  try {
    const q = query(
      collection(db, 'business_idea_comments'),
      where('ideaId', '==', ideaId),
      where('status', '==', 'visible'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BusinessIdeaComment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_idea_comments');
  }
}

export async function addIdeaComment(input: {
  ideaId: string;
  parentCommentId?: string;
  authorId: string;
  authorName: string;
  authorBusinessName?: string;
  content: string;
}): Promise<string> {
  const commentId = makeId('comm');
  const ideaRef = doc(db, 'business_ideas', input.ideaId);
  const commentRef = doc(db, 'business_idea_comments', commentId);
  try {
    await runTransaction(db, async (tx) => {
      const ideaSnap = await tx.get(ideaRef);
      if (!ideaSnap.exists()) throw new Error('Publicação não encontrada.');
      const idea = ideaSnap.data() as BusinessIdea;
      if (idea.status !== 'published') throw new Error('Esta publicação não está aberta a comentários.');

      tx.set(commentRef, {
        id: commentId,
        ideaId: input.ideaId,
        ...(input.parentCommentId ? { parentCommentId: input.parentCommentId } : {}),
        authorId: input.authorId,
        authorName: (input.authorName || 'Utilizador').trim().slice(0, 120),
        ...(input.authorBusinessName
          ? { authorBusinessName: input.authorBusinessName.trim().slice(0, 120) }
          : {}),
        content: input.content.trim().slice(0, 1200),
        status: 'visible',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(ideaRef, { commentsCount: (idea.commentsCount || 0) + 1 });
    });
    return commentId;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Publicação') || error.message.includes('publicação'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `business_idea_comments/${commentId}`);
  }
}

export async function deleteOwnIdeaComment(commentId: string, ideaId: string): Promise<void> {
  const commentRef = doc(db, 'business_idea_comments', commentId);
  const ideaRef = doc(db, 'business_ideas', ideaId);
  try {
    await runTransaction(db, async (tx) => {
      const [commentSnap, ideaSnap] = await Promise.all([tx.get(commentRef), tx.get(ideaRef)]);
      if (!commentSnap.exists()) return;
      tx.delete(commentRef);
      if (ideaSnap.exists()) {
        const idea = ideaSnap.data() as BusinessIdea;
        tx.update(ideaRef, { commentsCount: Math.max(0, (idea.commentsCount || 0) - 1) });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `business_idea_comments/${commentId}`);
  }
}

export async function submitIdeaReport(input: {
  ideaId: string;
  ideaTitle: string;
  reporterUid: string;
  reason: string;
}): Promise<void> {
  const reportId = `${input.ideaId}_${input.reporterUid}`;
  const reportRef = doc(db, 'business_idea_reports', reportId);
  const ideaRef = doc(db, 'business_ideas', input.ideaId);
  try {
    await runTransaction(db, async (tx) => {
      const [reportSnap, ideaSnap] = await Promise.all([tx.get(reportRef), tx.get(ideaRef)]);
      if (reportSnap.exists()) {
        throw new Error('Já enviou uma denúncia para esta publicação.');
      }
      if (!ideaSnap.exists()) {
        throw new Error('Publicação não encontrada.');
      }
      const idea = ideaSnap.data() as BusinessIdea;
      tx.set(reportRef, {
        id: reportId,
        ideaId: input.ideaId,
        ideaTitle: input.ideaTitle.trim().slice(0, 140),
        reporterUid: input.reporterUid,
        reason: input.reason.trim().slice(0, 600),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(ideaRef, { reportsCount: (idea.reportsCount || 0) + 1 });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('denúncia') || error.message.includes('Publicação'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `business_idea_reports/${reportId}`);
  }
}

export async function moderateBusinessIdeaByAdmin(input: {
  ideaId: string;
  ideaTitle: string;
  status: BusinessIdea['status'];
  featured: boolean;
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'business_ideas', input.ideaId), {
      status: input.status,
      featured: input.featured,
      updatedAt: serverTimestamp(),
    });
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'COMMUNITY_IDEA_MODERATED',
      targetCollection: 'business_ideas',
      targetId: input.ideaId,
      details: `${input.ideaTitle} · Estado=${input.status} · Destaque=${input.featured}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `business_ideas/${input.ideaId}`);
  }
}

export async function createEditorialIdeaByAdmin(input: {
  title: string;
  description: string;
  category: BusinessCommunityCategory;
  country: string;
  howToStart?: string;
  resourcesNeeded?: string;
  firstCustomers?: string;
  challenges?: string;
  personalExperience?: string;
  improvementSuggestions?: string;
  imageUrl?: string;
  featured: boolean;
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<string> {
  const id = makeId('editorial');
  const safeImage = sanitizeCommunityImageUrl(input.imageUrl);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'business_ideas', id), {
      id,
      authorId: 'vendefacil_team',
      authorName: 'Equipa VENDEFÁCIL AI',
      authorBusinessName: 'Equipa VENDEFÁCIL AI',
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 3000),
      category: input.category,
      country: normalizeCommunityCountry(input.country),
      ...(safeImage ? { imageUrl: safeImage } : {}),
      ...(input.howToStart?.trim() ? { howToStart: input.howToStart.trim().slice(0, 1500) } : {}),
      ...(input.resourcesNeeded?.trim()
        ? { resourcesNeeded: input.resourcesNeeded.trim().slice(0, 1500) }
        : {}),
      ...(input.firstCustomers?.trim()
        ? { firstCustomers: input.firstCustomers.trim().slice(0, 1500) }
        : {}),
      ...(input.challenges?.trim() ? { challenges: input.challenges.trim().slice(0, 1500) } : {}),
      ...(input.personalExperience?.trim()
        ? { personalExperience: input.personalExperience.trim().slice(0, 1500) }
        : {}),
      ...(input.improvementSuggestions?.trim()
        ? { improvementSuggestions: input.improvementSuggestions.trim().slice(0, 1500) }
        : {}),
      isEditorial: true,
      featured: Boolean(input.featured),
      status: 'published',
      likesCount: 0,
      commentsCount: 0,
      bookmarksCount: 0,
      reportsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'COMMUNITY_EDITORIAL_CREATED',
      targetCollection: 'business_ideas',
      targetId: id,
      details: `Nova ideia editorial: ${input.title.slice(0, 120)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `business_ideas/${id}`);
  }
}

export async function deleteBusinessIdeaByAdmin(input: {
  ideaId: string;
  ideaTitle: string;
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'business_ideas', input.ideaId));
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'COMMUNITY_IDEA_DELETED',
      targetCollection: 'business_ideas',
      targetId: input.ideaId,
      details: `Ideia removida: ${input.ideaTitle.slice(0, 120)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `business_ideas/${input.ideaId}`);
  }
}

export async function resolveBusinessIdeaReport(input: {
  reportId: string;
  ideaId: string;
  status: BusinessIdeaReport['status'];
  resolutionNote: string;
  blockIdea?: boolean;
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'business_idea_reports', input.reportId), {
      status: input.status,
      resolutionNote: input.resolutionNote.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    if (input.blockIdea) {
      batch.update(doc(db, 'business_ideas', input.ideaId), {
        status: 'blocked',
        featured: false,
        updatedAt: serverTimestamp(),
      });
    }
    const logId = makeId('log');
    batch.set(doc(db, 'admin_logs', logId), {
      id: logId,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'COMMUNITY_REPORT_UPDATED',
      targetCollection: 'business_idea_reports',
      targetId: input.reportId,
      details: `${input.status}${input.blockIdea ? ' · Publicação bloqueada' : ''}: ${input.resolutionNote.slice(0, 160)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `business_idea_reports/${input.reportId}`);
  }
}

