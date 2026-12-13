import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  getBusinessStore,
  listActiveAdvertisements,
  listBusinessCustomers,
  listBusinessExpenses,
  listBusinessOrders,
  listBusinessProducts,
  listBusinessSales,
  listProductHistory,
  listUserNotifications,
} from '../services/firestoreService';
import type {
  Advertisement,
  Customer,
  Expense,
  NotificationItem,
  Order,
  Product,
  ProductHistory,
  Sale,
  Store,
} from '../types';

export interface BusinessDataset {
  products: Product[];
  productHistory: ProductHistory[];
  sales: Sale[];
  expenses: Expense[];
  customers: Customer[];
  orders: Order[];
  store: Store | null;
  ads: Advertisement[];
  notifications: NotificationItem[];
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
}

export function useBusinessData(): BusinessDataset {
  const { authReady, firebaseUser, activeBusiness } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [productHistory, setProductHistory] = useState<ProductHistory[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [store, setStore] = useState<Store | null>(null);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const ownerId = firebaseUser?.uid;
  const businessId = activeBusiness?.id;

  const reload = useCallback(async () => {
    if (!authReady || !ownerId || !businessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [prods, hist, sls, exps, custs, ords, st, activeAds, notifs] = await Promise.all([
        listBusinessProducts(ownerId, businessId),
        listProductHistory(ownerId, businessId),
        listBusinessSales(ownerId, businessId),
        listBusinessExpenses(ownerId, businessId),
        listBusinessCustomers(ownerId, businessId),
        listBusinessOrders(ownerId, businessId),
        getBusinessStore(ownerId, businessId),
        listActiveAdvertisements().catch(() => []),
        listUserNotifications(ownerId).catch(() => []),
      ]);
      setProducts(prods);
      setProductHistory(hist);
      setSales(sls);
      setExpenses(exps);
      setCustomers(custs);
      setOrders(ords);
      setStore(st);
      setAds(activeAds);
      setNotifications(notifs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados do negócio.');
    } finally {
      setLoading(false);
    }
  }, [authReady, ownerId, businessId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    products,
    productHistory,
    sales,
    expenses,
    customers,
    orders,
    store,
    ads,
    notifications,
    loading,
    error,
    reload,
  };
}
