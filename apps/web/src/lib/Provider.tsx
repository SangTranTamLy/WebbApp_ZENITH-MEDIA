import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ownershipKey,
  type Category,
  type Locale,
  type Settings,
} from "@zenith/shared/browser";
import { Context, type Me, type ShopContext } from "./context";
import { api, errorMessage, put, setAccessToken } from "./api";
import { cartItem, useCart } from "./useCart";
import { isDemo, supabase } from "./supabase";

function saved<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function Provider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() =>
    saved("zenith-locale", "vi"),
  );
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    saved("zenith-theme", "light"),
  );
  const [currency, setCurrency] = useState<"VND" | "USD">(() =>
    saved("zenith-currency", "VND"),
  );
  const basket = useCart();
  const connectCart = basket.connect;
  const [cartOpen, setCartOpen] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(!isDemo && !supabase);
  const [notice, setNotice] = useState("");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [configError, setConfigError] = useState<unknown>(null);
  const configRequest = useRef<AbortController | null>(null);
  const priceFormat = useMemo(
    () =>
      new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: currency === "VND" ? 0 : 2,
      }),
    [locale, currency],
  );
  const toast = useCallback((message: string) => setNotice(message), []);
  const refreshMe = useCallback(async () => {
    const next = await api<Me>("/me");
    setMe(next);
  }, []);
  const reloadConfig = useCallback(() => {
    configRequest.current?.abort();
    const controller = new AbortController();
    configRequest.current = controller;
    return api<{ settings: Settings; categories: Category[] }>("/config", {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setSettings(data.settings);
        setCategories(data.categories);
        setConfigError(null);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setConfigError(e);
      });
  }, []);
  useEffect(() => {
    void reloadConfig();
    return () => configRequest.current?.abort();
  }, [reloadConfig]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = locale;
    localStorage.setItem("zenith-theme", JSON.stringify(theme));
    localStorage.setItem("zenith-locale", JSON.stringify(locale));
    localStorage.setItem("zenith-currency", JSON.stringify(currency));
  }, [theme, locale, currency]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    let live = true;
    let generation = 0;
    async function synchronize(token: string | null) {
      const current = ++generation;
      setAccessToken(token);
      try {
        if (token) {
          const next = await api<Me>("/me");
          if (!live || current !== generation) return;
          await connectCart(next.actor.id, next.cart);
          if (live && current === generation) setMe(next);
        } else if (live) {
          setMe(null);
          await connectCart(null);
        }
      } catch (e) {
        if (live && current === generation) toast(errorMessage(e, locale));
      } finally {
        if (live && current === generation) setReady(true);
      }
    }
    if (isDemo) {
      void synchronize(sessionStorage.getItem("zenith-demo-token"));
      return () => {
        live = false;
      };
    }
    if (!supabase) return;
    void supabase.auth
      .getSession()
      .then(({ data }) => synchronize(data.session?.access_token ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        void synchronize(session?.access_token ?? null);
      }, 0);
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
    // Auth listeners deliberately remain stable; language is read only for initial failures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const value: ShopContext = {
    locale,
    setLocale,
    theme,
    toggleTheme: () => setTheme(theme === "light" ? "dark" : "light"),
    currency,
    setCurrency,
    t: (vi, en) => (locale === "vi" ? vi : en),
    money: (v) =>
      priceFormat.format(
        currency === "USD" ? v / (settings?.usdRate ?? 25000) : v,
      ),
    settings,
    categories,
    me,
    ready,
    refreshMe,
    loginDemo: async (role) => {
      sessionStorage.setItem("zenith-demo-token", role);
      setAccessToken(role);
      const next = await api<Me>("/me");
      await connectCart(next.actor.id, next.cart);
      setMe(next);
    },
    logout: async (all = false) => {
      if (supabase)
        await supabase.auth.signOut({ scope: all ? "global" : "local" });
      sessionStorage.removeItem("zenith-demo-token");
      setAccessToken(null);
      setMe(null);
      await connectCart(null);
    },
    cart: basket.cart,
    cartOpen,
    setCartOpen,
    addCart: (p, o) => {
      if (
        me?.entitlements.some((e) => e.line.rights.includes(ownershipKey(o)))
      ) {
        toast(
          locale === "vi"
            ? "Bạn đã sở hữu sản phẩm này."
            : "You already own this option.",
        );
        return;
      }
      if (
        basket.cart.length >= 30 &&
        !basket.cart.some((i) => i.offerId === o.id)
      ) {
        toast(
          locale === "vi"
            ? "Giỏ hàng tối đa 30 lựa chọn."
            : "Your cart can hold 30 options.",
        );
        return;
      }
      basket.add(cartItem(p, o));
      setCartOpen(true);
    },
    removeCart: basket.remove,
    consumeCart: basket.consumed,
    flushCart: basket.flush,
    retryCart: basket.refresh,
    cartSyncError: basket.syncError,
    toggleWishlist: async (id) => {
      if (!me) {
        toast(
          locale === "vi"
            ? "Đăng nhập để lưu sản phẩm yêu thích."
            : "Sign in to save your favorites.",
        );
        return;
      }
      const productIds = me.wishlist.includes(id)
        ? me.wishlist.filter((i) => i !== id)
        : [...me.wishlist, id];
      await put("/wishlist", { productIds });
      setMe({ ...me, wishlist: productIds });
    },
    toast,
    notice,
    catalogError: configError == null ? "" : errorMessage(configError, locale),
    reloadConfig,
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
