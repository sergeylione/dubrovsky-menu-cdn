/* ==========================================================================
   Dubrovsky QR-Menu — Modular Online Delivery & Cart Layer (delivery.js)
   Mounts cleanly onto #app rendered by menu.js without breaking dine-in mode.
   Exposes window.DUBROVSKY_DELIVERY_API (ready for Yandex Delivery & Yandex Pay).
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- One-time cleanup of old test orders in this browser (27.12.2026) ----------
     The server orders table was cleared; drop the copies kept in localStorage.
     Keeps Yandex ID sign-in (dub-guest-session), the guest profile and saved addresses. */
  (function resetTestOrdersOnce() {
    const FLAG = "dubrovsky_orders_reset_20261227";
    try {
      if (localStorage.getItem(FLAG) === "1") return;
      const orderKeys = [
        "dub-delivery-last-order",
        "dub-delivery-live-order",
        "dub-delivery-guest-orders",
        "dub-delivery-dismissed-order",
        "dub-guest-pending-dinein",
        "dub-guest-account",
        "dubrovsky_active_order",
        "dubrovsky_orders",
        "dlv_orders",
        "dubrovsky_dismissed_order",
      ];
      for (const k of orderKeys) localStorage.removeItem(k);
      // Any other leftover key that clearly stores orders (never the session, profile or addresses).
      const extra = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k === FLAG) continue;
        if (k.indexOf("dub-guest-user:") === 0 || k === "dub-guest-session") continue;
        if (/^(dub|dlv|dubrovsky)[-_][a-z0-9_-]*order/i.test(k)) extra.push(k);
      }
      extra.forEach((k) => localStorage.removeItem(k));
      // Per-account data: keep profile + addresses, drop orders / active order.
      const userKeys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf("dub-guest-user:") === 0) userKeys.push(k);
      }
      for (const k of userKeys) {
        try {
          const data = JSON.parse(localStorage.getItem(k) || "null");
          if (!data || typeof data !== "object") continue;
          data.orders = [];
          data.activeOrder = null;
          delete data.seenLastOrderId;
          localStorage.setItem(k, JSON.stringify(data));
        } catch (e) {}
      }
      localStorage.setItem(FLAG, "1");
    } catch (e) {}
  })();

  const STORAGE_MODE = "dub-delivery-mode";
  const STORAGE_CART = "dub-delivery-cart";
  const STORAGE_DRAFT = "dub-delivery-draft";
  const STORAGE_ORDER = "dub-delivery-last-order";

  const CART_ICON =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.2 11.5a2 2 0 0 0 2 1.5h8.6a2 2 0 0 0 2-1.6L21 7H6"/></svg>';

  const PIN_ICON =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 1 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>';

  /* Delivery ordering is paused until Yandex Delivery and Yandex Pay are connected. */
  /* Delivery ordering follows the live switch in the admin (/admin on dubrest.ru).
     Paused (safe default) until GET /api/public/delivery-status answers enabled: true. */
  // Not paused until the server explicitly says delivery is off (no "unavailable" flash while loading).
  let DELIVERY_ORDERING_PAUSED = false;
  // Same origin (https://dubrest.ru) first. If some DNS resolvers still send dubrest.ru to the old
  // Tilda IP, /api/... answers with Tilda's HTML 404 — then switch to https://www.dubrest.ru,
  // which always points to our VPS and allows CORS from dubrest.ru / www.dubrest.ru.
  const API_FALLBACK = "https://www.dubrest.ru";
  const apiRoute = (window.DUB_API_ROUTE = window.DUB_API_ROUTE || { base: "" });
  function apiLooksLikeHtml404(res) {
    if (res.status !== 404 && res.status !== 403 && res.status !== 502 && res.status !== 503 && res.status !== 504) return false;
    const ct = String(res.headers.get("content-type") || "").toLowerCase();
    return ct.indexOf("application/json") === -1;
  }
  async function apiFetch(path, opts) {
    const base = Object.assign({ cache: "no-store" }, opts || {});
    if (!apiRoute.base) {
      let res = null;
      try {
        res = await fetch(path, Object.assign({}, base, { credentials: "same-origin" }));
      } catch (e) {
        res = null; // network error on same origin
      }
      if (res && !apiLooksLikeHtml404(res)) return res;
      // Already on the fallback host: a second request to the same origin would only repeat the failure.
      if (location.origin === API_FALLBACK) {
        if (res) return res;
        throw new TypeError("Failed to fetch");
      }
      apiRoute.base = API_FALLBACK;
    }
    return await fetch(apiRoute.base + path, Object.assign({}, base, { credentials: "omit" }));
  }
  const LIVE_STATUS_POLL_MS = 5000;
  const DELIVERY_FLAG_POLL_MS = 30000;
  const STORAGE_LIVE_ORDER = "dub-delivery-live-order";
  const STORAGE_GUEST_ORDERS = "dub-delivery-guest-orders"; // orders placed on this device, bound to a Yandex ID
  const STORAGE_DISMISSED_ORDER = "dub-delivery-dismissed-order"; // final order whose floating card the guest closed with ×
  const SS_CHECKOUT_RETURN = "dub-yandex-return-checkout";

  const I18N = {
    ru: {
      serviceUnavailable: "Сервис временно недоступен",
      goToDelivery: "Перейти к доставке",
      guestNameLabel: "имя",
      guestNamePlaceholder: "Как к вам обращаться",
      guestPhoneLabel: "телефон",
      guestPhonePlaceholder: "+7 (___) ___-__-__",
      guestFieldsRequired: "Укажите имя и телефон",
      authRequiredTitle: "Для оформления заказа войдите через Яндекс ID",
      authRequiredText: "Имя и номер телефона подставятся из вашего профиля Яндекс ID.",
      authRequiredBtn: "Войти через Яндекс ID",
      authCheckoutBtn: "Войдите в аккаунт, чтобы оформить доставку",
      authFromYandex: "Данные из Яндекс ID",
      orderSendFailed: "Не удалось оформить заказ, попробуйте ещё раз",
      paymentLinkFailed: "Заказ создан, но страница оплаты не открылась",
      liveOrderTitle: "Ваш заказ",
      livePayment: "Оплата",
      liveTotal: "Сумма",
      liveDetails: "подробнее",
      liveCollapse: "свернуть",
      liveClose: "Скрыть",
      livePayPending: "Ожидает оплаты",
      livePayPaid: "Оплачен",
      dinein: "в зале",
      delivery: "доставка",
      cart: "корзина",
      checkoutCta: "оформить",
      noteTag: "доставка",
      noteText: "Доставка кухни и безалкогольных напитков · Алкоголь — только в рестобаре",
      noteAlcoholOnly: "Этот раздел доступен только в зале рестобара · Для доставки выберите кухню или безалкогольные напитки",
      addToCart: "+ в корзину",
      dineinOnly: "только в зале",
      drawerTitle: "Оформление заказа",
      drawerSub: "Доставка кухни и безалкогольных напитков",
      close: "закрыть",
      orderItems: "Состав заказа",
      dishesCount: (n) => {
        const mod10 = n % 10;
        const mod100 = n % 100;
        if (mod10 === 1 && mod100 !== 11) return n + " блюдо";
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return n + " блюда";
        return n + " блюд";
      },
      emptyCart: "Корзина доставки пока пуста. Добавьте блюда кухни или безалкогольные напитки.",
      goToMenu: "перейти к меню",
      extra: "Дополнительно",
      cutlery: "приборы",
      cutleryPrice: "приборы · 50 ₽ / компл.",
      cutleryLine: "приборы",
      commentLabel: "комментарий кухне",
      commentPlaceholder: "Без лука, соус отдельно",
      deliveryTitle: "Доставка",
      yandexCourier: "яндекс доставка",
      courierMuted: "курьер",
      pickup: "самовывоз",
      pickupAddrShort: "ул. Северная, 85",
      addressLabel: "адрес доставки · благовещенск",
      addressPlaceholder: "улица, дом, квартира",
      expressCourier: "Экспресс-курьер",
      pickupReady: "Рестобар «Дубровский», ул. Северная, 85 · ~25 мин",
      free: "0 ₽",
      feeHintPaid: "Доставка 500 ₽ · Бесплатно от 1 500 ₽",
      feeHintLeft: "Ещё {n} ₽ до бесплатной доставки",
      feeHintFree: "Доставка бесплатно",
      feeTerms: "Доставка: до 1 500 ₽ — 500 ₽ · от 1 500 ₽ — бесплатно · самовывоз — бесплатно",
      courierTariffPaid: "Курьер Яндекс Доставки",
      courierTariffFree: "Курьер Яндекс Доставки · бесплатно",
      paymentTitle: "Оплата",
      receipt54: "Электронный чек придёт на email/SMS по 54-ФЗ",
      payCard: "яндекс пэй",
      payCardSub: "быстрая оплата",
      paySbp: "картой или сбп",
      paySbpSub: "через яндекс",
      dishesLine: "блюда",
      deliveryLineCourier: "доставка · яндекс доставка",
      deliveryLinePickup: "самовывоз · ул. северная, 85",
      total: "Итого",
      payBtn: "оплатить",
      orderNumPrefix: "заказ № ",
      statusTitle: "Спасибо! Заказ оплачен",
      statusLeadCard: "Оплата через Яндекс Пэй прошла успешно. Электронный чек отправлен на email/SMS по 54-ФЗ.",
      statusLeadSbp: "Оплата картой или по СБП через Яндекс прошла успешно. Электронный чек отправлен на email/SMS по 54-ФЗ.",
      stepPaid: "оплачено",
      stepKitchen: "заказ передан на кухню",
      stepCooking: "готовится",
      stepNow: "сейчас",
      stepCourier: "курьер яндекс доставки в пути",
      stepPickupReady: "готов к выдаче на ул. Северная, 85",
      stepWaiting: "ожидается",
      etaLabel: "примерное время прибытия",
      etaPickupLabel: "время готовности",
      courierLabel: "курьер",
      trackMapBtn: "отследить курьера на карте",
      hideMapBtn: "скрыть карту курьера",
      openCourierMap: "Открыть карту курьера",
      etaPending: "Уточняется после назначения курьера",
      dishesQtySuffix: " шт.",
      dishesLineStatus: "Блюда",
      mapTitle: "маршрут яндекс доставки",
      mapLive: "курьер назначен · обновляется",
      mapFrom: "Дубровский · Северная, 85",
      yourOrder: "Ваш заказ",
      paidLabel: "Оплачено",
      deliveryAddrLabel: "адрес доставки",
      pickupPointLabel: "пункт самовывоза",
      fromLabel: "откуда",
      fromVal: "рестобар «дубровский», ул. северная, 85",
      backToMenu: "вернуться в меню",
      minShort: "мин",
      cityPrefix: "благовещенск, ",
      addedToDelivery: (n) => "Добавлено в корзину доставки · " + n + " шт.",
      alcoholDineinOnly: "Алкоголь доступен только в зале рестобара",
    },
    en: {
      serviceUnavailable: "Service is temporarily unavailable",
      goToDelivery: "Go to delivery",
      guestNameLabel: "name",
      guestNamePlaceholder: "Your name",
      guestPhoneLabel: "phone",
      guestPhonePlaceholder: "+7 (___) ___-__-__",
      guestFieldsRequired: "Please enter your name and phone",
      authRequiredTitle: "Sign in with Yandex ID to place your order",
      authRequiredText: "Your name and phone number will be filled in from your Yandex ID profile.",
      authRequiredBtn: "Sign in with Yandex ID",
      authCheckoutBtn: "Sign in to place a delivery order",
      authFromYandex: "Details from Yandex ID",
      orderSendFailed: "Could not place the order, please try again",
      paymentLinkFailed: "Order created, but the payment page did not open",
      liveOrderTitle: "Your order",
      livePayment: "Payment",
      liveTotal: "Total",
      liveDetails: "details",
      liveCollapse: "collapse",
      liveClose: "Hide",
      livePayPending: "Awaiting payment",
      livePayPaid: "Paid",
      dinein: "dine-in",
      delivery: "delivery",
      cart: "cart",
      checkoutCta: "checkout",
      noteTag: "delivery",
      noteText: "Kitchen & non-alcoholic drinks delivery · Alcohol is dine-in only",
      noteAlcoholOnly: "This section is available for dine-in only · Choose kitchen or non-alcoholic drinks for delivery",
      addToCart: "+ add",
      dineinOnly: "dine-in only",
      drawerTitle: "Checkout",
      drawerSub: "Kitchen & non-alcoholic drinks delivery",
      close: "close",
      orderItems: "Your order",
      dishesCount: (n) => (n === 1 ? "1 item" : n + " items"),
      emptyCart: "Your delivery cart is empty. Add kitchen dishes or non-alcoholic drinks.",
      goToMenu: "browse menu",
      extra: "Extras",
      cutlery: "cutlery",
      cutleryPrice: "cutlery · 50 ₽ / set",
      cutleryLine: "cutlery",
      commentLabel: "kitchen note",
      commentPlaceholder: "No onions, sauce on the side",
      deliveryTitle: "Delivery",
      yandexCourier: "yandex delivery",
      courierMuted: "courier",
      pickup: "pickup",
      pickupAddrShort: "Severnaya St, 85",
      addressLabel: "delivery address · blagoveshchensk",
      addressPlaceholder: "street, building, apartment",
      expressCourier: "Express courier",
      pickupReady: "Restobar Dubrovsky, Severnaya St, 85 · ~25 min",
      free: "0 ₽",
      feeHintPaid: "Delivery 500 ₽ · Free from 1 500 ₽",
      feeHintLeft: "{n} ₽ more for free delivery",
      feeHintFree: "Free delivery",
      feeTerms: "Delivery: under 1 500 ₽ — 500 ₽ · from 1 500 ₽ — free · pickup — free",
      courierTariffPaid: "Yandex Delivery courier",
      courierTariffFree: "Yandex Delivery courier · free",
      paymentTitle: "Payment",
      receipt54: "Electronic 54-FZ receipt via email/SMS",
      payCard: "yandex pay",
      payCardSub: "fast checkout",
      paySbp: "card or sbp",
      paySbpSub: "via yandex",
      dishesLine: "items",
      deliveryLineCourier: "delivery · yandex delivery",
      deliveryLinePickup: "pickup · severnaya st, 85",
      total: "Total",
      payBtn: "pay",
      orderNumPrefix: "order #",
      statusTitle: "Thank you! Order paid",
      statusLeadCard: "Yandex Pay payment succeeded. Electronic 54-FZ receipt has been sent via email/SMS.",
      statusLeadSbp: "Card/SBP payment via Yandex succeeded. Electronic 54-FZ receipt has been sent via email/SMS.",
      stepPaid: "paid",
      stepKitchen: "sent to kitchen",
      stepCooking: "preparing",
      stepNow: "now",
      stepCourier: "yandex delivery courier on the way",
      stepPickupReady: "ready for pickup at Severnaya St, 85",
      stepWaiting: "pending",
      etaLabel: "estimated arrival",
      etaPickupLabel: "ready by",
      courierLabel: "courier",
      trackMapBtn: "track courier on map",
      hideMapBtn: "hide courier map",
      openCourierMap: "Open courier map",
      etaPending: "Confirmed after a courier is assigned",
      dishesQtySuffix: "",
      dishesLineStatus: "Dishes",
      mapTitle: "yandex delivery route",
      mapLive: "courier assigned · live",
      mapFrom: "Dubrovsky · Severnaya St, 85",
      yourOrder: "Your order",
      paidLabel: "Paid",
      deliveryAddrLabel: "delivery address",
      pickupPointLabel: "pickup point",
      fromLabel: "from",
      fromVal: "restobar Dubrovsky, severnaya st, 85",
      backToMenu: "back to menu",
      minShort: "min",
      cityPrefix: "blagoveshchensk, ",
      addedToDelivery: (n) => "Added to delivery cart · " + n,
      alcoholDineinOnly: "Alcohol is available for dine-in only",
    },
    ch: {
      serviceUnavailable: "服务暂时不可用",
      goToDelivery: "前往外送",
      guestNameLabel: "姓名",
      guestNamePlaceholder: "您的称呼",
      guestPhoneLabel: "电话",
      guestPhonePlaceholder: "+7 (___) ___-__-__",
      guestFieldsRequired: "请填写姓名和电话",
      authRequiredTitle: "请先通过 Yandex ID 登录后再下单",
      authRequiredText: "您的姓名和电话号码将从 Yandex ID 个人资料中自动填写。",
      authRequiredBtn: "使用 Yandex ID 登录",
      authCheckoutBtn: "请登录账户以提交外送订单",
      authFromYandex: "来自 Yandex ID 的信息",
      orderSendFailed: "下单失败，请重试",
      paymentLinkFailed: "订单已创建，但支付页面未能打开",
      liveOrderTitle: "您的订单",
      livePayment: "支付",
      liveTotal: "金额",
      liveDetails: "详情",
      liveCollapse: "收起",
      liveClose: "隐藏",
      livePayPending: "等待支付",
      livePayPaid: "已支付",
      dinein: "堂食",
      delivery: "外卖配送",
      cart: "购物车",
      checkoutCta: "去结算",
      noteTag: "配送",
      noteText: "提供菜品与无酒精饮品配送 · 酒水仅限堂食",
      noteAlcoholOnly: "本分类仅限堂食 · 外卖请选择菜品或无酒精饮品",
      addToCart: "+ 加入购物车",
      dineinOnly: "仅限堂食",
      drawerTitle: "订单结算",
      drawerSub: "Dubrovsky 菜品与无酒精饮品配送",
      close: "关闭",
      orderItems: "订单明细",
      dishesCount: (n) => n + " 份",
      emptyCart: "购物车为空，请添加菜品或无酒精饮品。",
      goToMenu: "返回菜单",
      extra: "附加选项",
      cutlery: "餐具",
      cutleryPrice: "餐具 · 50 ₽ / 套",
      cutleryLine: "餐具",
      commentLabel: "厨房备注",
      commentPlaceholder: "不要洋葱，酱汁分装",
      deliveryTitle: "配送方式",
      yandexCourier: "yandex 配送",
      courierMuted: "骑手",
      pickup: "到店自取",
      pickupAddrShort: "Severnaya 85",
      addressLabel: "配送地址 · 布拉戈维申斯克",
      addressPlaceholder: "街道、门牌号、公寓",
      expressCourier: "极速骑手",
      pickupReady: "Dubrovsky 餐吧, Severnaya St, 85 · 约 25 分钟",
      free: "0 ₽",
      feeHintPaid: "配送 500 ₽ · 满 1 500 ₽ 免费",
      feeHintLeft: "还差 {n} ₽ 即可免费配送",
      feeHintFree: "免费配送",
      feeTerms: "外送：1 500 ₽ 以下 — 500 ₽ · 满 1 500 ₽ 免运费 · 自取免费",
      courierTariffPaid: "Yandex 配送快递员",
      courierTariffFree: "Yandex 配送快递员 · 免费",
      paymentTitle: "支付方式",
      receipt54: "电子发票将按 54-FZ 发送至邮箱/短信",
      payCard: "yandex pay",
      payCardSub: "快捷支付",
      paySbp: "银行卡或 sbp",
      paySbpSub: "通过 yandex",
      dishesLine: "菜品",
      deliveryLineCourier: "配送 · yandex 配送",
      deliveryLinePickup: "自取 · severnaya 85",
      total: "合计",
      payBtn: "立即支付",
      orderNumPrefix: "订单号 ",
      statusTitle: "感谢下单！已支付",
      statusLeadCard: "Yandex Pay 支付成功，54-FZ 电子收据已发送至邮箱/短信。",
      statusLeadSbp: "通过 Yandex 银行卡/SBP 支付成功，54-FZ 电子收据已发送至邮箱/短信。",
      stepPaid: "已支付",
      stepKitchen: "已传至后厨",
      stepCooking: "制作中",
      stepNow: "当前",
      stepCourier: "yandex 骑手配送中",
      stepPickupReady: "可在 Severnaya 85 自取",
      stepWaiting: "等待中",
      etaLabel: "预计送达",
      etaPickupLabel: "预计备好",
      courierLabel: "骑手",
      trackMapBtn: "在地图上追踪骑手",
      hideMapBtn: "隐藏骑手地图",
      openCourierMap: "打开骑手地图",
      etaPending: "分配骑手后确认",
      dishesQtySuffix: "",
      dishesLineStatus: "菜品",
      mapTitle: "yandex 配送路线",
      mapLive: "已分配骑手 · 实时更新",
      mapFrom: "Dubrovsky · Severnaya 85",
      yourOrder: "您的订单",
      paidLabel: "已支付",
      deliveryAddrLabel: "配送地址",
      pickupPointLabel: "自取地址",
      fromLabel: "出发地",
      fromVal: "Dubrovsky 餐吧, severnaya st, 85",
      backToMenu: "返回菜单",
      minShort: "分钟",
      cityPrefix: "布拉戈维申斯克, ",
      addedToDelivery: (n) => "已加入外卖购物车 · " + n,
      alcoholDineinOnly: "酒水仅限堂食",
    },
  };

  /* ---------- Clean API Adapter (Yandex Delivery + Yandex Pay API) ---------- */
  const defaultConfig = Object.assign(
    {
      mode: "demo", // "demo" | "live"
      yandexDeliveryEndpoint: "/api/delivery/yandex",
      yandexPay: {
        endpoint: "/api/payment/yandex-pay",
        merchantId: "",
        apiKey: "",
        env: "sandbox", // "sandbox" | "production"
      },
      restaurantAddress: "г. Благовещенск, ул. Северная, 85",
      restaurantCoords: [50.2796, 127.5405],
      currency: "RUB",
    },
    window.DUBROVSKY_DELIVERY_CONFIG || {}
  );

  const apiAdapter = {
    config: defaultConfig,

    async estimateDelivery({ address, items, subtotal }) {
      if (this.config.mode === "live" && this.config.yandexDeliveryEndpoint) {
        const res = await fetch(this.config.yandexDeliveryEndpoint + "/check-price", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: this.config.restaurantAddress,
            destination: address,
            itemsCount: items.reduce((s, x) => s + x.qty, 0),
            subtotal,
          }),
        });
        if (!res.ok) throw new Error("Yandex Delivery estimate failed: " + res.status);
        return await res.json();
      }
      // Demo estimator for Blagoveshchensk (ready to swap to live Yandex Delivery API)
      const clean = String(address || "").trim();
      const baseFee = 500;
      const etaMin = clean.toLowerCase().includes("микрорайон") ? 45 : 35;
      const etaMax = etaMin + 10;
      return {
        provider: "yandex_delivery",
        tariff: "express",
        fee: baseFee,
        etaMin,
        etaMax,
        available: clean.length >= 4,
      };
    },

    async createOrder(payload) {
      if (this.config.mode === "live" && this.config.yandexDeliveryEndpoint) {
        const res = await fetch(this.config.yandexDeliveryEndpoint + "/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Order creation failed: " + res.status);
        return await res.json();
      }
      const now = new Date();
      const orderNum = "Д-" + (1040 + (Math.floor(now.getTime() / 1000) % 850));
      return {
        orderId: orderNum,
        createdAt: now.toISOString(),
        status: "cooking",
        yandexClaimId: payload.deliveryType === "courier" ? "ya-claim-demo-" + orderNum : null,
        trackingUrl: null,
        etaMin: payload.deliveryType === "courier" ? 35 : 25,
        etaMax: payload.deliveryType === "courier" ? 45 : 30,
      };
    },

    yandexPay: {
      async createOrder({ orderId, amount, items, method }) {
        const yp = apiAdapter.config.yandexPay || {};
        if (apiAdapter.config.mode === "live" && yp.endpoint) {
          const headers = { "Content-Type": "application/json" };
          if (yp.apiKey) headers["Authorization"] = "Api-Key " + yp.apiKey;
          const res = await fetch(yp.endpoint + "/orders", {
            method: "POST",
            headers,
            body: JSON.stringify({
              merchantId: yp.merchantId,
              orderId,
              currencyCode: apiAdapter.config.currency || "RUB",
              availablePaymentMethods: method === "yandex_pay" ? ["SPLIT", "CARD"] : ["CARD", "SBP"],
              cart: {
                items: (items || []).map((it) => ({
                  productId: it.id,
                  title: it.name,
                  quantity: { count: String(it.qty) },
                  total: String(it.lineTotal),
                })),
                total: { amount: String(amount) },
              },
            }),
          });
          if (!res.ok) throw new Error("Yandex Pay createOrder failed: " + res.status);
          return await res.json();
        }
        return {
          paid: true,
          orderId,
          yandexPayOrderId: "yp-demo-" + orderId,
          merchantId: yp.merchantId || "demo-merchant",
          method,
          receipt54fz: true,
          paymentUrl: null,
        };
      },
    },

    async initiatePayment({ orderId, amount, items, method }) {
      return await this.yandexPay.createOrder({ orderId, amount, items, method });
    },

    async getOrderStatus(orderId) {
      if (this.config.mode === "live" && this.config.yandexDeliveryEndpoint) {
        const res = await fetch(
          this.config.yandexDeliveryEndpoint + "/orders/" + encodeURIComponent(orderId)
        );
        if (res.ok) return await res.json();
      }
      return {
        orderId,
        step: "cooking",
        courier: {
          provider: "yandex_delivery",
          tariff: "express",
          progress: 0.38,
        },
      };
    },
  };

  window.DUBROVSKY_DELIVERY_API = apiAdapter;

  /* ---------- Internal State ---------- */
  const dlv = {
    mode: loadMode(),
    cart: loadCart(),
    draft: loadDraft(),
    dishesById: new Map(),
    i18n: null,
    dataLoaded: false,
    drawerOpen: false,
    statusOpen: false,
    mapOpen: false,
    estimate: { fee: 500, etaMin: 35, etaMax: 45, available: true },
    lastOrder: loadLastOrder(),
    syncScheduled: false,
  };

  function loadMode() {
    try {
      const qs = new URLSearchParams(location.search);
      const qm = qs.get("mode");
      if (qm === "delivery" || qm === "dinein") {
        sessionStorage.setItem(STORAGE_MODE, qm);
        return qm;
      }
      const saved = sessionStorage.getItem(STORAGE_MODE);
      return saved === "delivery" ? "delivery" : "dinein";
    } catch {
      return "dinein";
    }
  }

  function saveMode() {
    try {
      sessionStorage.setItem(STORAGE_MODE, dlv.mode);
    } catch {}
  }

  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_CART) || "{}");
      if (raw && typeof raw === "object") {
        const clean = {};
        for (const [k, v] of Object.entries(raw)) {
          const n = Math.floor(Number(v) || 0);
          if (n > 0) clean[k] = n;
        }
        return clean;
      }
    } catch {}
    return {};
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_CART, JSON.stringify(dlv.cart));
    } catch {}
  }

  /* Демо-адрес, который раньше подставлялся по умолчанию, — никогда не считаем его адресом гостя. */
  function isDemoAddress(addr) {
    const a = String(addr || "").toLowerCase().replace(/ё/g, "е");
    return /(ленина|lenina)\s*,?\s*(st\.?)?\s*,?\s*139/.test(a) || /列宁[^0-9]{0,6}139/.test(a);
  }

  /* Одноразово (27.12.2026): убрать демо-адрес из черновика и платные приборы начинать с 0. */
  function cleanStoredDraftOnce() {
    try {
      if (localStorage.getItem("dubrovsky_draft_clean_20261227") === "1") return;
      const raw = JSON.parse(localStorage.getItem(STORAGE_DRAFT) || "null");
      if (raw && typeof raw === "object") {
        if (isDemoAddress(raw.address)) raw.address = "";
        raw.cutlery = 0;
        localStorage.setItem(STORAGE_DRAFT, JSON.stringify(raw));
      }
      localStorage.setItem("dubrovsky_draft_clean_20261227", "1");
    } catch (e) {}
  }

  function loadDraft() {
    cleanStoredDraftOnce();
    const def = {
      cutlery: 0, // по умолчанию 0 комплектов — гость сам выбирает количество (50 ₽ / комплект)
      comment: "",
      deliveryType: "courier", // "courier" | "pickup"
      address: "",
      paymentMethod: "yandex_pay", // "yandex_pay" | "yandex_card_sbp"
    };
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_DRAFT) || "null");
      if (raw && typeof raw === "object") {
        const d = Object.assign(def, raw, { phone: raw.phone || "+7 " });
        if (isDemoAddress(d.address)) d.address = "";
        d.cutlery = Math.max(0, Math.min(30, Math.floor(Number(d.cutlery) || 0)));
        return d;
      }
    } catch {}
    def.phone = "+7 ";
    return def;
  }

  function saveDraft() {
    try {
      localStorage.setItem(STORAGE_DRAFT, JSON.stringify(dlv.draft));
    } catch {}
  }

  function loadLastOrder() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_ORDER) || "null");
    } catch {
      return null;
    }
  }

  function saveLastOrder() {
    try {
      if (dlv.lastOrder) localStorage.setItem(STORAGE_ORDER, JSON.stringify(dlv.lastOrder));
    } catch {}
  }

  /* ---------- Helpers ---------- */
  function currentLang() {
    try {
      const activeBtn = document.querySelector(".sidebar__link-language.active, .dub-lang__btn.is--active");
      if (activeBtn && activeBtn.dataset.lang) {
        const l = activeBtn.dataset.lang;
        if (l === "en" || l === "ch" || l === "ru") return l;
      }
      const s = localStorage.getItem("dubrovsky-lang") || localStorage.getItem("dub-menu-lang") || "ru";
      return s === "en" || s === "ch" ? s : "ru";
    } catch {
      return "ru";
    }
  }

  function t(key) {
    const l = currentLang();
    return (I18N[l] && I18N[l][key] !== undefined) ? I18N[l][key] : I18N.ru[key];
  }

  function formatRub(n) {
    const num = Math.round(Number(n) || 0);
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function resolveAsset(path) {
    if (!path) return "";
    if (/^(https?:|data:|\/)/.test(path)) return path;
    const map = window.DUB_TILDA_FILES || {};
    if (map[path]) return map[path];
    const base = String(window.DUB_MENU_BASE || "").replace(/\/$/, "");
    return (base ? base + "/" : "") + path;
  }

  function isAlcoholicDish(dish) {
    if (!dish) return false;
    if (dish.section === "wine") return true;
    if (dish.section === "kitchen") {
      return dish.id === "царский-борщ-с-водкой";
    }
    const cat = String(dish.category || "").toUpperCase();
    const grp = String(dish.group || "").toUpperCase();
    if (dish.section === "bar") {
      if (grp === "БЕЗАЛКОГОЛЬНЫЕ НАПИТКИ" || grp === "ГОРЯЧИЕ НАПИТКИ") return false;
      if (cat.includes("БЕЗАЛКОГОЛЬН")) return false;
      return true;
    }
    return false;
  }

  function localizedDishName(dish) {
    const l = currentLang();
    if (l !== "ru" && dlv.i18n?.dishes?.[dish.id]?.[l]?.name) {
      return dlv.i18n.dishes[dish.id][l].name;
    }
    return dish.name;
  }

  function dishWeight(dish) {
    const raw = String(dish.weight || dish.volume || "").trim();
    if (!raw) return "";
    if (/^\d+(\.\d+)?$/.test(raw)) {
      const l = currentLang();
      return raw + (l === "en" ? " g" : l === "ch" ? " 克" : " г");
    }
    return raw;
  }

  function cartEntries() {
    const list = [];
    for (const [id, qty] of Object.entries(dlv.cart)) {
      const dish = dlv.dishesById.get(id);
      if (!dish || isAlcoholicDish(dish) || qty <= 0) continue;
      list.push({
        id,
        dish,
        qty,
        price: Number(dish.price) || 0,
        lineTotal: (Number(dish.price) || 0) * qty,
      });
    }
    return list;
  }


  const FREE_DELIVERY_FROM = 1500;
  const COURIER_FEE = 500;

  function deliveryFeeFor(subtotal, deliveryType, count) {
    if (deliveryType !== "courier" || !(count > 0)) return 0;
    return Number(subtotal) >= FREE_DELIVERY_FROM ? 0 : COURIER_FEE;
  }

  function courierTariffText(stats) {
    if (stats && Number(stats.subtotal) >= FREE_DELIVERY_FROM && stats.count > 0) return t("courierTariffFree");
    return t("courierTariffPaid");
  }

  function deliveryFeeHint(stats, isCourier) {
    if (!isCourier || !stats || !(stats.count > 0)) return "";
    if (Number(stats.subtotal) >= FREE_DELIVERY_FROM) return t("feeHintFree");
    const left = Math.max(0, FREE_DELIVERY_FROM - Math.round(Number(stats.subtotal) || 0));
    return t("feeHintPaid") + " · " + t("feeHintLeft").replace("{n}", String(left));
  }

  const CUTLERY_PRICE = 50; // 1 комплект приборов = 50 ₽
  const CUTLERY_MAX = 30;

  function cutleryCount() {
    return Math.max(0, Math.min(CUTLERY_MAX, Math.floor(Number(dlv.draft && dlv.draft.cutlery) || 0)));
  }

  function cartStats() {
    const items = cartEntries();
    let count = 0;
    let subtotal = 0;
    for (const it of items) {
      count += it.qty;
      subtotal += it.lineTotal;
    }
    // Порог бесплатной доставки 1 500 ₽ — только по сумме блюд.
    const fee = deliveryFeeFor(subtotal, dlv.draft.deliveryType, count);
    const cutlery = cutleryCount();
    const cutleryFee = cutlery * CUTLERY_PRICE;
    return { items, count, subtotal, fee, cutlery, cutleryFee, total: subtotal + cutleryFee + fee };
  }

  /* ---------- Data Loader ---------- */
  function dataUrl(rel) {
    const map = window.DUB_TILDA_FILES || {};
    if (map[rel]) return map[rel];
    const base = String(window.DUB_MENU_BASE || "").replace(/\/$/, "");
    return (base ? base + "/" : "") + rel;
  }

  async function loadMenuData() {
    try {
      const [dataRes, i18nRes] = await Promise.all([
        fetch(dataUrl("data/menu-data.json")).then((r) => r.json()),
        fetch(dataUrl("data/menu-i18n.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      dlv.i18n = i18nRes;
      dlv.dishesById.clear();
      for (const sec of dataRes.sections || []) {
        for (const d of sec.dishes || []) {
          dlv.dishesById.set(d.id, d);
        }
      }
      // Clean any alcoholic or stale IDs from delivery cart
      let dirty = false;
      for (const id of Object.keys(dlv.cart)) {
        const d = dlv.dishesById.get(id);
        if (!d || isAlcoholicDish(d)) {
          delete dlv.cart[id];
          dirty = true;
        }
      }
      if (dirty) saveCart();
      dlv.dataLoaded = true;
      await refreshEstimate();
      scheduleSync();
    } catch (err) {
      console.error("[dubrovsky-delivery] Failed to load menu data:", err);
    }
  }

  async function refreshEstimate() {
    try {
      const stats = cartStats();
      const est = await apiAdapter.estimateDelivery({
        address: dlv.draft.address,
        items: stats.items.map((x) => ({ id: x.id, qty: x.qty, price: x.price })),
        subtotal: stats.subtotal,
      });
      if (est && typeof est.fee === "number") {
        const statsNow = cartStats();
        est.fee = deliveryFeeFor(statsNow.subtotal, dlv.draft.deliveryType, statsNow.count);
        dlv.estimate = est;
      }
    } catch (e) {
      console.warn("[dubrovsky-delivery] estimate error:", e);
    }
  }

  /* ---------- DOM Rendering & Mounting ---------- */
  function modeSwitchMarkup() {
    const isDel = dlv.mode === "delivery";
    return (
      '<div class="dlv-mode" role="group" aria-label="Mode">' +
      '<button type="button" class="dlv-mode__btn' + (!isDel ? " is--active" : "") + '" data-dlv-mode="dinein" aria-pressed="' + (!isDel) + '">' + esc(t("dinein")) + "</button>" +
      '<button type="button" class="dlv-mode__btn' + (isDel ? " is--active" : "") + '" data-dlv-mode="delivery" aria-pressed="' + isDel + '">' + esc(t("delivery")) + "</button>" +
      "</div>"
    );
  }

  function accountBtnMarkup() {
    // Guest personal account entry point (rendered by js/account.js)
    return typeof window.DUBROVSKY_ACCOUNT_BUTTON === "function" ? window.DUBROVSKY_ACCOUNT_BUTTON() : "";
  }

  function dineInQty() {
    try {
      const raw = JSON.parse(localStorage.getItem("dub-menu-cart") || "{}");
      if (!raw || typeof raw !== "object") return 0;
      return Object.values(raw).reduce((sum, qty) => sum + (Number(qty) || 0), 0);
    } catch (e) {
      return 0;
    }
  }

  function cartBtnMarkup() {
    // Shown in both modes, between the mode switch and the account icon.
    if (dlv.mode !== "delivery") {
      return (
        '<button type="button" class="dlv-cart dlv-cart--dinein" data-dub-open-order="1" aria-label="' + esc(t("cart")) + '">' +
        CART_ICON +
        "<span>" + esc(t("cart")) + "</span>" +
        '<span class="dlv-cart__dot">·</span>' +
        '<span class="dlv-cart__count cart__item-num">' + dineInQty() + "</span>" +
        "</button>"
      );
    }
    const stats = cartStats();
    const sumPart = stats.count > 0
      ? '<span class="dlv-cart__dot">·</span><span class="dlv-cart__sum">' + esc(formatRub(stats.subtotal)) + "</span>"
      : "";
    return (
      '<button type="button" class="dlv-cart" data-dlv-open-checkout>' +
      CART_ICON +
      '<span>' + esc(t("cart")) + "</span>" +
      '<span class="dlv-cart__dot">·</span>' +
      '<span class="dlv-cart__count">' + stats.count + "</span>" +
      sumPart +
      "</button>"
    );
  }

  function ensureOverlays() {
    if (!document.getElementById("dlv-checkout-overlay")) {
      const ov = document.createElement("div");
      ov.id = "dlv-checkout-overlay";
      ov.className = "dlv-overlay";
      ov.hidden = true;
      document.body.appendChild(ov);
    }
    if (!document.getElementById("dlv-status-overlay")) {
      const ov = document.createElement("div");
      ov.id = "dlv-status-overlay";
      ov.className = "dlv-overlay";
      ov.hidden = true;
      document.body.appendChild(ov);
    }
    if (!document.getElementById("dlv-mob-cartbar")) {
      const bar = document.createElement("div");
      bar.id = "dlv-mob-cartbar";
      bar.className = "dlv-mob-cartbar";
      bar.hidden = true;
      bar.setAttribute("role", "button");
      bar.setAttribute("tabindex", "0");
      bar.setAttribute("data-dlv-open-checkout", "1");
      document.body.appendChild(bar);
    }
  }

  function mountHeaders() {
    const stats = cartStats();
    const isDel = dlv.mode === "delivery";
    document.body.classList.toggle("is--dlv-delivery", isDel);
    document.body.classList.toggle("has--dlv-items", isDel && stats.count > 0);

    // 1. Desktop & Tablet navbar injection
    const navbar = document.querySelector(".navbar.kitchen-navbar");
    let existingFloat = document.getElementById("dlv-head-floating");
    if (navbar) {
      if (existingFloat) existingFloat.remove();
      let head = navbar.querySelector(".dlv-head");
      if (!head) {
        head = document.createElement("div");
        head.className = "dlv-head";
        const layoutBtns = navbar.querySelector(".navbar__layout-btns");
        if (layoutBtns) navbar.insertBefore(head, layoutBtns);
        else navbar.appendChild(head);
      }
      head.innerHTML = modeSwitchMarkup() + cartBtnMarkup() + accountBtnMarkup();
    } else if (document.querySelector(".main .main__hero, .main .sections-container, .dub-phone-home")) {
      // Start screen (5 columns): no delivery / cart / account panel
      if (existingFloat) existingFloat.remove();
    } else if (document.querySelector("#app > *")) {
      // Dish detail page on desktop/tablet: floating pill bar
      if (!existingFloat) {
        existingFloat = document.createElement("div");
        existingFloat.id = "dlv-head-floating";
        existingFloat.className = "dlv-head dlv-head--floating";
        document.body.appendChild(existingFloat);
      }
      existingFloat.innerHTML = modeSwitchMarkup() + cartBtnMarkup() + accountBtnMarkup();
    }

    // 2. Mobile mode bar (below .dub-section-bar or .dub-mobile-brand)
    const mobAnchor = document.querySelector(".dub-section-bar") || document.querySelector(".dub-mobile-brand");
    if (mobAnchor && mobAnchor.parentNode) {
      let mobBar = mobAnchor.parentNode.querySelector(".dlv-mobile-bar");
      if (!mobBar) {
        mobBar = document.createElement("div");
        mobBar.className = "dlv-mobile-bar";
        mobAnchor.parentNode.insertBefore(mobBar, mobAnchor.nextSibling);
      }
      mobBar.innerHTML = modeSwitchMarkup() + cartBtnMarkup() + accountBtnMarkup();
    }

    // 2b. Dish card on phones: gradient of the mode bar takes the real background colour of this dish page.
    const dishBar = document.querySelector(".body--is-kitchen-page > .dlv-mobile-bar, .body--is-bar-page > .dlv-mobile-bar, .body--is-wine-page > .dlv-mobile-bar");
    if (dishBar) {
      const page = dishBar.parentNode;
      let bg = "";
      for (const el of [page, document.body, document.documentElement]) {
        if (!el) continue;
        const c = getComputedStyle(el).backgroundColor;
        if (c && c !== "transparent" && !/^rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/.test(c)) { bg = c; break; }
      }
      if (bg) {
        dishBar.style.setProperty("--dub-dish-bg", bg);
        if (page && page.style) page.style.setProperty("--dub-dish-bg", bg);
      }
    }

    // 3. Mobile floating bottom cart bar
    const mobCartBar = document.getElementById("dlv-mob-cartbar");
    if (mobCartBar) {
      if (isDel && stats.count > 0 && !dlv.drawerOpen && !dlv.statusOpen) {
        mobCartBar.hidden = false;
        mobCartBar.innerHTML =
          '<div class="dlv-mob-cartbar__info">' +
          CART_ICON +
          '<span>' + esc(t("cart")) + ' · ' + stats.count + '</span>' +
          '<span class="dlv-mob-cartbar__sum">' + esc(formatRub(stats.subtotal)) + '</span>' +
          '</div>' +
          '<span class="dlv-mob-cartbar__cta">' + esc(t("checkoutCta")) + '</span>';
      } else {
        mobCartBar.hidden = true;
      }
    }

    // 4. Keep sidebar & mobile section-bar order counter synced in delivery mode
    if (isDel) {
      document.querySelectorAll(".cart__item-num").forEach((el) => {
        el.textContent = String(stats.count);
      });
    }
  }

  function unavailableHtml(extraClass, action) {
    if (!DELIVERY_ORDERING_PAUSED) return "";
    // action: "link" (default, yellow "go to delivery"), "none" (checkout drawer only)
    let actionHtml = '<a class="dlv-unavailable__link" href="https://dubrest.ru/#delivery">' + esc(t("goToDelivery")) + "</a>";
    if (action === "none") actionHtml = "";
    return '<div class="dlv-unavailable-row' + (extraClass ? " " + extraClass : "") + '">' +
      '<div class="dlv-unavailable" role="status">' +
      '<span class="dlv-unavailable__dot" aria-hidden="true"></span>' +
      "<span>" + esc(t("serviceUnavailable")) + "</span></div>" +
      actionHtml +
      "</div>";
  }

  function mountUnavailableBanner() {
    // CA-31: one large centred plaque "service unavailable" (no "go to delivery" button)
    // on catalog, search and dish cards in delivery mode; nothing in the page flow above the cards.
    document.querySelectorAll(".dlv-unavailable-row.dlv-unavailable--page").forEach((el) => el.remove());
    if (!DELIVERY_ORDERING_PAUSED || dlv.mode !== "delivery") return;
    const onMenuPage = document.querySelector(
      ".body--is-categories, .body--is-kitchen-page, .body--is-bar-page, .body--is-wine-page"
    );
    if (!onMenuPage) return;
    const html = unavailableHtml("dlv-unavailable--page", "none");
    if (!html) return;
    const d = document.createElement("div");
    d.innerHTML = html;
    const b = d.firstElementChild;
    b.classList.add("dlv-unavailable--floating");
    document.body.appendChild(b);
  }

  function mountDeliveryNote() {
    const infoContainer = document.querySelector(".list__info-container");
    if (!infoContainer) return;
    // CA-33: the note lives directly under the current category title (left column),
    // inside the title container whose bottom border is the full-width divider.
    const titleBox = infoContainer.querySelector(".list__section-title-container") || infoContainer;
    let note = infoContainer.querySelector(".dlv-note");
    if (dlv.mode !== "delivery") {
      if (note) note.remove();
      infoContainer.classList.remove("has--dlv-note");
      return;
    }
    infoContainer.classList.add("has--dlv-note");
    // Check if all visible cards in current category are alcoholic
    const cardBtns = [...document.querySelectorAll(".category__item--new [data-add]")];
    const uniqueIds = new Set(cardBtns.map((b) => b.dataset.add));
    let allAlcohol = uniqueIds.size > 0;
    for (const id of uniqueIds) {
      const d = dlv.dishesById.get(id);
      if (d && !isAlcoholicDish(d)) {
        allAlcohol = false;
        break;
      }
    }
    if (!note) {
      note = document.createElement("div");
      note.className = "dlv-note";
    }
    if (note.parentElement !== titleBox) titleBox.appendChild(note);
    note.innerHTML =
      '<span class="dlv-note__tag">' + esc(t("noteTag")) + "</span>" +
      '<span>' + esc(allAlcohol ? t("noteAlcoholOnly") : t("noteText")) + "</span>";
  }

  function dineInCartQty(dishId) {
    const m = window.DUBROVSKY_MENU;
    if (m && typeof m.getDineInCart === "function") {
      try { return Number(m.getDineInCart()[dishId] || 0); } catch (e) {}
    }
    try {
      const raw = JSON.parse(localStorage.getItem("dub-menu-cart") || "{}");
      return Number((raw && raw[dishId]) || 0);
    } catch (e) {
      return 0;
    }
  }

  function changeDineInQty(dishId, delta) {
    const m = window.DUBROVSKY_MENU;
    if (m && typeof m.changeDineInCart === "function") m.changeDineInCart(dishId, delta);
    syncAll();
  }

  function cardControlHtml(dishId) {
    const dish = dlv.dishesById.get(dishId);
    if (!dish) return "";
    const isDel = dlv.mode === "delivery";
    if (isDel && isAlcoholicDish(dish)) {
      return '<span class="dlv-badge-dinein">' + esc(t("dineinOnly")) + "</span>";
    }
    const qty = isDel ? Number(dlv.cart[dishId] || 0) : dineInCartQty(dishId);
    const attr = isDel ? "dlv" : "dine";
    if (qty > 0) {
      return (
        '<div class="dlv-stepper">' +
        '<button type="button" class="dlv-stepper__btn" data-' + attr + '-dec="' + esc(dishId) + '" aria-label="−">−</button>' +
        '<span class="dlv-stepper__num">' + qty + "</span>" +
        '<button type="button" class="dlv-stepper__btn" data-' + attr + '-inc="' + esc(dishId) + '" aria-label="+">+</button>' +
        "</div>"
      );
    }
    return '<button type="button" class="dlv-add" data-' + attr + '-add="' + esc(dishId) + '">' + esc(t("addToCart")) + "</button>";
  }

  function mountCards() {
    if (!dlv.dataLoaded) return;
    const isDel = dlv.mode === "delivery";
    const plusBtns = document.querySelectorAll(".category__item--new .dub-plus[data-add], .card__counter-container .dub-plus[data-add]");
    plusBtns.forEach((btn) => {
      const dishId = btn.dataset.add;
      const dish = dlv.dishesById.get(dishId);
      const card = btn.closest(".category__item--new");
      if (card) {
        card.classList.toggle("is--dlv-alcohol", isDel && isAlcoholicDish(dish));
      }
      const parent = btn.parentElement;
      if (!parent) return;
      let ctrl = parent.querySelector(".dlv-card-ctrl");
      if (!isDel && !card) {
        // Pairing / detail "+" buttons keep their own look in "В зале".
        if (ctrl) ctrl.remove();
        return;
      }
      // Same capsule "+ в корзину" / stepper "− 1 +" on catalog cards in both "В зале" and "Доставка".
      if (!ctrl) {
        ctrl = document.createElement("div");
        ctrl.className = "dlv-card-ctrl";
        parent.appendChild(ctrl);
      }
      ctrl.innerHTML = cardControlHtml(dishId);
    });
  }

  /* ---------- Yandex ID gate for checkout ---------- */
  function yandexGuest() {
    const a = window.DUBROVSKY_ACCOUNT;
    if (!a || typeof a.getGuest !== "function") return null;
    try {
      const g = a.getGuest();
      return g && g.loggedIn && g.userId ? g : null;
    } catch {
      return null;
    }
  }

  function isYandexAuthorized() {
    return Boolean(yandexGuest());
  }

  function startYandexLoginFromCheckout() {
    try {
      sessionStorage.setItem(SS_CHECKOUT_RETURN, "1");
    } catch {}
    const a = window.DUBROVSKY_ACCOUNT;
    if (a && typeof a.startYandexLogin === "function") {
      a.startYandexLogin({ checkout: true });
      return;
    }
    if (a && typeof a.open === "function") a.open();
  }

  // National 10 digits of a Russian number: drop trunk/country prefix 8 or 7.
  function ruNationalDigits(raw) {
    let d = String(raw || "").replace(/\D/g, "");
    while (d.length > 10 && (d[0] === "7" || d[0] === "8")) d = d.slice(1);
    if (d.length === 11 && (d[0] === "7" || d[0] === "8")) d = d.slice(1);
    // Guest started with 8 or 7 (trunk / country code) before the operator code (9xx…).
    while (d.length > 1 && d.length <= 10 && (d[0] === "8" || d[0] === "7") && d[1] === "9") d = d.slice(1);
    if (d.length === 1 && (d === "8" || d === "7")) d = "";
    return d.slice(0, 10);
  }

  function formatRuPhone(national) {
    const p = national;
    let out = "+7";
    if (p.length) out += " (" + p.slice(0, 3);
    if (p.length >= 3) out += ")";
    if (p.length > 3) out += " " + p.slice(3, 6);
    if (p.length > 6) out += "-" + p.slice(6, 8);
    if (p.length > 8) out += "-" + p.slice(8, 10);
    return out;
  }

  function normalizePhone(raw) {
    const src = String(raw || "").trim();
    if (!src) return "";
    let d = src.replace(/\D/g, "");
    if (d.length >= 10 && d.length <= 12) {
      const nat = ruNationalDigits(src);
      if (nat.length === 10) return formatRuPhone(nat);
    }
    if (d.length === 11 && (d[0] === "7" || d[0] === "8")) {
      d = "7" + d.slice(1);
      const p = d.slice(1);
      return "+7 (" + p.slice(0, 3) + ") " + p.slice(3, 6) + "-" + p.slice(6, 8) + "-" + p.slice(8, 10);
    }
    return src[0] === "+" ? src : "+" + d;
  }


  const PHONE_PREFIX = "+7 ";

  function isCorruptedRuPhone(raw) {
    const s = String(raw || "").trim();
    if (!s) return false;
    if (/^\+7\s*\(\s*[78]/.test(s)) return true;
    if (/^\+7\s*[78]/.test(s) && !/^\+7\s*$/.test(s)) return true;
    const d = s.replace(/\D/g, "");
    return s.indexOf("+7") === 0 && d.length > 1 && d[0] === "7" && (d[1] === "8" || d[1] === "7");
  }

  function yandexPhoneFallback() {
    const g = typeof yandexGuest === "function" ? yandexGuest() : null;
    const phone = g && g.phone ? normalizePhone(g.phone) : "";
    if (phone && !isCorruptedRuPhone(phone) && phone.replace(/\D/g, "").length >= 11) return phone;
    return "";
  }

  function ensurePhonePrefix(raw) {
    const s = String(raw || "").trim();
    if (!s || s === "+7" || s === "+7 " || isCorruptedRuPhone(s)) {
      return yandexPhoneFallback() || PHONE_PREFIX;
    }
    if (s.indexOf("+7") === 0) return s;
    const nat = ruNationalDigits(s);
    if (nat) return formatRuPhone(nat);
    return PHONE_PREFIX;
  }

  // Keep checkout name/phone in sync with the Yandex ID session.
  function syncGuestDraft() {
    const g = yandexGuest();
    const d = dlv.draft;
    let changed = false;
    if (!g) {
      // Signed out (or never signed in): drop data that belonged to a Yandex ID session.
      const cleaned = ensurePhonePrefix(d.phone);
      if (d.phone !== cleaned) { d.phone = cleaned; changed = true; }
      if (d.yandexUser) {
        if (d.name) { d.name = ""; changed = true; }
        if (d.phone !== PHONE_PREFIX) { d.phone = PHONE_PREFIX; changed = true; }
        delete d.yandexUser;
        delete d.nameAuto;
        delete d.phoneAuto;
      }
      if (changed) saveDraft();
      return changed;
    }
    const uid = String(g.userId);
    if (d.yandexUser && String(d.yandexUser) !== uid) {
      d.name = "";
      d.phone = PHONE_PREFIX;
      delete d.nameAuto;
      delete d.phoneAuto;
      changed = true;
    }
    if (String(d.yandexUser || "") !== uid) {
      d.yandexUser = uid;
      changed = true;
    }
    const name = String(g.name || "").trim();
    const phone = normalizePhone(g.phone);
    if (name && (!String(d.name || "").trim() || d.nameAuto)) {
      if (d.name !== name) { d.name = name; changed = true; }
      if (!d.nameAuto) { d.nameAuto = true; changed = true; }
    }
    if (phone && !isCorruptedRuPhone(phone) && (!String(d.phone || "").trim() || d.phone === "+7" || d.phone === PHONE_PREFIX || d.phoneAuto || isCorruptedRuPhone(d.phone))) {
      if (d.phone !== phone) { d.phone = phone; changed = true; }
      if (!d.phoneAuto) { d.phoneAuto = true; changed = true; }
    }
    const fixedPhone = ensurePhonePrefix(d.phone);
    if (d.phone !== fixedPhone) {
      d.phone = fixedPhone;
      changed = true;
    }
    if (changed) saveDraft();
    return changed;
  }

  function authGateHtml() {
    return (
      '<section class="dlv-sec dlv-sec--auth" data-dlv-auth-gate>' +
      '<div class="dlv-auth">' +
      '<div class="dlv-auth__mark" aria-hidden="true">Я</div>' +
      '<div class="dlv-auth__text">' +
      '<p class="dlv-auth__title">' + esc(t("authRequiredTitle")) + "</p>" +
      '<p class="dlv-auth__sub">' + esc(t("authRequiredText")) + "</p>" +
      "</div>" +
      '<button type="button" class="dlv-auth__btn" data-dlv-yandex-login><span class="dlv-ya__mark" aria-hidden="true">Я</span><span>' + esc(t("authRequiredBtn")) + "</span></button>" +
      "</div>" +
      "</section>"
    );
  }

  /* ---------- Checkout Drawer ---------- */
  function renderDrawer() {
    const ov = document.getElementById("dlv-checkout-overlay");
    if (!ov) return;
    if (!dlv.drawerOpen) {
      ov.hidden = true;
      return;
    }
    syncGuestDraft();
    const authorized = isYandexAuthorized();
    const stats = cartStats();
    const isCourier = dlv.draft.deliveryType === "courier";
    const isCard = dlv.draft.paymentMethod !== "yandex_card_sbp";
    const addrValid = String(dlv.draft.address || "").trim().length >= 4;

    const itemsHtml = stats.items.length
      ? stats.items
          .map((it) => {
            const name = localizedDishName(it.dish);
            const meta = dishWeight(it.dish);
            const thumb = it.dish.photo ? '<img src="' + esc(resolveAsset(it.dish.photo)) + '" alt="">' : "";
            return (
              '<div class="dlv-row">' +
              '<div class="dlv-thumb">' + thumb + "</div>" +
              '<div><div class="dlv-row__name">' + esc(name) + "</div>" +
              (meta ? '<div class="dlv-row__meta">' + esc(meta) + "</div>" : "") +
              "</div>" +
              '<div class="dlv-stepper dlv-stepper--sm">' +
              '<button type="button" class="dlv-stepper__btn" data-dlv-dec="' + esc(it.id) + '" aria-label="−">−</button>' +
              '<span class="dlv-stepper__num">' + it.qty + "</span>" +
              '<button type="button" class="dlv-stepper__btn" data-dlv-inc="' + esc(it.id) + '" aria-label="+">+</button>' +
              "</div>" +
              '<div class="dlv-row__price">' + esc(formatRub(it.lineTotal)) + "</div>" +
              "</div>"
            );
          })
          .join("")
      : '<div class="dlv-empty-box"><p class="dlv-empty-box__text">' +
        esc(t("emptyCart")) +
        '</p><button type="button" class="dlv-pay-btn dlv-pay-btn--ghost" data-dlv-close-checkout>' +
        esc(t("goToMenu")) +
        "</button></div>";

    const deliveryDetailHtml = isCourier
      ? '<div class="dlv-field">' +
        '<label class="dlv-label" for="dlv-addr-input">' + esc(t("addressLabel")) + "</label>" +
        '<div class="dlv-input-wrap">' +
        '<input id="dlv-addr-input" class="dlv-input dlv-input--addr" type="text" data-dlv-field="address" value="' + esc(dlv.draft.address) + '" placeholder="' + esc(t("addressPlaceholder")) + '">' +
        (addrValid ? '<span class="dlv-input__ok" aria-hidden="true">✓</span>' : "") +
        "</div>" +
        "</div>" +
        '<div class="dlv-calc">' +
        '<div class="dlv-calc__left">' +
        '<span class="dlv-ya"><span class="dlv-ya__mark">Я</span><span>' + esc(t("yandexCourier")) + "</span></span>" +
        '<span class="dlv-calc__text">' + esc(courierTariffText(stats)) + "</span>" +
        "</div>" +
        '<div class="dlv-calc__price">' + esc(formatRub(stats.fee)) + "</div>" +
        "</div>" +
        (deliveryFeeHint(stats, isCourier) ? '<p class="dlv-fee-hint">' + esc(deliveryFeeHint(stats, isCourier)) + '</p>' : '')
      : '<div class="dlv-calc">' +
        '<div class="dlv-calc__left"><span class="dlv-calc__text">' + esc(t("pickupReady")) + "</span></div>" +
        '<div class="dlv-calc__price">' + esc(t("free")) + "</div>" +
        "</div>";

    const guestOk =
      DELIVERY_ORDERING_PAUSED ||
      (authorized && String(dlv.draft.name || "").trim().length >= 1 && String(dlv.draft.phone || "").replace(/\D/g, "").length >= 10);
    const canSubmit = stats.count > 0 && (!isCourier || addrValid) && guestOk;
    const guestFieldsHtml = DELIVERY_ORDERING_PAUSED
      ? ""
      : !authorized
      ? ""
      : '<section class="dlv-sec dlv-sec--guest">' +
        '<div class="dlv-sec__head"><h3 class="dlv-sec__title">' + esc(t("guestNameLabel")) + " · " + esc(t("guestPhoneLabel")) + '</h3><span class="dlv-sec__hint dlv-guest__src"><span class="dlv-ya__mark" aria-hidden="true">Я</span>' + esc(t("authFromYandex")) + "</span></div>" +
        '<div class="dlv-guest">' +
        '<div class="dlv-field">' +
        '<label class="dlv-label" for="dlv-name-input">' + esc(t("guestNameLabel")) + "</label>" +
        '<input id="dlv-name-input" class="dlv-input" type="text" autocomplete="name" data-dlv-field="name" value="' + esc(dlv.draft.name || "") + '" placeholder="' + esc(t("guestNamePlaceholder")) + '">' +
        "</div>" +
        '<div class="dlv-field">' +
        '<label class="dlv-label" for="dlv-phone-input">' + esc(t("guestPhoneLabel")) + "</label>" +
        '<input id="dlv-phone-input" class="dlv-input" type="tel" autocomplete="tel" inputmode="tel" data-dlv-field="phone" value="' + esc(ensurePhonePrefix(dlv.draft.phone)) + '" placeholder="' + esc(t("guestPhonePlaceholder")) + '">' +
        "</div>" +
        "</div>" +
        "</section>";

    ov.innerHTML =
      '<div class="dlv-dim" data-dlv-close-checkout></div>' +
      '<aside class="dlv-drawer" role="dialog" aria-modal="true" aria-label="' + esc(t("drawerTitle")) + '">' +
      '<div class="dlv-drawer__handle" aria-hidden="true"></div>' +
      '<div class="dlv-drawer__bar">' +
      '<div>' +
      '<h2 class="dlv-drawer__title">' + esc(t("drawerTitle")) + "</h2>" +
      '<p class="dlv-drawer__sub">' + esc(t("drawerSub")) + "</p>" +
      "</div>" +
      '<button type="button" class="dlv-drawer__close" data-dlv-close-checkout>' + esc(t("close")) + "</button>" +
      "</div>" +
      '<div class="dlv-drawer__body">' +
      unavailableHtml("dlv-unavailable--drawer", "none") +
      (!DELIVERY_ORDERING_PAUSED && !authorized && stats.count > 0 ? authGateHtml() : "") +
      '<section class="dlv-sec">' +
      '<div class="dlv-sec__head">' +
      '<h3 class="dlv-sec__title">' + esc(t("orderItems")) + "</h3>" +
      '<span class="dlv-sec__hint">' + esc(t("dishesCount")(stats.count)) + "</span>" +
      "</div>" +
      itemsHtml +
      "</section>" +
      (dlv.mode === "delivery" ? '<p class="dlv-fee-terms">' + esc(t("feeTerms")) + "</p>" : "") +
      (stats.count > 0
        ? '<section class="dlv-sec">' +
          '<div class="dlv-sec__head"><h3 class="dlv-sec__title">' + esc(t("extra")) + "</h3></div>" +
          '<div class="dlv-extra">' +
          '<div class="dlv-extra__cutlery">' +
          '<span class="dlv-label">' + esc(t("cutleryPrice")) + "</span>" +
          '<div class="dlv-stepper dlv-stepper--sm">' +
          '<button type="button" class="dlv-stepper__btn" data-dlv-cutlery="-1" aria-label="−">−</button>' +
          '<span class="dlv-stepper__num">' + cutleryCount() + "</span>" +
          '<button type="button" class="dlv-stepper__btn" data-dlv-cutlery="1" aria-label="+">+</button>' +
          "</div>" +
          "</div>" +
          '<div class="dlv-extra__comment">' +
          '<label class="dlv-label" for="dlv-comment-input">' + esc(t("commentLabel")) + "</label>" +
          '<input id="dlv-comment-input" class="dlv-input" type="text" data-dlv-field="comment" value="' + esc(dlv.draft.comment) + '" placeholder="' + esc(t("commentPlaceholder")) + '">' +
          "</div>" +
          "</div>" +
          "</section>" +
          '<section class="dlv-sec">' +
          '<div class="dlv-sec__head"><h3 class="dlv-sec__title">' + esc(t("deliveryTitle")) + "</h3></div>" +
          '<div class="dlv-seg">' +
          '<button type="button" class="dlv-seg__btn' + (isCourier ? " is--active" : "") + '" data-dlv-type="courier">' +
          '<span class="dlv-ya"><span class="dlv-ya__mark">Я</span><span>' + esc(t("yandexCourier")) + "</span></span>" +
          '<span class="dlv-seg__muted">' + esc(t("courierMuted")) + "</span>" +
          "</button>" +
          '<button type="button" class="dlv-seg__btn' + (!isCourier ? " is--active" : "") + '" data-dlv-type="pickup">' +
          '<span>' + esc(t("pickup")) + "</span>" +
          '<span class="dlv-seg__muted">' + esc(t("pickupAddrShort")) + "</span>" +
          "</button>" +
          "</div>" +
          deliveryDetailHtml +
          "</section>" +
          guestFieldsHtml
        : "") +
      (stats.count > 0
        ? '<div class="dlv-drawer__foot">' +
          '<div class="dlv-sec dlv-sec--pay">' +
          '<div class="dlv-sec__head">' +
          '<h3 class="dlv-sec__title">' + esc(t("paymentTitle")) + "</h3>" +
          '<p class="dlv-receipt">' + esc(t("receipt54")) + "</p>" +
          "</div>" +
          '<div class="dlv-pay">' +
          '<button type="button" class="dlv-pay__opt' + (isCard ? " is--active" : "") + '" data-dlv-pay="yandex_pay">' +
          '<span class="dlv-radio"></span>' +
          '<span>' + esc(t("payCard")) + ' <span class="dlv-pay__sub">' + esc(t("payCardSub")) + "</span></span>" +
          "</button>" +
          '<button type="button" class="dlv-pay__opt' + (!isCard ? " is--active" : "") + '" data-dlv-pay="yandex_card_sbp">' +
          '<span class="dlv-radio"></span>' +
          '<span>' + esc(t("paySbp")) + ' <span class="dlv-pay__sub">' + esc(t("paySbpSub")) + "</span></span>" +
          "</button>" +
          "</div>" +
          "</div>" +
          '<div class="dlv-sum">' +
          '<div class="dlv-sum__line"><span>' + esc(t("dishesLine")) + " · " + stats.count + "</span><span>" + esc(formatRub(stats.subtotal)) + "</span></div>" +
          (stats.cutlery > 0 ? '<div class="dlv-sum__line dlv-sum__line--cutlery"><span>' + esc(t("cutleryLine")) + " · " + stats.cutlery + "</span><span>" + esc(formatRub(stats.cutleryFee)) + "</span></div>" : "") +
          '<div class="dlv-sum__line"><span>' + esc(isCourier ? t("deliveryLineCourier") : t("deliveryLinePickup")) + "</span><span>" + esc(formatRub(stats.fee)) + "</span></div>" +
          (deliveryFeeHint(stats, isCourier) ? '<p class="dlv-fee-hint">' + esc(deliveryFeeHint(stats, isCourier)) + '</p>' : '') +
          '<div class="dlv-sum__line dlv-sum__line--total"><span>' + esc(t("total")) + "</span><span>" + esc(formatRub(stats.total)) + "</span></div>" +
          "</div>" +
          (DELIVERY_ORDERING_PAUSED
            ? '<a class="dlv-pay-btn" data-dlv-paused="1" href="https://dubrest.ru/#delivery">' + esc(t("serviceUnavailable")) + "</a>"
            : !authorized
            ? '<button type="button" class="dlv-pay-btn dlv-pay-btn--auth" data-dlv-yandex-login><span class="dlv-ya__mark" aria-hidden="true">Я</span><span>' + esc(t("authCheckoutBtn")) + "</span></button>"
            : '<button type="button" class="dlv-pay-btn" data-dlv-submit' + (canSubmit ? "" : " disabled") + ">" +
              esc(t("payBtn")) + " " + esc(formatRub(stats.total)) +
              "</button>") +
          "</div>"
        : "") +
      "</div>" +
      "</aside>";

    ov.hidden = false;
  }

  /* ---------- Status & Courier Tracking Screen ---------- */
  function formatTimeHHMM(date) {
    const h = String(date.getHours()).padStart(2, "0");
    const m = String(date.getMinutes()).padStart(2, "0");
    return h + ":" + m;
  }

  function formatDateHeader(date) {
    const l = currentLang();
    const monthsRu = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
    const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = date.getDate();
    const hm = formatTimeHHMM(date);
    if (l === "en") return monthsEn[date.getMonth()] + " " + day + ", " + hm;
    if (l === "ch") return (date.getMonth() + 1) + "月" + day + "日 " + hm;
    return day + " " + monthsRu[date.getMonth()] + ", " + hm;
  }


  function orderDishCount(ord) {
    const n = Number(ord && ord.count);
    if (Number.isFinite(n) && n > 0) return n;
    return ((ord && ord.items) || []).reduce((sum, it) => sum + (Number(it && it.qty) || 0), 0);
  }

  function dishesCountLabel(ord) {
    const n = orderDishCount(ord);
    return t("dishesLineStatus") + " · " + n + t("dishesQtySuffix");
  }

  function courierInfoFrom(src) {
    if (!src || typeof src !== "object") return {};
    const nested = src.delivery && typeof src.delivery === "object" ? src.delivery : {};
    const eta = src.deliveryEta || nested.deliveryEta || "";
    const name = src.courierName || nested.courierName || "";
    const url = src.deliveryTrackingUrl || nested.deliveryTrackingUrl || src.trackingUrl || nested.trackingUrl || "";
    return {
      deliveryEta: eta ? String(eta) : "",
      courierName: name ? String(name) : "",
      deliveryTrackingUrl: url ? String(url) : "",
    };
  }

  function courierLiveInfo(ord) {
    const a = courierInfoFrom(ord);
    const same = live && live.data && ord && String(live.data.orderId || "") === String(ord.orderId || "");
    const b = same ? courierInfoFrom(live.data) : {};
    return {
      deliveryEta: a.deliveryEta || b.deliveryEta || "",
      courierName: a.courierName || b.courierName || "",
      deliveryTrackingUrl: a.deliveryTrackingUrl || b.deliveryTrackingUrl || "",
    };
  }

  function safeHttpUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    try {
      const u = new URL(raw, location.origin);
      if (u.protocol === "http:" || u.protocol === "https:") return u.href;
    } catch {}
    return "";
  }

  function renderStatus() {
    const ov = document.getElementById("dlv-status-overlay");
    if (!ov) return;
    if (!dlv.statusOpen || !dlv.lastOrder) {
      ov.hidden = true;
      return;
    }
    const ord = dlv.lastOrder;
    const created = new Date(ord.createdAt || Date.now());
    const kitchenAt = new Date(created.getTime() + 60000);
    const etaStart = new Date(created.getTime() + (ord.etaMin || 35) * 60000);
    const etaEnd = new Date(created.getTime() + (ord.etaMax || 45) * 60000);
    const isCourier = ord.deliveryType === "courier";
    const lead = ord.paymentMethod === "yandex_card_sbp" ? t("statusLeadSbp") : t("statusLeadCard");

    const itemsHtml = (ord.items || [])
      .map((it) => {
        const dish = dlv.dishesById.get(it.id);
        const name = dish ? localizedDishName(dish) : it.name;
        const photo = dish?.photo || it.photo || "";
        return (
          '<div class="dlv-srow">' +
          '<div class="dlv-thumb">' + (photo ? '<img src="' + esc(resolveAsset(photo)) + '" alt="">' : "") + "</div>" +
          '<div class="dlv-srow__name">' + esc(name) + "</div>" +
          '<div class="dlv-srow__qty">× ' + it.qty + "</div>" +
          '<div class="dlv-srow__price">' + esc(formatRub(it.lineTotal)) + "</div>" +
          "</div>"
        );
      })
      .join("");

    const destDisplay = isCourier
      ? t("cityPrefix") + String(ord.address || "").toLowerCase()
      : t("fromVal");

    const courier = isCourier ? courierLiveInfo(ord) : {};
    const trackUrl = isCourier ? safeHttpUrl(courier.deliveryTrackingUrl) : "";
    const mapBlock = trackUrl
      ? '<a class="dlv-pay-btn dlv-pay-btn--ghost dlv-courier-map-link" href="' + esc(trackUrl) + '" target="_blank" rel="noopener">' +
        PIN_ICON + " " + esc(t("openCourierMap")) +
        "</a>"
      : "";

    const etaHtml = isCourier
      ? (courier.deliveryEta
        ? '<div class="dlv-eta__time">' + esc(courier.deliveryEta) + "</div>"
        : '<div class="dlv-eta__pending">' + esc(t("etaPending")) + "</div>")
      : '<div class="dlv-eta__time">' + esc(formatTimeHHMM(etaStart)) + "–" + esc(formatTimeHHMM(etaEnd)) + "</div>";

    const courierNameHtml = courier.courierName
      ? '<span class="dlv-courier-box__name">' + esc(courier.courierName) + "</span>"
      : '<span class="dlv-calc__text">' + esc(t("expressCourier")) + "</span>";

    ov.innerHTML =
      '<div class="dlv-dim dlv-dim--strong" data-dlv-close-status></div>' +
      '<div class="dlv-status" role="dialog" aria-modal="true" aria-label="' + esc(t("statusTitle")) + '">' +
      '<div class="dlv-status__main">' +
      '<div class="dlv-status__eyebrow">' + esc(t("orderNumPrefix")) + esc(ord.orderId) + " · " + esc(formatDateHeader(created)) + "</div>" +
      '<h2 class="dlv-status__title">' + esc(t("statusTitle")) + "</h2>" +
      '<p class="dlv-status__lead">' + esc(lead) + "</p>" +
      '<ol class="dlv-track">' +
      '<li class="dlv-track__step is--done"><span class="dlv-track__dot">✓</span><div><div class="dlv-track__name">' + esc(t("stepPaid")) + '</div><div class="dlv-track__time">' + esc(formatTimeHHMM(created)) + "</div></div></li>" +
      '<li class="dlv-track__step is--done"><span class="dlv-track__dot">✓</span><div><div class="dlv-track__name">' + esc(t("stepKitchen")) + '</div><div class="dlv-track__time">' + esc(formatTimeHHMM(kitchenAt)) + "</div></div></li>" +
      '<li class="dlv-track__step is--current"><span class="dlv-track__dot"></span><div><div class="dlv-track__name">' + esc(t("stepCooking")) + '</div><div class="dlv-track__time">' + esc(t("stepNow")) + "</div></div></li>" +
      '<li class="dlv-track__step"><span class="dlv-track__dot"></span><div><div class="dlv-track__name">' + esc(isCourier ? t("stepCourier") : t("stepPickupReady")) + '</div><div class="dlv-track__time">' + esc(t("stepWaiting")) + "</div></div></li>" +
      "</ol>" +
      '<div class="dlv-status__meta">' +
      '<div class="dlv-status__eta"><span class="dlv-label">' + esc(isCourier ? t("etaLabel") : t("etaPickupLabel")) + '</span>' + etaHtml + "</div>" +
      (isCourier
        ? '<div class="dlv-courier-box"><span class="dlv-label">' + esc(t("courierLabel")) + '</span><div class="dlv-courier-box__row"><span class="dlv-ya"><span class="dlv-ya__mark">Я</span><span>' + esc(t("yandexCourier")) + '</span></span>' + courierNameHtml + "</div></div>"
        : "") +
      "</div>" +
      mapBlock +
      "</div>" +
      '<aside class="dlv-status__side">' +
      '<h3 class="dlv-status__side-title">' + esc(t("yourOrder")) + "</h3>" +
      '<div class="dlv-status__items">' + itemsHtml + "</div>" +
      '<div class="dlv-sum">' +
      '<div class="dlv-sum__line"><span>' + esc(dishesCountLabel(ord)) + "</span><span>" + esc(formatRub(ord.subtotal)) + "</span></div>" +
      '<div class="dlv-sum__line"><span>' + esc(isCourier ? t("deliveryLineCourier") : t("deliveryLinePickup")) + "</span><span>" + esc(formatRub(ord.fee)) + "</span></div>" +
      '<div class="dlv-sum__line dlv-sum__line--total"><span>' + esc(t("paidLabel")) + "</span><span>" + esc(formatRub(ord.total)) + "</span></div>" +
      "</div>" +
      '<div class="dlv-status__addr">' +
      '<div><span class="dlv-label">' + esc(isCourier ? t("deliveryAddrLabel") : t("pickupPointLabel")) + '</span><div class="dlv-status__addr-val">' + esc(destDisplay) + "</div></div>" +
      '<div><span class="dlv-label">' + esc(t("fromLabel")) + '</span><div class="dlv-status__addr-val">' + esc(t("fromVal")) + "</div></div>" +
      "</div>" +
      '<button type="button" class="dlv-back" data-dlv-close-status>' + esc(t("backToMenu")) + "</button>" +
      "</aside>" +
      "</div>";

    ov.hidden = false;
  }

  /* ---------- Sync Loop ---------- */
  function syncAll() {
    dlv.syncScheduled = false;
    ensureOverlays();
    mountHeaders();
    mountDeliveryNote();
    mountUnavailableBanner();
    mountCards();
    renderDrawer();
    renderStatus();
    renderLiveCard();
  }

  function scheduleSync() {
    if (dlv.syncScheduled) return;
    dlv.syncScheduled = true;
    requestAnimationFrame(syncAll);
  }

  /* ---------- Small toast (delivery notices) ---------- */
  let dlvToastTimer = null;
  function dlvToast(text) {
    let el = document.getElementById("dlv-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "dlv-toast";
      el.className = "dlv-toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.hidden = false;
    clearTimeout(dlvToastTimer);
    dlvToastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  function detailQtyValue() {
    const c = document.querySelector(".add__item__counter");
    const n = Math.floor(Number(c ? c.textContent : 1) || 1);
    return Math.max(1, n);
  }

  /* ---------- Actions ---------- */
  function setMode(nextMode) {
    if (nextMode !== "delivery" && nextMode !== "dinein") return;
    dlv.mode = nextMode;
    saveMode();
    if (nextMode === "dinein") {
      dlv.drawerOpen = false;
    }
    document.body.classList.toggle("is--dlv-delivery", nextMode === "delivery");
    window.dispatchEvent(new CustomEvent("dub-delivery-mode-changed", { detail: { mode: nextMode } }));
    syncAll();
  }

  function changeQty(dishId, delta) {
    const dish = dlv.dishesById.get(dishId);
    if (!dish || isAlcoholicDish(dish)) return;
    const next = (Number(dlv.cart[dishId]) || 0) + delta;
    if (next <= 0) delete dlv.cart[dishId];
    else dlv.cart[dishId] = next;
    saveCart();
    syncAll();
  }


  /* ---------- Live link with the orders backend (same origin: /api/*) ---------- */
  const live = {
    order: loadLiveOrder(), // { orderId, token }
    data: null,
    hidden: false,
    statusTimer: null,
    flagTimer: null,
    submitting: false,
  };

  function loadLiveOrder() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_LIVE_ORDER) || "null");
      if (raw && raw.orderId && raw.token) return { orderId: String(raw.orderId), token: String(raw.token) };
    } catch {}
    return null;
  }

  function saveLiveOrder() {
    try {
      if (live.order) localStorage.setItem(STORAGE_LIVE_ORDER, JSON.stringify(live.order));
      else localStorage.removeItem(STORAGE_LIVE_ORDER);
    } catch {}
  }

  async function apiJson(path, opts) {
    const res = await apiFetch(path, opts);
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    return { ok: res.ok, status: res.status, body };
  }

  // Last definite answer from the server. The public endpoint intermittently answers with the
  // site's HTML 404 (only some upstreams serve /api), which must NOT be read as "delivery off".
  const DELIVERY_FLAG_KEY = "dub-delivery-enabled";
  try {
    const cached = localStorage.getItem(DELIVERY_FLAG_KEY);
    if (cached === "0") DELIVERY_ORDERING_PAUSED = true;
  } catch {}

  let deliveryFlagRetryTimer = null;
  let deliveryFlagBusy = false;
  async function refreshDeliveryFlag() {
    if (deliveryFlagBusy) return;
    deliveryFlagBusy = true;
    try {
      await refreshDeliveryFlagOnce();
    } finally {
      deliveryFlagBusy = false;
    }
  }
  async function refreshDeliveryFlagOnce() {
    let enabled = null; // null = no definite answer
    for (let attempt = 0; attempt < 10 && enabled === null; attempt++) {
      try {
        const r = await apiJson("/api/public/delivery-status");
        if (r.ok && r.body && typeof r.body === "object") {
          const v = typeof r.body.enabled === "boolean" ? r.body.enabled : r.body.delivery_enabled;
          if (v === true || v === 1 || v === "1") enabled = true;
          else if (v === false || v === 0 || v === "0") enabled = false;
        }
      } catch {}
      if (enabled === null && attempt < 9) await new Promise((res) => setTimeout(res, Math.min(1200, 250 * (attempt + 1))));
    }
    if (enabled === null) {
      // Still no definite answer: try again soon rather than waiting for the 30 s poll.
      clearTimeout(deliveryFlagRetryTimer);
      deliveryFlagRetryTimer = setTimeout(refreshDeliveryFlag, 2000);
      return; // keep the last known state instead of falsely pausing
    }
    clearTimeout(deliveryFlagRetryTimer);
    try { localStorage.setItem(DELIVERY_FLAG_KEY, enabled ? "1" : "0"); } catch {}
    const paused = !enabled;
    if (paused !== DELIVERY_ORDERING_PAUSED) {
      DELIVERY_ORDERING_PAUSED = paused;
      syncAll();
    }
  }

  function startDeliveryFlagPolling() {
    refreshDeliveryFlag();
    clearInterval(live.flagTimer);
    live.flagTimer = setInterval(refreshDeliveryFlag, DELIVERY_FLAG_POLL_MS);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshDeliveryFlag();
    });
  }

  function readOrderFromUrl() {
    try {
      const qs = new URLSearchParams(location.search);
      const orderId = qs.get("order");
      if (!orderId) return;
      const token = qs.get("t") || qs.get("token") || (live.order && live.order.orderId === orderId ? live.order.token : "");
      if (token) {
        live.order = { orderId, token };
        saveLiveOrder();
        live.hidden = false;
      }
      // Clean the address bar, keep hash route (#/kitchen ...)
      qs.delete("order");
      qs.delete("t");
      qs.delete("token");
      const rest = qs.toString();
      history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    } catch {}
  }

  function liveStatusText(data) {
    if (!data) return "";
    const l = currentLang();
    return (data.statusTexts && data.statusTexts[l]) || data.statusText || data.status || "";
  }

  function livePaymentText(data) {
    if (!data) return "";
    if (data.paymentStatus === "paid") return t("livePayPaid");
    if (data.paymentStatus === "pending") return t("livePayPending");
    return data.paymentStatusText || data.paymentStatus || "";
  }

  const LIVE_STEPS = ["new", "accepted", "cooking", "courier", "delivered"];

  function readDismissedOrder() {
    try {
      return localStorage.getItem(STORAGE_DISMISSED_ORDER) || "";
    } catch {
      return "";
    }
  }

  function isFinalLiveData(d) {
    if (!d) return false;
    return Boolean(d.final) || ["delivered", "completed", "canceled", "cancelled"].indexOf(String(d.status)) !== -1;
  }

  function isLiveOrderDismissed() {
    return Boolean(live.order && readDismissedOrder() === String(live.order.orderId));
  }

  function renderLiveCard() {
    let el = document.getElementById("dlv-live-order");
    if (!live.order || live.hidden || !live.data || isLiveOrderDismissed()) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement("div");
      el.id = "dlv-live-order";
      el.className = "dlv-live-order";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    const d = live.data;
    const status = d.status;
    const idx = LIVE_STEPS.indexOf(status);
    const stepsHtml =
      status === "canceled"
        ? ""
        : '<ol class="dlv-live-order__steps" aria-hidden="true">' +
          LIVE_STEPS.map((s, i) => '<li class="' + (i < idx ? "is--done" : i === idx ? "is--current" : "") + '"></li>').join("") +
          "</ol>";
    const items = (d.items || [])
      .map((it) => {
        const dish = dlv.dishesById.get(it.id);
        const name = dish ? localizedDishName(dish) : it.name;
        return '<div class="dlv-live-order__item"><span>' + esc(name) + "</span><span>× " + esc(it.qty) + "</span><span>" + esc(formatRub(it.lineTotal)) + "</span></div>";
      })
      .join("");
    const html =
      '<div class="dlv-live-order__head">' +
      '<span class="dlv-live-order__eyebrow">' + esc(t("liveOrderTitle")) + " " + esc(d.number || d.orderId) + "</span>" +
      '<button type="button" class="dlv-live-order__close" data-dlv-live-close aria-label="' + esc(t("liveClose")) + '">×</button>' +
      "</div>" +
      '<div class="dlv-live-order__status' + (status === "canceled" ? " is--canceled" : "") + '" data-dlv-live-status="' + esc(status) + '">' +
      '<span class="dlv-live-order__dot" aria-hidden="true"></span><span>' + esc(liveStatusText(d)) + "</span></div>" +
      stepsHtml +
      '<div class="dlv-live-order__meta">' +
      "<span>" + esc(t("livePayment")) + ": " + esc(livePaymentText(d)) + "</span>" +
      "<span>" + esc(t("liveTotal")) + ": " + esc(formatRub(d.total)) + "</span>" +
      "</div>" +
      (items ? '<div class="dlv-live-order__items"' + (live.expanded ? "" : " hidden") + ">" + items + "</div>" : "") +
      (items
        ? '<button type="button" class="dlv-live-order__more" data-dlv-live-more>' + esc(live.expanded ? t("liveCollapse") : t("liveDetails")) + "</button>"
        : "");
    if (el.dataset.sig !== html) {
      el.innerHTML = html;
      el.dataset.sig = html;
    }
  }

  async function pollLiveOrder() {
    if (!live.order) return;
    try {
      const r = await apiJson(
        "/api/public/orders/" + encodeURIComponent(live.order.orderId) + "?t=" + encodeURIComponent(live.order.token)
      );
      // Only the API's own JSON 404 means the order is gone; the intermittent HTML 404 from the proxy does not.
      if (r.status === 404 && r.body && typeof r.body === "object" && r.body.error) {
        live.order = null;
        live.data = null;
        saveLiveOrder();
        renderLiveCard();
        return;
      }
      if (r.ok && r.body && r.body.orderId) {
        live.data = r.body;
        renderLiveCard();
        if (dlv.statusOpen) renderStatus();
        if (r.body.final) {
          // Final state stays visible, but stop polling to save requests.
          clearInterval(live.statusTimer);
          live.statusTimer = null;
        }
      }
    } catch {}
  }

  function startLiveOrderPolling() {
    clearInterval(live.statusTimer);
    live.statusTimer = null;
    if (!live.order) return;
    pollLiveOrder();
    live.statusTimer = setInterval(pollLiveOrder, LIVE_STATUS_POLL_MS);
  }

  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest("[data-dlv-live-close]")) {
        e.preventDefault();
        live.hidden = true;
        // Final order: remember the dismissal across navigation and reloads (history in the account is kept).
        if (live.order && isFinalLiveData(live.data)) {
          try { localStorage.setItem(STORAGE_DISMISSED_ORDER, String(live.order.orderId)); } catch {}
        }
        renderLiveCard();
        return;
      }
      if (e.target.closest("[data-dlv-live-more]")) {
        e.preventDefault();
        live.expanded = !live.expanded;
        renderLiveCard();
        return;
      }
      if (e.target.closest("[data-dlv-open-checkout], #cart-link, #cart-link-bar")) {
        refreshDeliveryFlag();
      }
    },
    true
  );

  async function submitLiveOrder() {
    if (live.submitting) return;
    if (!isYandexAuthorized()) {
      // Never send POST /api/checkout without a Yandex ID session.
      syncGuestDraft();
      renderDrawer();
      startYandexLoginFromCheckout();
      return;
    }
    syncGuestDraft();
    const stats = cartStats();
    if (stats.count === 0) return;
    const isCourier = dlv.draft.deliveryType === "courier";
    if (isCourier && String(dlv.draft.address || "").trim().length < 4) return;
    if (String(dlv.draft.name || "").trim().length < 1 || String(dlv.draft.phone || "").replace(/\D/g, "").length < 10) {
      dlvToast(t("guestFieldsRequired"));
      return;
    }
    const payload = {
      items: stats.items.map((x) => ({
        id: x.id,
        name: x.dish.name,
        photo: x.dish.photo || "",
        qty: x.qty,
        price: x.price,
        lineTotal: x.lineTotal,
      })),
      count: stats.count,
      subtotal: stats.subtotal,
      fee: stats.fee,
      total: stats.total,
      cutlery: dlv.draft.cutlery,
      comment: dlv.draft.comment,
      deliveryType: dlv.draft.deliveryType,
      address: isCourier ? dlv.draft.address : "",
      paymentMethod: dlv.draft.paymentMethod,
      name: String(dlv.draft.name || "").trim(),
      phone: String(dlv.draft.phone || "").trim(),
      lang: currentLang(),
    };
    live.submitting = true;
    const btn = document.querySelector("[data-dlv-submit]");
    if (btn) btn.disabled = true;
    try {
      const r = await apiJson("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (r.status === 503) {
        DELIVERY_ORDERING_PAUSED = true;
        syncAll();
        dlvToast(t("serviceUnavailable"));
        return;
      }
      if (!r.ok || !r.body || !r.body.orderId) {
        dlvToast((r.body && r.body.message) || t("orderSendFailed"));
        return;
      }
      const token = r.body.trackingToken || r.body.guestToken;
      live.order = { orderId: r.body.orderId, token };
      rememberGuestOrder(r.body, token, payload);
      try { localStorage.removeItem(STORAGE_DISMISSED_ORDER); } catch {}
      live.data = null;
      live.hidden = false;
      saveLiveOrder();
      dlv.cart = {};
      saveCart();
      if (r.body.paymentUrl) {
        location.href = r.body.paymentUrl;
        return;
      }
      dlv.drawerOpen = false;
      syncAll();
      dlvToast(t("paymentLinkFailed"));
      startLiveOrderPolling();
    } catch (err) {
      console.error("[dubrovsky-delivery] checkout failed:", err);
      dlvToast(t("orderSendFailed"));
    } finally {
      live.submitting = false;
      const b = document.querySelector("[data-dlv-submit]");
      if (b && !DELIVERY_ORDERING_PAUSED) b.disabled = false;
    }
  }

  function rememberGuestOrder(body, token, payload) {
    const g = yandexGuest();
    if (!g || !body || !body.orderId || !token) return;
    let list = [];
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_GUEST_ORDERS) || "[]");
      if (Array.isArray(raw)) list = raw;
    } catch {}
    const order = body.order || {};
    const rec = {
      orderId: String(body.orderId),
      token: String(token),
      yandexId: String(g.userId),
      email: String(g.email || ""),
      number: String(body.orderId),
      items: (body.items || order.items || payload.items || []).map((it) => ({
        id: it.id, name: it.name, photo: it.photo || "", qty: it.qty, price: it.price, lineTotal: it.lineTotal,
      })),
      total: Number(body.total != null ? body.total : payload.total) || 0,
      subtotal: Number(body.subtotal != null ? body.subtotal : payload.subtotal) || 0,
      fee: Number(body.fee != null ? body.fee : payload.fee) || 0,
      createdAt: body.createdAt || new Date().toISOString(),
      status: body.status || "new",
      paymentStatus: (order.payment && order.payment.status) || "pending",
      deliveryType: payload.deliveryType === "pickup" ? "pickup" : "courier",
      address: payload.deliveryType === "pickup" ? "" : String(payload.address || ""),
      etaMin: body.etaMin,
      etaMax: body.etaMax,
      live: true,
    };
    list = list.filter((x) => x && x.orderId !== rec.orderId);
    list.unshift(rec);
    try {
      localStorage.setItem(STORAGE_GUEST_ORDERS, JSON.stringify(list.slice(0, 60)));
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent("dub-guest-orders-changed", { detail: { orderId: rec.orderId } }));
    } catch {}
  }

  function startLiveLink() {
    readOrderFromUrl();
    startDeliveryFlagPolling();
    startLiveOrderPolling();
  }

  async function submitOrder() {
    if (DELIVERY_ORDERING_PAUSED) {
      dlvToast(t("serviceUnavailable"));
      return;
    }
    return submitLiveOrder();
    const stats = cartStats();
    if (stats.count === 0) return;
    const payload = {
      items: stats.items.map((x) => ({
        id: x.id,
        name: localizedDishName(x.dish),
        photo: x.dish.photo || "",
        qty: x.qty,
        price: x.price,
        lineTotal: x.lineTotal,
      })),
      count: stats.count,
      subtotal: stats.subtotal,
      fee: stats.fee,
      total: stats.total,
      cutlery: dlv.draft.cutlery,
      comment: dlv.draft.comment,
      deliveryType: dlv.draft.deliveryType,
      address: dlv.draft.address,
      paymentMethod: dlv.draft.paymentMethod,
    };
    try {
      const created = await apiAdapter.createOrder(payload);
      const pay = await apiAdapter.initiatePayment({
        orderId: created.orderId,
        amount: payload.total,
        items: payload.items,
        method: payload.paymentMethod,
      });
      if (pay && pay.paymentUrl) {
        location.href = pay.paymentUrl;
        return;
      }
      dlv.lastOrder = Object.assign({}, payload, created);
      saveLastOrder();
      dlv.cart = {};
      saveCart();
      dlv.drawerOpen = false;
      dlv.statusOpen = true;
      dlv.mapOpen = window.innerWidth <= 767;
      syncAll();
    } catch (err) {
      console.error("[dubrovsky-delivery] submit failed:", err);
    }
  }

  /* ---------- Global Event Delegation ---------- */
  document.addEventListener(
    "click",
    (e) => {
      const modeBtn = e.target.closest("[data-dlv-mode]");
      if (modeBtn) {
        e.preventDefault();
        e.stopPropagation();
        setMode(modeBtn.dataset.dlvMode);
        return;
      }

      const openChk = e.target.closest("[data-dlv-open-checkout]");
      if (openChk) {
        e.preventDefault();
        e.stopPropagation();
        dlv.mode = "delivery";
        saveMode();
        dlv.statusOpen = false;
        dlv.drawerOpen = true;
        refreshEstimate().then(syncAll);
        syncAll();
        return;
      }

      // Intercept sidebar / mobile-bar "заказ" click in delivery mode
      const orderLink = e.target.closest("#cart-link, #cart-link-bar");
      if (orderLink && dlv.mode === "delivery") {
        e.preventDefault();
        e.stopImmediatePropagation();
        dlv.statusOpen = false;
        dlv.drawerOpen = true;
        syncAll();
        return;
      }

      const closeChk = e.target.closest("[data-dlv-close-checkout]");
      if (closeChk) {
        e.preventDefault();
        dlv.drawerOpen = false;
        syncAll();
        return;
      }

      const closeStatus = e.target.closest("[data-dlv-close-status]");
      if (closeStatus) {
        e.preventDefault();
        dlv.statusOpen = false;
        syncAll();
        return;
      }

      // Dish detail page: "Добавить в заказ" adds the chosen quantity to the delivery cart
      const detailAdd = e.target.closest("[data-add-qty]");
      if (detailAdd && dlv.mode === "delivery") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const id = detailAdd.dataset.addQty;
        const dish = dlv.dishesById.get(id);
        if (dish && isAlcoholicDish(dish)) {
          dlvToast(t("alcoholDineinOnly"));
          return;
        }
        const qty = detailQtyValue();
        changeQty(id, qty);
        dlvToast(t("addedToDelivery")(qty));
        return;
      }

      // Pairing "+" buttons (dish detail, search) in delivery mode -> delivery cart
      const menuAdd = e.target.closest("[data-add]");
      if (menuAdd && dlv.mode === "delivery" && !menuAdd.closest(".category__item--new")) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const id = menuAdd.dataset.add;
        const dish = dlv.dishesById.get(id);
        if (!dish || isAlcoholicDish(dish)) {
          dlvToast(t("alcoholDineinOnly"));
          return;
        }
        changeQty(id, 1);
        return;
      }

      const dineAdd = e.target.closest("[data-dine-add], [data-dine-inc]");
      if (dineAdd) {
        e.preventDefault();
        e.stopPropagation();
        changeDineInQty(dineAdd.dataset.dineAdd || dineAdd.dataset.dineInc, 1);
        return;
      }
      const dineDec = e.target.closest("[data-dine-dec]");
      if (dineDec) {
        e.preventDefault();
        e.stopPropagation();
        changeDineInQty(dineDec.dataset.dineDec, -1);
        return;
      }

      const addBtn = e.target.closest("[data-dlv-add]");
      if (addBtn) {
        e.preventDefault();
        e.stopPropagation();
        changeQty(addBtn.dataset.dlvAdd, 1);
        return;
      }

      const incBtn = e.target.closest("[data-dlv-inc]");
      if (incBtn) {
        e.preventDefault();
        e.stopPropagation();
        changeQty(incBtn.dataset.dlvInc, 1);
        return;
      }

      const decBtn = e.target.closest("[data-dlv-dec]");
      if (decBtn) {
        e.preventDefault();
        e.stopPropagation();
        changeQty(decBtn.dataset.dlvDec, -1);
        return;
      }

      const cutBtn = e.target.closest("[data-dlv-cutlery]");
      if (cutBtn) {
        e.preventDefault();
        const delta = Number(cutBtn.dataset.dlvCutlery) || 0;
        dlv.draft.cutlery = Math.max(0, Math.min(CUTLERY_MAX, cutleryCount() + delta));
        saveDraft();
        renderDrawer();
        return;
      }

      const typeBtn = e.target.closest("[data-dlv-type]");
      if (typeBtn) {
        e.preventDefault();
        dlv.draft.deliveryType = typeBtn.dataset.dlvType === "pickup" ? "pickup" : "courier";
        saveDraft();
        refreshEstimate().then(renderDrawer);
        renderDrawer();
        return;
      }

      const payBtn = e.target.closest("[data-dlv-pay]");
      if (payBtn) {
        e.preventDefault();
        dlv.draft.paymentMethod = payBtn.dataset.dlvPay === "yandex_card_sbp" ? "yandex_card_sbp" : "yandex_pay";
        saveDraft();
        renderDrawer();
        return;
      }

      const submitBtn = e.target.closest("[data-dlv-submit]");
      if (submitBtn) {
        e.preventDefault();
        submitOrder();
        return;
      }

      const yaLogin = e.target.closest("[data-dlv-yandex-login]");
      if (yaLogin) {
        e.preventDefault();
        e.stopPropagation();
        startYandexLoginFromCheckout();
        return;
      }

      const mapBtn = e.target.closest("[data-dlv-toggle-map]");
      if (mapBtn) {
        e.preventDefault();
        dlv.mapOpen = !dlv.mapOpen;
        renderStatus();
        return;
      }

      // Language switch button clicked -> resync delivery strings after menu.js swaps
      if (e.target.closest("[data-lang]")) {
        setTimeout(scheduleSync, 120);
        setTimeout(scheduleSync, 420);
      }
    },
    true
  );

  // Live mask for manual phone input: always +7 (9XX) XXX-XX-XX, leading 8/7 are not operator digits.
  function applyPhoneMask(input, ev) {
    const raw = String(input.value || "");
    const inputType = ev && ev.inputType ? String(ev.inputType) : "";
    const deleting = inputType.indexOf("delete") === 0;
    if (isCorruptedRuPhone(raw)) {
      const fixed = ensurePhonePrefix(raw);
      input.value = fixed;
      input._dlvPrevNational = ruNationalDigits(fixed);
      dlv.draft.phone = fixed;
      saveDraft();
      try { input.setSelectionRange(fixed.length, fixed.length); } catch {}
      return;
    }
    let nat = ruNationalDigits(raw);
    if (deleting && input._dlvPrevNational != null && nat === input._dlvPrevNational && nat.length) {
      nat = nat.slice(0, -1);
    }
    // Never drop the "+7 " prefix, even if the guest deletes every national digit.
    const out = nat ? formatRuPhone(nat) : PHONE_PREFIX;
    if (input.value !== out) input.value = out;
    input._dlvPrevNational = nat;
    dlv.draft.phone = out;
    saveDraft();
    try { input.setSelectionRange(out.length, out.length); } catch {}
  }

  function guardPhonePrefix(e) {
    const input = e.target;
    if (!input || (input.dataset && input.dataset.dlvField !== "phone" && input.id !== "dlv-phone-input")) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    if (start == null) return;
    const prefixLen = PHONE_PREFIX.length;
    if ((e.key === "Backspace" && start <= prefixLen && end <= prefixLen) || (e.key === "Delete" && start < prefixLen && end <= prefixLen)) {
      e.preventDefault();
      try { input.setSelectionRange(Math.max(prefixLen, start), Math.max(prefixLen, end)); } catch {}
    }
  }

  document.addEventListener("keydown", guardPhonePrefix, true);
  document.addEventListener("focusin", (e) => {
    const input = e.target;
    if (!input || input.dataset?.dlvField !== "phone") return;
    const fixed = ensurePhonePrefix(input.value);
    if (input.value !== fixed) {
      input.value = fixed;
      dlv.draft.phone = fixed;
      saveDraft();
    }
  });

  let addrTimer = null;
  document.addEventListener("input", (e) => {
    const field = e.target.dataset?.dlvField;
    if (!field) return;
    dlv.draft[field] = e.target.value;
    saveDraft();
    if (field === "phone") applyPhoneMask(e.target, e);
    if (field === "name" || field === "phone") {
      if (field === "name") dlv.draft.nameAuto = false;
      if (field === "phone") dlv.draft.phoneAuto = false;
      saveDraft();
      const submitEl = document.querySelector("[data-dlv-submit]");
      if (submitEl) {
        const isCourierNow = dlv.draft.deliveryType === "courier";
        const addrOk = String(dlv.draft.address || "").trim().length >= 4;
        const gOk = String(dlv.draft.name || "").trim().length >= 1 && String(dlv.draft.phone || "").replace(/\D/g, "").length >= 10;
        submitEl.disabled = !(cartStats().count > 0 && (!isCourierNow || addrOk) && gOk);
      }
    }
    if (field === "address") {
      const wrap = e.target.closest(".dlv-input-wrap");
      const addrOkNow = String(e.target.value || "").trim().length >= 4;
      if (wrap) {
        const okEl = wrap.querySelector(".dlv-input__ok");
        if (addrOkNow && !okEl) wrap.insertAdjacentHTML("beforeend", '<span class="dlv-input__ok" aria-hidden="true">✓</span>');
        if (!addrOkNow && okEl) okEl.remove();
      }
      clearTimeout(addrTimer);
      addrTimer = setTimeout(() => {
        refreshEstimate().then(() => {
          const priceEl = document.querySelector(".dlv-calc__price");
          const textEl = document.querySelector(".dlv-calc__text");
          if (priceEl) priceEl.textContent = formatRub(cartStats().fee);
          if (textEl) {
            textEl.textContent = courierTariffText(cartStats());
          }
          const submitEl = document.querySelector("[data-dlv-submit]");
          if (submitEl) {
            const valid = String(dlv.draft.address || "").trim().length >= 4;
            submitEl.disabled = !valid;
          }
        });
      }, 280);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (dlv.drawerOpen || dlv.statusOpen) {
        dlv.drawerOpen = false;
        dlv.statusOpen = false;
        syncAll();
      }
    }
  });

  /* ---------- Observe #app for SPA Re-renders ---------- */
  function startObserver() {
    const app = document.getElementById("app");
    if (!app) return;
    const obs = new MutationObserver(() => {
      scheduleSync();
    });
    obs.observe(app, { childList: true, subtree: false });
  }

  /* ---------- React to Yandex ID sign-in / sign-out ---------- */
  function onAccountChanged(e) {
    syncGuestDraft();
    const back = Boolean(e && e.detail && e.detail.returnToCheckout);
    if (back && isYandexAuthorized()) {
      const a = window.DUBROVSKY_ACCOUNT;
      if (a && typeof a.close === "function") a.close();
      dlv.mode = "delivery";
      saveMode();
      dlv.statusOpen = false;
      dlv.drawerOpen = true;
    }
    syncAll();
  }
  window.addEventListener("dub-account-changed", onAccountChanged);
  window.addEventListener("storage", (e) => {
    if (e.key === "dub-guest-session" || e.key === null) {
      syncGuestDraft();
      if (dlv.drawerOpen) renderDrawer();
    }
  });

  /* ---------- Public Controller ---------- */
  window.DUBROVSKY_DELIVERY = {
    setMode,
    isAlcoholicDish,
    addItem: (id, qty = 1) => changeQty(id, qty),
    setCart: (map) => {
      dlv.cart = Object.assign({}, map);
      saveCart();
      syncAll();
    },
    openCheckout: () => {
      dlv.mode = "delivery";
      saveMode();
      dlv.statusOpen = false;
      dlv.drawerOpen = true;
      syncAll();
    },
    closeCheckout: () => {
      dlv.drawerOpen = false;
      syncAll();
    },
    submitOrder,
    openStatus: (withMap = false) => {
      dlv.drawerOpen = false;
      dlv.statusOpen = true;
      dlv.mapOpen = Boolean(withMap);
      syncAll();
    },
    setAddress: (addr) => {
      dlv.draft.address = String(addr || "");
      saveDraft();
      refreshEstimate().then(syncAll);
      syncAll();
    },
    setLastOrder: (order) => {
      if (!order) return;
      dlv.lastOrder = order;
      saveLastOrder();
    },
    getLastOrder: () => (dlv.lastOrder ? JSON.parse(JSON.stringify(dlv.lastOrder)) : null),
    refresh: () => syncAll(),
    getState: () => ({
      mode: dlv.mode,
      cart: Object.assign({}, dlv.cart),
      draft: Object.assign({}, dlv.draft),
      stats: cartStats(),
    }),
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      startObserver();
      loadMenuData();
      startLiveLink();
    });
  } else {
    startObserver();
    loadMenuData();
    startLiveLink();
  }
})();
