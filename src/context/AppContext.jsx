import {useAccess} from './access';
import {loadStore, STORAGE_KEY, validate} from './store';
import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  DEFAULT_CURRENCY,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_PARTNERS,
  INITIAL_PARTNER_WITHDRAWALS,
  INITIAL_CUSTOMERS,
  INITIAL_SUPPLIERS,
  INITIAL_EXPENSES,
  INITIAL_INVOICES,
} from '../data/initialClothingData';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { soundFX } from '../utils/soundEffects';

const AppContext = createContext();

const THEME_KEY='londan_theme';
export const AppProvider = ({ children }) => {
  // Theme State
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem(THEME_KEY) || 'light';
  });

  const [store] = useState(loadStore);
  const [failure, setFailure] = useState(store.error);
  const initial = store.data;
  // Active Navigation Tab
  const [activeTab, setActiveTab] = useState('pos');

  // Business Data States (Loaded from LocalStorage or Seed)
  const [currency, setCurrency] = useState(initial.currency ?? DEFAULT_CURRENCY);
  const [products, setProducts] = useState(initial.products ?? INITIAL_PRODUCTS);
  const [categories, setCategories] = useState(initial.categories ?? INITIAL_CATEGORIES);
  const [partners, setPartners] = useState(initial.partners ?? INITIAL_PARTNERS);
  const [partnerWithdrawals, setPartnerWithdrawals] = useState(initial.partnerWithdrawals ?? INITIAL_PARTNER_WITHDRAWALS);
  const [customers, setCustomers] = useState(initial.customers ?? INITIAL_CUSTOMERS);
  const [suppliers, setSuppliers] = useState(initial.suppliers ?? INITIAL_SUPPLIERS);
  const [expenses, setExpenses] = useState(initial.expenses ?? INITIAL_EXPENSES);
  const [invoices, setInvoices] = useState(initial.invoices ?? INITIAL_INVOICES);

  // POS State
  const [cart, setCart] = useState([]);
  const [suspendedOrders, setSuspendedOrders] = useState(initial.suspendedOrders ?? []);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [cartDiscount, setCartDiscount] = useState(0); // discount in amount or percent
  const [lastPrintedInvoice, setLastPrintedInvoice] = useState(null);

  // Cash Drawer State
  const [cashDrawer, setCashDrawer] = useState(initial.cashDrawer ?? {
    isOpen: true,
    openingBalance: 500,
    openedAt: new Date().toISOString(),
    notes: 'بداية الوردية الصباحية',
  });

  // Notifications / Toast
  const [toast, setToast] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(null);

  // Network Offline / Online State
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  // PWA & Desktop Install Prompt State
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalledApp, setIsInstalledApp] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  });

  // Track Network Changes
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('تمت استعادة الاتصال بالإنترنت 🟢', 'success');
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('أنت تعمل الآن بدون إنترنت (أوفلاين) 🟡 - جميع البيانات وفواتير الكاشير تُحفظ محلياً', 'info');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Listen for PWA Install Prompt (Windows / Desktop / Android)
  useEffect(() => {
    const handlePrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleAppInstalled = () => {
      setIsInstalledApp(true);
      setInstallPrompt(null);
      showToast('تم تثبيت تطبيق بوتيك لندن للأزياء على جهازك بنجاح! 🎉', 'success');
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const installPWA = async () => {
    if (!installPrompt) {
      showToast('لتثبيت التطبيق على ويندوز: اضغط على أيقونة (⊕ تثبيت) في شريط عنوان متصفحك (Chrome أو Edge)', 'info');
      return;
    }
    try {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } catch (e) {
      console.warn('Install error:', e);
    }
  };

  // Apply Theme to DOM
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // Keep the original snapshot untouched until an actual business edit.
  useEffect(() => {
    const stop = e => {
      if (!e.key || ['londan_accounts_v2', STORAGE_KEY].includes(e.key))
        setFailure('تغيّرت البيانات في نافذة أخرى. أعد فتح التطبيق لتحديثها.');
    };
    window.addEventListener('storage',stop);
    return ()=>window.removeEventListener('storage',stop);
  },[]);
  useEffect(() => {
    if (failure) return;
    try {
      const stateToSave = {
        ...initial, currency,
        products,
        categories,
        partners,
        partnerWithdrawals,
        customers,
        suppliers,
        expenses,
        invoices,
        cashDrawer,
        suspendedOrders,
      };
      const encoded=JSON.stringify(stateToSave);
      if (store.last===undefined) { store.last=encoded; return; }
      if (store.last===encoded) return;
      if (localStorage.getItem(STORAGE_KEY)!==store.raw) throw Error();
      localStorage.setItem(STORAGE_KEY,encoded);
      store.last=store.raw=encoded;
    } catch {
      setFailure('فشل حفظ آخر تغيير. لا تكرر البيع قبل التحقق من المساحة والسجل. النسخة السابقة محفوظة.');
    }
  }, [currency,
    products,
    categories,
    partners,
    partnerWithdrawals,
    customers,
    suppliers,
    expenses,
    invoices,
    cashDrawer,
    suspendedOrders,
  ]);

  // Supabase Cloud Sync (Optional Realtime Backup)
  const syncWithSupabase = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setIsSyncing(true);
    try {
      const payload = {
        products,
        categories,
        partners,
        partnerWithdrawals,
        customers,
        suppliers,
        expenses,
        invoices,
        cashDrawer,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('app_state')
        .upsert({ id: 'main', state: payload, updated_at: new Date().toISOString() });

      if (!error) {
        setLastSyncTime(new Date());
        showToast('تمت المزامنة السحابية بنجاح ☁️', 'success');
      } else {
        console.warn('Supabase sync warning:', error);
      }
    } catch (err) {
      console.warn('Supabase sync failed (offline fallback active):', err);
    } finally {
      setIsSyncing(false);
    }
  };

  const showToast = (message, type = 'info') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Toggle Theme
  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // -------------------------------------------------------------
  // POS & Cart Operations
  // -------------------------------------------------------------
  const addToCart = (product, selectedVariant) => {
    if (!product) return;

    // Check available stock
    const variantStock = selectedVariant ? selectedVariant.stock : 0;
    const existingIndex = cart.findIndex(
      (item) =>
        item.productId === product.id &&
        item.size === selectedVariant?.size &&
        item.color === selectedVariant?.color
    );

    const currentQtyInCart = existingIndex > -1 ? cart[existingIndex].qty : 0;

    if (currentQtyInCart + 1 > variantStock) {
      soundFX.playError();
      showToast(`الكمية المتاحة من المقاس (${selectedVariant?.size}) واللون (${selectedVariant?.color}) هي ${variantStock} فقط!`, 'error');
      return;
    }

    soundFX.playScan();

    if (existingIndex > -1) {
      const updated = [...cart];
      updated[existingIndex].qty += 1;
      setCart(updated);
    } else {
      const newItem = {
        cartItemId: `${product.id}-${selectedVariant?.size}-${selectedVariant?.color}-${Date.now()}`,
        productId: product.id,
        name: product.name,
        category: product.category,
        sku: product.sku,
        barcode: product.barcode,
        price: product.price,
        cost: product.cost,
        image: product.image,
        size: selectedVariant?.size || 'Standard',
        color: selectedVariant?.color || 'افتراضي',
        availableStock: variantStock,
        qty: 1,
      };
      setCart((prev) => [newItem, ...prev]);
    }
  };

  const updateCartQty = (cartItemId, newQty) => {
    if (newQty <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    const targetItem = cart.find((i) => i.cartItemId === cartItemId);
    if (targetItem && newQty > targetItem.availableStock) {
      soundFX.playError();
      showToast(`عفواً، المخزون المتوفر هو ${targetItem.availableStock} قطعة فقط`, 'error');
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.cartItemId === cartItemId ? { ...item, qty: newQty } : item
      )
    );
  };

  const removeFromCart = (cartItemId) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const clearCart = () => {
    setCart([]);
    setCartDiscount(0);
    setSelectedCustomer(null);
  };

  // Hold / Suspend Order
  const holdOrder = (note = '') => {
    if (cart.length === 0) {
      showToast('السلة فارغة، لا يمكن تعليق الفاتورة', 'error');
      return;
    }
    const suspended = {
      id: `HOLD-${Date.now().toString().slice(-4)}`,
      items: [...cart],
      discount: cartDiscount,
      customer: selectedCustomer,
      note: note || `فاتورة معلقة - ${new Date().toLocaleTimeString('ar-SA')}`,
      date: new Date().toISOString(),
    };
    setSuspendedOrders((prev) => [suspended, ...prev]);
    clearCart();
    soundFX.playSuccess();
    showToast('تم تعليق الفاتورة بنجاح. يمكنك استعادتها بأي وقت', 'info');
  };

  // Restore Suspended Order
  const restoreOrder = (orderId) => {
    const order = suspendedOrders.find((o) => o.id === orderId);
    if (!order) return;
    if (order.discount > order.items.reduce((sum,i)=>sum+i.price*i.qty,0)*currentUser.limit/100)
      return showToast('خصم الفاتورة يتجاوز صلاحيتك','error');
    setCart(order.items);
    setCartDiscount(order.discount || 0);
    setSelectedCustomer(order.customer || null);
    setSuspendedOrders((prev) => prev.filter((o) => o.id !== orderId));
    soundFX.playScan();
    showToast(`تم استرجاع الفاتورة رقم ${orderId}`, 'success');
  };

  const deleteSuspendedOrder = (orderId) => {
    setSuspendedOrders((prev) => prev.filter((o) => o.id !== orderId));
    showToast('تم حذف الفاتورة المعلقة', 'info');
  };

  // Cart Calculations
  const cartSubtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  }, [cart]);

  const cartCostTotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.cost * item.qty, 0);
  }, [cart]);

  const cartTotal = useMemo(() => {
    const finalAmount = cartSubtotal - (cartDiscount || 0);
    return Math.max(0, finalAmount);
  }, [cartSubtotal, cartDiscount]);

  // Complete Checkout Sale
  const completeCheckout = ({
    paymentMethod = 'كاش',
    paidAmount = 0,
    changeAmount = 0,
    notes = '',
    customCustomerName = null,
  }) => {
    if (!can('pos') || !cart.length) return null;
    if (!Number.isFinite(cartDiscount) || cartDiscount<0 || cartDiscount>cartSubtotal*currentUser.limit/100) {
      showToast('حد الخصم المسموح '+currentUser.limit+'%','error');
      return null;
    }

    const prefix='INV-'+new Date().getFullYear()+'-';
    const last=invoices.reduce((n,i)=>String(i.id).startsWith(prefix)?Math.max(n,Number(i.id.slice(prefix.length))||0):n,invoices.length);
    const invoiceNumber=prefix+String(last+1).padStart(4,'0');

    const customerObj = selectedCustomer || {
      id: 'cust-1',
      name: customCustomerName || 'زبون نقدي عام',
    };

    const newInvoice = {
      id: invoiceNumber,
      date: new Date().toISOString(),
      customerName: customerObj.name,
      customerId: customerObj.id,
      cashierName: currentUser.name, cashierId: currentUser.id,
      paymentMethod,
      subtotal: cartSubtotal,
      discount: cartDiscount,
      tax: 0,
      total: cartTotal,
      paidAmount: Number(paidAmount) || cartTotal,
      changeAmount: Number(changeAmount) || 0,
      costTotal: cartCostTotal,
      netProfit: cartTotal - cartCostTotal,
      notes,
      status: 'paid',
      items: cart.map((i) => ({
        id: i.productId,
        name: i.name,
        variant: `${i.size} / ${i.color}`,
        size: i.size,
        color: i.color,
        qty: i.qty,
        price: i.price,
        cost: i.cost,
      })),
    };

    // 1. Deduct variant stock from products
    setProducts((prevProducts) => {
      return prevProducts.map((p) => {
        const cartItemsForProduct = cart.filter((c) => c.productId === p.id);
        if (cartItemsForProduct.length === 0) return p;

        const updatedVariants = p.variants.map((v) => {
          const match = cartItemsForProduct.find(
            (c) => c.size === v.size && c.color === v.color
          );
          if (match) {
            return { ...v, stock: Math.max(0, v.stock - match.qty) };
          }
          return v;
        });

        return { ...p, variants: updatedVariants };
      });
    });

    // 2. Add Invoice to Invoices
    setInvoices((prev) => [newInvoice, ...prev]);

    // 3. Update Customer records if debt or loyal customer
    if (customerObj.id && customerObj.id !== 'cust-1') {
      setCustomers((prev) =>
        prev.map((c) => {
          if (c.id === customerObj.id) {
            const addedDebt = paymentMethod === 'آجل / ذمم' ? cartTotal : 0;
            return {
              ...c,
              totalPurchases: (c.totalPurchases || 0) + cartTotal,
              ordersCount: (c.ordersCount || 0) + 1,
              balance: (c.balance || 0) + addedDebt,
            };
          }
          return c;
        })
      );
    }

    // 4. Save Last Printed Invoice
    setLastPrintedInvoice(newInvoice);

    // 5. Sound & Celebration
    soundFX.playSuccess();
    clearCart();

    record('بيع '+invoiceNumber+' • '+cartTotal+' '+currency.symbol);
    return newInvoice;
  };

  // -------------------------------------------------------------
  // Returns & Exchanges
  // -------------------------------------------------------------
  const processReturnInvoice = (invoiceId, returnReason = '') => {
    const targetInvoice = invoices.find((inv) => inv.id === invoiceId);
    if (!targetInvoice || targetInvoice.status === 'returned') return;

    // 1. Mark as returned
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'returned',
              returnedAt: new Date().toISOString(),
              returnReason,
            }
          : inv
      )
    );

    // 2. Restock products
    setProducts((prev) => {
      return prev.map((p) => {
        const itemsToRestock = targetInvoice.items.filter((item) => item.id === p.id);
        if (itemsToRestock.length === 0) return p;

        const updatedVariants = p.variants.map((v) => {
          const matchedItem = itemsToRestock.find(
            (item) => item.size === v.size && item.color === v.color
          );
          if (matchedItem) {
            return { ...v, stock: v.stock + matchedItem.qty };
          }
          return v;
        });

        return { ...p, variants: updatedVariants };
      });
    });

    // 3. Adjust customer balance if it was debt
    if (targetInvoice.paymentMethod === 'آجل / ذمم' && targetInvoice.customerId) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === targetInvoice.customerId
            ? { ...c, balance: Math.max(0, (c.balance || 0) - targetInvoice.total) }
            : c
        )
      );
    }

    soundFX.playSuccess();
    showToast(`تم إرجاع الفاتورة ${invoiceId} واستعادة القطع للمخزون`, 'info');
  };

  // Delete Invoice
  const deleteInvoice = (invoiceId, restockItems = true) => {
    const targetInvoice = invoices.find((inv) => inv.id === invoiceId);
    if (!targetInvoice) return;

    // 1. Restock items if requested and invoice was not already returned
    if (restockItems && targetInvoice.status !== 'returned') {
      setProducts((prev) => {
        return prev.map((p) => {
          const itemsToRestock = targetInvoice.items?.filter((item) => item.id === p.id) || [];
          if (itemsToRestock.length === 0) return p;

          const updatedVariants = p.variants.map((v) => {
            const matchedItem = itemsToRestock.find(
              (item) => item.size === v.size && item.color === v.color
            );
            if (matchedItem) {
              return { ...v, stock: v.stock + matchedItem.qty };
            }
            return v;
          });

          return { ...p, variants: updatedVariants };
        });
      });
    }

    // 2. Adjust customer balance if it was debt
    if (targetInvoice.paymentMethod === 'آجل / ذمم' && targetInvoice.customerId && targetInvoice.status !== 'returned') {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === targetInvoice.customerId
            ? { ...c, balance: Math.max(0, (c.balance || 0) - targetInvoice.total) }
            : c
        )
      );
    }

    // 3. Remove invoice from state
    setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId));

    soundFX.playSuccess();
    showToast(`تم حذف الفاتورة ${invoiceId} ${restockItems ? 'واستعادة القطع للمخزون' : ''}`, 'info');
  };

  // -------------------------------------------------------------
  // Partners & Profit Sharing Management
  // -------------------------------------------------------------
  const addPartner = (partnerData) => {
    const newPartner = {
      id: `part-${Date.now()}`,
      sharePercentage: Number(partnerData.sharePercentage) || 0,
      initialCapital: Number(partnerData.initialCapital) || 0,
      totalWithdrawals: 0,
      joinDate: new Date().toISOString().split('T')[0],
      ...partnerData,
    };
    setPartners((prev) => [...prev, newPartner]);
    showToast(`تم إضافة الشريك ${newPartner.name} بنجاح`, 'success');
  };

  const updatePartner = (id, partnerData) => {
    setPartners((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...partnerData } : p))
    );
    showToast('تم تحديث بيانات الشريك بنجاح', 'success');
  };

  const deletePartner = (id) => {
    setPartners((prev) => prev.filter((p) => p.id !== id));
    showToast('تم حذف الشريك', 'info');
  };

  const recordPartnerWithdrawal = (withdrawalData) => {
    const amount = Number(withdrawalData.amount) || 0;
    const newWithdrawal = {
      id: `wdr-${Date.now()}`,
      date: withdrawalData.date || new Date().toISOString().split('T')[0],
      amount,
      reason: withdrawalData.reason || 'سحوبات أرباح شخصية',
      paymentMethod: withdrawalData.paymentMethod || 'كاش',
      partnerId: withdrawalData.partnerId,
      partnerName: withdrawalData.partnerName,
    };

    setPartnerWithdrawals((prev) => [newWithdrawal, ...prev]);

    // Update Partner total withdrawals
    setPartners((prev) =>
      prev.map((p) =>
        p.id === withdrawalData.partnerId
          ? { ...p, totalWithdrawals: (p.totalWithdrawals || 0) + amount }
          : p
      )
    );

    soundFX.playSuccess();
    showToast(`تم تسجيل سحب بمبلغ ${amount} ${currency.symbol} للشريك`, 'success');
  };

  // Profit Distribution Calculation
  // Total Revenue = Paid Sales
  // Total Cost of Goods Sold = Invoice Cost
  // Gross Profit = Total Revenue - Total COGS
  // Total Operating Expenses = All Expenses
  // Net Business Profit = Gross Profit - Operating Expenses
  const partnerFinancialSummary = useMemo(() => {
    const paidInvoices = invoices.filter((inv) => inv.status === 'paid');
    const totalRevenue = paidInvoices.reduce((acc, inv) => acc + inv.total, 0);
    const totalCOGS = paidInvoices.reduce((acc, inv) => acc + inv.costTotal, 0);
    const grossProfit = totalRevenue - totalCOGS;

    const totalExpenses = expenses.reduce((acc, exp) => acc + exp.amount, 0);
    const netBusinessProfit = grossProfit - totalExpenses;

    const partnerCalculations = partners.map((partner) => {
      const shareRatio = (partner.sharePercentage || 0) / 100;
      const profitShare = netBusinessProfit * shareRatio;
      const netPayable = profitShare - (partner.totalWithdrawals || 0);

      return {
        ...partner,
        profitShare,
        netPayable,
      };
    });

    return {
      totalRevenue,
      totalCOGS,
      grossProfit,
      totalExpenses,
      netBusinessProfit,
      partners: partnerCalculations,
    };
  }, [invoices, expenses, partners]);

  // -------------------------------------------------------------
  // Categories Management (إضافة، تعديل، حذف الأقسام)
  // -------------------------------------------------------------
  const addCategory = (categoryName) => {
    const trimmed = (categoryName || '').trim();
    if (!trimmed) {
      soundFX.playError();
      showToast('يرجى إدخال اسم القسم', 'error');
      return { success: false, error: 'اسم القسم فارغ' };
    }

    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      soundFX.playError();
      showToast('هذا القسم موجود بالفعل', 'error');
      return { success: false, error: 'القسم موجود بالفعل' };
    }

    setCategories((prev) => [...prev, trimmed]);
    soundFX.playSuccess();
    showToast(`تمت إضافة قسم "${trimmed}" بنجاح`, 'success');
    return { success: true, category: trimmed };
  };

  const updateCategory = (oldName, newName) => {
    const trimmedOld = (oldName || '').trim();
    const trimmedNew = (newName || '').trim();

    if (trimmedOld === 'الكل') {
      soundFX.playError();
      showToast('لا يمكن تعديل قسم "الكل" الافتراضي', 'error');
      return { success: false, error: 'لا يمكن تعديل قسم الكل' };
    }

    if (!trimmedNew) {
      soundFX.playError();
      showToast('اسم القسم الجديد لا يمكن أن يكون فارغاً', 'error');
      return { success: false, error: 'اسم القسم الجديد فارغ' };
    }

    if (
      trimmedOld.toLowerCase() !== trimmedNew.toLowerCase() &&
      categories.some((c) => c.toLowerCase() === trimmedNew.toLowerCase())
    ) {
      soundFX.playError();
      showToast('يوجد قسم آخر بنفس هذا الاسم بالفعل', 'error');
      return { success: false, error: 'الاسم مكرر' };
    }

    // 1. Update categories list
    setCategories((prev) =>
      prev.map((c) => (c === trimmedOld ? trimmedNew : c))
    );

    // 2. Cascade rename into all products
    setProducts((prev) =>
      prev.map((p) =>
        p.category === trimmedOld ? { ...p, category: trimmedNew } : p
      )
    );

    soundFX.playSuccess();
    showToast(`تم تعديل القسم من "${trimmedOld}" إلى "${trimmedNew}"`, 'success');
    return { success: true };
  };

  const deleteCategory = (categoryName, fallbackCategory = '') => {
    const trimmed = (categoryName || '').trim();

    if (trimmed === 'الكل') {
      soundFX.playError();
      showToast('لا يمكن حذف قسم "الكل" الافتراضي', 'error');
      return { success: false, error: 'لا يمكن حذف قسم الكل' };
    }

    const nonAllCategories = categories.filter((c) => c !== 'الكل');
    if (nonAllCategories.length <= 1) {
      soundFX.playError();
      showToast('يجب أن يبقى قسم واحد على الأقل في النظام', 'error');
      return { success: false, error: 'يجب أن يبقى قسم واحد على الأقل' };
    }

    const targetFallback =
      fallbackCategory && fallbackCategory !== trimmed
        ? fallbackCategory
        : nonAllCategories.find((c) => c !== trimmed) || 'أزياء عامة';

    let affectedCount = 0;
    setProducts((prev) =>
      prev.map((p) => {
        if (p.category === trimmed) {
          affectedCount++;
          return { ...p, category: targetFallback };
        }
        return p;
      })
    );

    setCategories((prev) => prev.filter((c) => c !== trimmed));

    soundFX.playSuccess();
    showToast(
      `تم حذف قسم "${trimmed}" بنجاح ${
        affectedCount > 0 ? `(تم نقل ${affectedCount} منتج إلى قسم "${targetFallback}")` : ''
      }`,
      'info'
    );
    return { success: true };
  };

  // -------------------------------------------------------------
  // Inventory CRUD
  // -------------------------------------------------------------
  const addProduct = (prodData) => {
    const newProduct = {
      id: `prod-${Date.now()}`,
      variants: [],
      minStockAlert: 5,
      ...prodData,
    };
    setProducts((prev) => [newProduct, ...prev]);
    showToast(`تمت إضافة صنف جديد: ${newProduct.name}`, 'success');
  };

  const updateProduct = (id, prodData) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...prodData } : p))
    );
    showToast('تم تحديث بيانات الصنف بنجاح', 'success');
  };

  const deleteProduct = (id) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    showToast('تم حذف الصنف من المخزون', 'info');
  };

  // -------------------------------------------------------------
  // Expenses & Customers CRUD
  // -------------------------------------------------------------
  const addExpense = (expData) => {
    const newExpense = {
      id: `exp-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      ...expData,
      amount: Number(expData.amount) || 0,
    };
    setExpenses((prev) => [newExpense, ...prev]);
    showToast('تم تسجيل المصروف بنجاح', 'success');
  };

  const deleteExpense = (id) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    showToast('تم حذف المصروف', 'info');
  };

  const addCustomer = (custData) => {
    const newCust = {
      id: `cust-${Date.now()}`,
      balance: 0,
      totalPurchases: 0,
      ordersCount: 0,
      ...custData,
    };
    setCustomers((prev) => [...prev, newCust]);
    showToast(`تمت إضافة العميل ${newCust.name}`, 'success');
  };

  const settleCustomerDebt = (customerId, amountPaid) => {
    const amount = Number(amountPaid) || 0;
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? { ...c, balance: Math.max(0, (c.balance || 0) - amount) }
          : c
      )
    );
    showToast(`تم تسجيل سداد دفعة بقيمة ${amount} ${currency.symbol}`, 'success');
  };

  // -------------------------------------------------------------
  // Authentication & Admin Account Management
  // -------------------------------------------------------------
  const {currentUser,can,authenticate,record,saveAccount,users,activity,signOut}=useAccess(showToast);
  async function login(...args) {
    const result=await authenticate(...args);
    if (result.tab) setActiveTab(result.tab);
    return result;
  }
  function logout() {
    if (cart.length) {
      if (!confirm('تعليق الفاتورة الحالية وتبديل الحساب؟')) return;
      holdOrder();
    }
    clearCart();
    setLastPrintedInvoice(null);
    setToast(null);
    signOut();
  }
  function restoreBackup(data) {
    if (!can('settings')) return;
    validate(data);
    if (!confirm('استبدال البيانات الحالية بمحتويات النسخة المختارة؟')) return;
    const values={products:setProducts,categories:setCategories,customers:setCustomers,suppliers:setSuppliers,
      partners:setPartners,partnerWithdrawals:setPartnerWithdrawals,expenses:setExpenses,invoices:setInvoices,
      cashDrawer:setCashDrawer,suspendedOrders:setSuspendedOrders,currency:setCurrency};
    for (const [key,set] of Object.entries(values)) if (data[key]!=null) set(data[key]);
    clearCart();
    record('استعادة نسخة احتياطية');
    showToast('تم استيراد النسخة','success');
  }
  const guard=(permission,action,label)=>(...args)=>{
    if (!can(permission) || (permission==='cancel'&&!can('invoices'))) return showToast('غير مصرح بهذه العملية','error');
    const result=action(...args);
    if(label && result?.success!==false) record(label);
    return result;
  };
  if (failure) return <div role="alert" className="p-10 text-xl">{failure}</div>;
  return (
    <AppContext.Provider value={{
        currentUser, login, logout, can, restoreBackup,
        ...(can('accounts')?{users,activity,saveAccount,adminCredentials:currentUser,
          updateAdminCredentials:async(email,password,name)=>{
            try {await saveAccount({...currentUser,email,name},password)}
            catch(e){showToast(e.message,'error')}
          }}:{}),
        theme,
        toggleTheme,
        activeTab,
        setActiveTab:key=>can(key)?setActiveTab(key):showToast('غير مصرح','error'),
        currency,
        setCurrency:guard('settings',setCurrency),
        products,
        setProducts:guard('settings',setProducts),
        categories,
        setCategories:guard('settings',setCategories),
        partners,
        partnerWithdrawals,
        customers,
        suppliers,
        expenses,
        invoices,
        cart,
        cartSubtotal,
        cartCostTotal,
        cartTotal,
        cartDiscount,
        setCartDiscount:value=>{
          if (value<0 || value>cartSubtotal*currentUser.limit/100) return showToast('حد الخصم '+currentUser.limit+'%','error');
          setCartDiscount(value);
        },
        selectedCustomer,
        setSelectedCustomer:guard('pos',setSelectedCustomer),
        suspendedOrders,
        cashDrawer,
        setCashDrawer:guard('settings',setCashDrawer),
        lastPrintedInvoice,
        setLastPrintedInvoice,
        partnerFinancialSummary,
        // POS Actions
        addToCart:guard('pos',addToCart),
        updateCartQty:guard('pos',updateCartQty),
        removeFromCart:guard('pos',removeFromCart),
        clearCart:guard('pos',clearCart),
        holdOrder:guard('pos',holdOrder),
        restoreOrder:guard('pos',restoreOrder),
        deleteSuspendedOrder:guard('pos',deleteSuspendedOrder,'حذف فاتورة معلقة'),
        completeCheckout,
        processReturnInvoice:guard('cancel',processReturnInvoice,'إرجاع فاتورة'),
        deleteInvoice:guard('cancel',deleteInvoice,'حذف فاتورة'),
        // Partners Actions
        addPartner:guard('partners',addPartner,'إضافة شريك'),
        updatePartner:guard('partners',updatePartner,'تعديل شريك'),
        deletePartner:guard('partners',deletePartner,'حذف شريك'),
        recordPartnerWithdrawal:guard('partners',recordPartnerWithdrawal,'سحب شريك'),
        // Categories Actions
        addCategory:guard('inventory',addCategory,'إضافة قسم'),
        updateCategory:guard('inventory',updateCategory,'تعديل قسم'),
        deleteCategory:guard('inventory',deleteCategory,'حذف قسم'),
        // Products Actions
        addProduct:guard('inventory',addProduct,'إضافة منتج'),
        updateProduct:guard('inventory',updateProduct,'تعديل منتج'),
        deleteProduct:guard('inventory',deleteProduct,'حذف منتج'),
        // Expenses & Customers
        addExpense:guard('expenses',addExpense,'مصروف'),
        deleteExpense:guard('expenses',deleteExpense,'حذف مصروف'),
        addCustomer:guard('customers',addCustomer,'إضافة عميل'),
        settleCustomerDebt:guard('customers',settleCustomerDebt,'تحصيل دين'),
        // Offline & Desktop App
        isOnline,
        installPrompt,
        isInstalledApp,
        installPWA,
        // Sync & UI
        syncWithSupabase:guard('settings',syncWithSupabase),
        isSyncing,
        lastSyncTime,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
