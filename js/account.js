/* ==========================================================================
   Dubrovsky QR-Menu — Guest Personal Account (account.js)
   Adds «Личный кабинет» on top of the approved delivery & cart layer.
   Sign-in: real Yandex ID (OAuth implicit flow). Orders, addresses and profile are
   stored per Yandex user id, so history survives sign-out and comes back on sign-in.
   Tabs: active order / order history / delivery addresses / profile.
   State persisted in localStorage. RU / EN / CH.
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

  const STORAGE_SESSION = "dub-guest-session";
  const STORAGE_USER_PREFIX = "dub-guest-user:";
  const STORAGE_PENDING_DINEIN = "dub-guest-pending-dinein";
  const STORAGE_DINEIN_SEQ = "dub-guest-dinein-seq";
  const STORAGE_LEGACY = "dub-guest-account";
  const STORAGE_LAST_ORDER = "dub-delivery-last-order";
  const STORAGE_GUEST_ORDERS = "dub-delivery-guest-orders";
  const STORAGE_LIVE_ORDER = "dub-delivery-live-order";
  const SS_CHECKOUT_RETURN = "dub-yandex-return-checkout";
  const YANDEX_CLIENT_ID = "d66c590d76eb41778abe185f8f6ae2c0";
  const YANDEX_AUTHORIZE = "https://oauth.yandex.ru/authorize";
  const YANDEX_INFO = "https://login.yandex.ru/info?format=json";
  const SS_TOKEN = "dub-yandex-oauth";
  const SS_ERROR = "dub-yandex-oauth-error";
  const SS_RETURN = "dub-yandex-return-hash";
  const SS_OPEN = "dub-yandex-open-account";
  const SS_FORCE_CONFIRM = "dub-yandex-force-confirm";

  const USER_ICON =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>';
  const PIN_ICON =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 1 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>';

  const I18N = {
    ru: {
      account: "кабинет",
      accountAria: "Личный кабинет гостя",
      eyebrow: "рестобар «Дубровский» · гость",
      title: "Личный кабинет",
      subGuest: "Войдите, чтобы видеть заказы, адреса и профиль",
      subUser: (name) => "Добро пожаловать, " + name,
      close: "закрыть",
      signinLead: "Войдите в личный кабинет — история заказов, сохранённые адреса и статус доставки всегда под рукой.",
      yandexBtn: "Войти с Яндекс ID",
      or: "или",
      phoneLabel: "номер телефона",
      phonePlaceholder: "+7 (___) ___-__-__",
      getCode: "получить код",
      codeLabel: "код из SMS",
      codeSent: (p) => "Код отправлен на " + p,
      confirm: "войти",
      changePhone: "изменить номер",
      badPhone: "Введите номер телефона полностью",
      b1t: "Статус заказа",
      b1: "Следите за доставкой и курьером",
      b2t: "История",
      b2: "Повторяйте любимые заказы в один клик",
      b3t: "Адреса",
      b3: "Сохранённые адреса подставятся при оформлении",
      tabActive: "активный заказ",
      tabHistory: "история заказов",
      tabAddresses: "адреса",
      tabProfile: "профиль",
      activeTitle: "Активный заказ",
      historyTitle: "История заказов",
      recentTitle: "Недавние заказы",
      allHistory: "вся история",
      addressesTitle: "Адреса доставки",
      profileTitle: "Профиль",
      orderNum: "Заказ № ",
      courier: "курьер",
      pickup: "самовывоз",
      kindDelivery: "Доставка",
      kindPickup: "Самовывоз",
      kindDinein: "В зале",
      dineinDup: (id) => "Заказ " + id + " уже сохранён в истории",
      stepPaid: "оплачен",
      stepKitchen: "на кухне",
      stepCooking: "готовится",
      stepCourier: "курьер в пути",
      stepDelivered: "доставлен",
      stepPickupReady: "готов к выдаче",
      stepPicked: "выдан",
      eta: "ожидаемое время",
      courierInfo: "курьер",
      courierSub: "Яндекс Доставка · экспресс",
      pickupInfo: "пункт выдачи",
      pickupPoint: "Рестобар «Дубровский», ул. Северная, 85",
      addressTo: "адрес доставки",
      trackFull: "открыть отслеживание курьера",
      trackPickup: "открыть статус заказа",
      noActive: "Сейчас нет активных заказов.",
      noHistory: "История заказов пока пуста.",
      toMenu: "перейти к меню",
      repeat: "повторить заказ",
      repeated: "Заказ добавлен в корзину",
      delivered: "доставлен",
      pickedUp: "выдан",
      paidVia: "Яндекс Пэй",
      livePayment: "Оплата",
      payPending: "ожидает оплаты",
      payPaid: "оплачен",
      payFailed: "ошибка оплаты",
      payRefunded: "возврат",
      stNew: "ожидает подтверждения",
      stAccepted: "заказ принят",
      stCooking: "готовится",
      stCourier: "курьер в пути",
      stPickupReady: "готов к выдаче",
      stDelivered: "доставлен",
      stCanceled: "отменён",
      liveUpdated: "статус обновляется автоматически",
      city: "Благовещенск",
      defaultBadge: "по умолчанию",
      setDefault: "сделать основным",
      edit: "изменить",
      del: "удалить",
      addAddr: "+ добавить адрес",
      newAddr: "Новый адрес",
      editAddr: "Изменить адрес",
      addrLabel: "название",
      addrLabelPh: "Дом, Работа…",
      addrStreet: "улица, дом",
      addrStreetPh: "улица, дом",
      addrFlat: "квартира / офис",
      addrFlatPh: "кв. 24",
      addrNote: "комментарий курьеру",
      addrNotePh: "Домофон, этаж",
      addrDefaultChk: "использовать по умолчанию",
      save: "сохранить",
      cancel: "отмена",
      addrRequired: "Укажите улицу и дом",
      defaultHint: "Адрес по умолчанию автоматически подставляется при оформлении доставки.",
      defaultApplied: "Адрес по умолчанию подставлен в оформление",
      noAddr: "Сохранённых адресов пока нет.",
      home: "Дом",
      work: "Работа",
      nameLabel: "имя",
      phoneField: "телефон",
      emailLabel: "email",
      saveProfile: "сохранить",
      saved: "Сохранено",
      yandexLinked: "Яндекс ID привязан",
      yandexNotLinked: "Яндекс ID не привязан",
      linkYandex: "привязать Яндекс ID",
      logout: "выйти",
      termsTitle: "Условия доставки и отмены",
      termsDeliveryLabel: "Доставка",
      termsDeliveryText: "заказ до 1 500 ₽ — 500 ₽ (включается в чек); от 1 500 ₽ — бесплатно. Самовывоз с ул. Северная, 85 — бесплатно.",
      termsPayLabel: "Оплата и чек",
      termsPayText: "онлайн через Яндекс Пэй (карта или СБП), электронный чек по 54-ФЗ формируется автоматически.",
      termsCancelLabel: "Отмена и возврат",
      termsCancelText: "если заказ отменён рестораном или вы обратились до начала приготовления, оплата возвращается на карту / счёт СБП в ближайшее время. Вопросы по заказу: ",
      signedViaYandex: "вход через Яндекс ID",
      minShort: "мин",
      dinein: "в зале",
      savedPill: "сохранён",
      authLoading: "Входим через Яндекс ID…",
      authError: "Не удалось войти через Яндекс ID. Попробуйте ещё раз.",
      signinNote: "Вход через Яндекс ID работает и в зале, и в доставке. Заказы сохраняются в вашей истории.",
      pendingNote: "Войдите через Яндекс ID — собранный в зале заказ сохранится в вашей истории.",
      dineinSaved: (id) => "Заказ " + id + " сохранён в истории",
      repeatedDinein: "Заказ добавлен в заказ за столом",
      tableOrder: "заказ за столом",
    },
    en: {
      account: "account",
      accountAria: "Guest personal account",
      eyebrow: "restobar Dubrovsky · guest",
      title: "Personal account",
      subGuest: "Sign in to see your orders, addresses and profile",
      subUser: (name) => "Welcome, " + name,
      close: "close",
      signinLead: "Sign in to your personal account — order history, saved addresses and delivery status, always at hand.",
      yandexBtn: "Sign in with Yandex ID",
      or: "or",
      phoneLabel: "phone number",
      phonePlaceholder: "+7 (___) ___-__-__",
      getCode: "get code",
      codeLabel: "SMS code",
      codeSent: (p) => "Code sent to " + p,
      confirm: "sign in",
      changePhone: "change number",
      badPhone: "Please enter the full phone number",
      b1t: "Order status",
      b1: "Follow your delivery and courier",
      b2t: "History",
      b2: "Repeat favourite orders in one click",
      b3t: "Addresses",
      b3: "Saved addresses fill in at checkout",
      tabActive: "active order",
      tabHistory: "order history",
      tabAddresses: "addresses",
      tabProfile: "profile",
      activeTitle: "Active order",
      historyTitle: "Order history",
      recentTitle: "Recent orders",
      allHistory: "all history",
      addressesTitle: "Delivery addresses",
      profileTitle: "Profile",
      orderNum: "Order #",
      courier: "courier",
      pickup: "pickup",
      kindDelivery: "Delivery",
      kindPickup: "Pickup",
      kindDinein: "Dine-in",
      dineinDup: (id) => "Order " + id + " is already in your history",
      stepPaid: "paid",
      stepKitchen: "in kitchen",
      stepCooking: "preparing",
      stepCourier: "courier on the way",
      stepDelivered: "delivered",
      stepPickupReady: "ready for pickup",
      stepPicked: "picked up",
      eta: "estimated time",
      courierInfo: "courier",
      courierSub: "Yandex Delivery · express",
      pickupInfo: "pickup point",
      pickupPoint: "Restobar Dubrovsky, Severnaya St, 85",
      addressTo: "delivery address",
      trackFull: "open courier tracking",
      trackPickup: "open order status",
      noActive: "No active orders right now.",
      noHistory: "Your order history is empty.",
      toMenu: "browse menu",
      repeat: "repeat order",
      repeated: "Order added to cart",
      delivered: "delivered",
      pickedUp: "picked up",
      paidVia: "Yandex Pay",
      livePayment: "Payment",
      payPending: "awaiting payment",
      payPaid: "paid",
      payFailed: "payment failed",
      payRefunded: "refunded",
      stNew: "awaiting confirmation",
      stAccepted: "order accepted",
      stCooking: "cooking",
      stCourier: "courier on the way",
      stPickupReady: "ready for pickup",
      stDelivered: "delivered",
      stCanceled: "canceled",
      liveUpdated: "status updates automatically",
      city: "Blagoveshchensk",
      defaultBadge: "default",
      setDefault: "set as default",
      edit: "edit",
      del: "delete",
      addAddr: "+ add address",
      newAddr: "New address",
      editAddr: "Edit address",
      addrLabel: "label",
      addrLabelPh: "Home, Work…",
      addrStreet: "street, building",
      addrStreetPh: "street, building",
      addrFlat: "apartment / office",
      addrFlatPh: "apt. 24",
      addrNote: "courier note",
      addrNotePh: "Intercom, floor",
      addrDefaultChk: "use as default",
      save: "save",
      cancel: "cancel",
      addrRequired: "Please enter street and building",
      defaultHint: "The default address is filled in automatically at delivery checkout.",
      defaultApplied: "Default address applied to checkout",
      noAddr: "No saved addresses yet.",
      home: "Home",
      work: "Work",
      nameLabel: "name",
      phoneField: "phone",
      emailLabel: "email",
      saveProfile: "save",
      saved: "Saved",
      yandexLinked: "Yandex ID linked",
      yandexNotLinked: "Yandex ID not linked",
      linkYandex: "link Yandex ID",
      logout: "sign out",
      termsTitle: "Delivery & Cancellation Terms",
      termsDeliveryLabel: "Delivery",
      termsDeliveryText: "orders under 1 500 ₽ — 500 ₽ (included in the receipt); from 1 500 ₽ — free. Pickup from ul. Severnaya, 85 — free.",
      termsPayLabel: "Payment & receipt",
      termsPayText: "online via Yandex Pay (card or SBP); an electronic 54-FZ receipt is issued automatically.",
      termsCancelLabel: "Cancellation & refund",
      termsCancelText: "if the restaurant cancels the order, or you contact us before cooking starts, the payment is refunded to your card / SBP account shortly. Order questions: ",
      signedViaYandex: "signed in with Yandex ID",
      minShort: "min",
      dinein: "dine-in",
      savedPill: "saved",
      authLoading: "Signing in with Yandex ID…",
      authError: "Could not sign in with Yandex ID. Please try again.",
      signinNote: "Yandex ID sign-in works both dine-in and for delivery. Your orders are kept in your history.",
      pendingNote: "Sign in with Yandex ID and the order you put together in the restaurant will be saved to your history.",
      dineinSaved: (id) => "Order " + id + " saved to history",
      repeatedDinein: "Order added to your table order",
      tableOrder: "table order",
    },
    ch: {
      account: "账户",
      accountAria: "客人个人账户",
      eyebrow: "Dubrovsky 餐厅 · 客人",
      title: "个人账户",
      subGuest: "登录后可查看订单、地址和个人资料",
      subUser: (name) => "欢迎您，" + name,
      close: "关闭",
      signinLead: "登录个人账户 — 订单记录、保存的地址和配送状态，随时查看。",
      yandexBtn: "使用 Yandex ID 登录",
      or: "或",
      phoneLabel: "手机号码",
      phonePlaceholder: "+7 (___) ___-__-__",
      getCode: "获取验证码",
      codeLabel: "短信验证码",
      codeSent: (p) => "验证码已发送至 " + p,
      confirm: "登录",
      changePhone: "更改号码",
      badPhone: "请输入完整的手机号码",
      b1t: "订单状态",
      b1: "实时查看配送与骑手位置",
      b2t: "订单记录",
      b2: "一键重复喜爱的订单",
      b3t: "地址",
      b3: "结算时自动填入保存的地址",
      tabActive: "当前订单",
      tabHistory: "订单记录",
      tabAddresses: "地址",
      tabProfile: "个人资料",
      activeTitle: "当前订单",
      historyTitle: "订单记录",
      recentTitle: "最近订单",
      allHistory: "全部记录",
      addressesTitle: "配送地址",
      profileTitle: "个人资料",
      orderNum: "订单号 ",
      courier: "骑手配送",
      pickup: "到店自取",
      kindDelivery: "外送",
      kindPickup: "自取",
      kindDinein: "堂食",
      dineinDup: (id) => "订单 " + id + " 已保存到订单记录",
      stepPaid: "已支付",
      stepKitchen: "已到后厨",
      stepCooking: "制作中",
      stepCourier: "骑手配送中",
      stepDelivered: "已送达",
      stepPickupReady: "可自取",
      stepPicked: "已取餐",
      eta: "预计时间",
      courierInfo: "骑手",
      courierSub: "Yandex 配送 · 极速",
      pickupInfo: "自取地址",
      pickupPoint: "Dubrovsky 餐厅, Severnaya St, 85",
      addressTo: "配送地址",
      trackFull: "打开骑手追踪",
      trackPickup: "打开订单状态",
      noActive: "目前没有进行中的订单。",
      noHistory: "暂无订单记录。",
      toMenu: "返回菜单",
      repeat: "再来一单",
      repeated: "订单已加入购物车",
      delivered: "已送达",
      pickedUp: "已取餐",
      paidVia: "Yandex Pay",
      livePayment: "支付",
      payPending: "等待支付",
      payPaid: "已支付",
      payFailed: "支付失败",
      payRefunded: "已退款",
      stNew: "等待确认",
      stAccepted: "订单已接受",
      stCooking: "正在制作",
      stCourier: "骑手配送中",
      stPickupReady: "可取餐",
      stDelivered: "已送达",
      stCanceled: "已取消",
      liveUpdated: "状态自动更新",
      city: "布拉戈维申斯克",
      defaultBadge: "默认",
      setDefault: "设为默认",
      edit: "编辑",
      del: "删除",
      addAddr: "+ 添加地址",
      newAddr: "新地址",
      editAddr: "编辑地址",
      addrLabel: "名称",
      addrLabelPh: "家、公司…",
      addrStreet: "街道、门牌号",
      addrStreetPh: "street, building",
      addrFlat: "公寓 / 办公室",
      addrFlatPh: "24",
      addrNote: "给骑手的备注",
      addrNotePh: "门禁、楼层",
      addrDefaultChk: "设为默认地址",
      save: "保存",
      cancel: "取消",
      addrRequired: "请填写街道和门牌号",
      defaultHint: "默认地址会在配送结算时自动填入。",
      defaultApplied: "默认地址已填入结算",
      noAddr: "暂无保存的地址。",
      home: "家",
      work: "公司",
      nameLabel: "姓名",
      phoneField: "电话",
      emailLabel: "邮箱",
      saveProfile: "保存",
      saved: "已保存",
      yandexLinked: "已绑定 Yandex ID",
      yandexNotLinked: "未绑定 Yandex ID",
      linkYandex: "绑定 Yandex ID",
      logout: "退出登录",
      termsTitle: "配送与取消说明",
      termsDeliveryLabel: "配送",
      termsDeliveryText: "订单 1 500 ₽ 以下 — 500 ₽（计入账单）；满 1 500 ₽ 免运费。到店自取（ул. Северная, 85）免费。",
      termsPayLabel: "付款与票据",
      termsPayText: "通过 Yandex Pay 在线支付（银行卡或 SBP），依法（54-ФЗ）自动生成电子收据。",
      termsCancelLabel: "取消与退款",
      termsCancelText: "若餐厅取消订单，或您在开始烹饪前联系我们，款项将尽快退回银行卡 / SBP 账户。订单咨询：",
      signedViaYandex: "通过 Yandex ID 登录",
      minShort: "分钟",
      dinein: "堂食",
      savedPill: "已保存",
      authLoading: "正在通过 Yandex ID 登录…",
      authError: "无法通过 Yandex ID 登录，请重试。",
      signinNote: "堂食和外卖均可使用 Yandex ID 登录，订单会保存在您的订单记录中。",
      pendingNote: "请使用 Yandex ID 登录，您在餐厅点的订单将保存到订单记录中。",
      dineinSaved: (id) => "订单 " + id + " 已保存到订单记录",
      repeatedDinein: "订单已加入堂食订单",
      tableOrder: "堂食订单",
    },
  };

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
    return I18N[l] && I18N[l][key] !== undefined ? I18N[l][key] : I18N.ru[key];
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRub(n) {
    const num = Math.round(Number(n) || 0);
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }

  function resolveAsset(path) {
    if (!path) return "";
    if (/^(https?:|data:|\/)/.test(path)) return path;
    const map = window.DUB_TILDA_FILES || {};
    if (map[path]) return map[path];
    const base = String(window.DUB_MENU_BASE || "").replace(/\/$/, "");
    return (base ? base + "/" : "") + path;
  }

  function dataUrl(rel) {
    const map = window.DUB_TILDA_FILES || {};
    if (map[rel]) return map[rel];
    const base = String(window.DUB_MENU_BASE || "").replace(/\/$/, "");
    return (base ? base + "/" : "") + rel;
  }

  function hhmm(d) {
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function formatDate(iso) {
    const d = new Date(iso || Date.now());
    const l = currentLang();
    const monthsRu = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
    const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    if (l === "en") return monthsEn[d.getMonth()] + " " + d.getDate() + ", " + hhmm(d);
    if (l === "ch") return d.getMonth() + 1 + "月" + d.getDate() + "日 " + hhmm(d);
    return d.getDate() + " " + monthsRu[d.getMonth()] + ", " + hhmm(d);
  }

  const TRANSLIT = { "а": "A", "б": "B", "в": "V", "г": "G", "д": "D", "е": "E", "ё": "E", "ж": "Z", "з": "Z", "и": "I", "й": "Y", "к": "K", "л": "L", "м": "M", "н": "N", "о": "O", "п": "P", "р": "R", "с": "S", "т": "T", "у": "U", "ф": "F", "х": "K", "ц": "T", "ч": "C", "ш": "S", "щ": "S", "ы": "Y", "э": "E", "ю": "Y", "я": "Y" };
  function latinInitial(name) {
    const ch = String(name || "").trim().charAt(0);
    if (currentLang() === "ru") return ch.toUpperCase();
    return (TRANSLIT[ch.toLowerCase()] || ch).toUpperCase();
  }

  function displayPersonName(name) {
    // Real guest names (incl. from Yandex ID) are shown as returned, on RU / EN / CH.
    return name;
  }

  function isDineIn(o) {
    return Boolean(o) && (o.deliveryType === "dinein" || o.channel === "dinein");
  }

  function orderKindLabel(o) {
    if (isDineIn(o)) return t("dinein");
    return o.deliveryType !== "pickup" ? t("courier") : t("pickup");
  }

  // Visible order-type badge: «Доставка» / «Самовывоз» / «В зале» (RU / EN / ZH).
  function orderTypeKey(o) {
    if (isDineIn(o)) return "dinein";
    return o && o.deliveryType === "pickup" ? "pickup" : "delivery";
  }

  function orderTypeLabel(o) {
    const k = orderTypeKey(o);
    return k === "dinein" ? t("kindDinein") : k === "pickup" ? t("kindPickup") : t("kindDelivery");
  }

  function orderTypeBadge(o) {
    return '<span class="acc-type acc-type--' + orderTypeKey(o) + '" data-acc-order-type="' + orderTypeKey(o) + '">' + esc(orderTypeLabel(o)) + "</span>";
  }

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  }

  function digits(s) {
    return String(s || "").replace(/\D/g, "");
  }


  const PHONE_PREFIX = "+7 ";

  function isCorruptedRuPhone(raw) {
    const s = String(raw || "").trim();
    if (!s) return false;
    if (/^\+7\s*\(\s*[78]/.test(s)) return true;
    if (/^\+7\s*[78]/.test(s) && !/^\+7\s*$/.test(s)) return true;
    const d = digits(s);
    return s.indexOf("+7") === 0 && d.length > 1 && d[0] === "7" && (d[1] === "8" || d[1] === "7");
  }

  function ensureProfilePhone(raw, yandexPhoneValue) {
    const s = String(raw || "").trim();
    const fresh = String(yandexPhoneValue || "").trim();
    const freshOk = fresh && !isCorruptedRuPhone(fresh) && digits(fresh).length >= 11;
    if (!s || s === "+7" || s === "+7 " || isCorruptedRuPhone(s)) return freshOk ? formatPhone(fresh) : PHONE_PREFIX;
    if (s.indexOf("+7") === 0) return s;
    return formatPhone(s);
  }

  function formatPhone(raw) {
    let d = digits(raw);
    if (d.startsWith("8")) d = "7" + d.slice(1);
    if (!d.startsWith("7")) d = "7" + d;
    d = d.slice(0, 11);
    const p = d.slice(1);
    let out = "+7";
    if (p.length) out += " (" + p.slice(0, 3);
    if (p.length >= 3) out += ")";
    if (p.length > 3) out += " " + p.slice(3, 6);
    if (p.length > 6) out += "-" + p.slice(6, 8);
    if (p.length > 8) out += "-" + p.slice(8, 10);
    return out;
  }

  /* ---------- Menu data (for names, photos, prices) ---------- */
  const menu = { byId: new Map(), i18n: null, loaded: false };

  function isAlcoholicDish(dish) {
    if (!dish) return false;
    if (dish.section === "kitchen") return false;
    const cat = String(dish.category || "").toUpperCase();
    const grp = String(dish.group || "").toUpperCase();
    if (dish.section === "wine") return !cat.includes("БЕЗАЛКОГОЛЬН");
    if (dish.section === "bar") {
      if (grp === "БЕЗАЛКОГОЛЬНЫЕ НАПИТКИ" || grp === "ГОРЯЧИЕ НАПИТКИ") return false;
      if (cat.includes("БЕЗАЛКОГОЛЬН")) return false;
      return true;
    }
    return false;
  }

  function dishName(id, fallback) {
    const dish = menu.byId.get(id);
    const l = currentLang();
    if (dish && l !== "ru" && menu.i18n?.dishes?.[id]?.[l]?.name) return menu.i18n.dishes[id][l].name;
    return dish ? dish.name : fallback || id;
  }

  function dishPhoto(id, fallback) {
    const dish = menu.byId.get(id);
    return (dish && dish.photo) || fallback || "";
  }

  function dishPrice(id) {
    const dish = menu.byId.get(id);
    if (!dish) return 0;
    return Array.isArray(dish.price) ? Number(dish.price[0]) || 0 : Number(dish.price) || 0;
  }

  /* Одноразово (27.12.2026): удалить демо-адреса «ул. Ленина, 139…», если они попали в сохранённые адреса. */
  (function removeDemoAddressesOnce() {
    const FLAG = "dubrovsky_demo_addr_clean_20261227";
    const isDemo = (a) => {
      const txt = (a && typeof a === "object" ? [a.street, a.flat, a.address].filter(Boolean).join(", ") : String(a || "")).toLowerCase();
      return /(ленина|lenina)\s*,?\s*(st\.?)?\s*,?\s*139/.test(txt);
    };
    try {
      if (localStorage.getItem(FLAG) === "1") return;
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.indexOf("dub-guest-user:") === 0 || k === "dub-guest-account")) keys.push(k);
      }
      for (const k of keys) {
        try {
          const data = JSON.parse(localStorage.getItem(k) || "null");
          if (!data || typeof data !== "object" || !Array.isArray(data.addresses)) continue;
          const kept = data.addresses.filter((a) => !isDemo(a));
          if (kept.length !== data.addresses.length) {
            if (kept.length && !kept.some((a) => a && a.isDefault)) kept[0].isDefault = true;
            data.addresses = kept;
            localStorage.setItem(k, JSON.stringify(data));
          }
        } catch (e) {}
      }
      localStorage.setItem(FLAG, "1");
    } catch (e) {}
  })();

  /* ---------- Account state (per Yandex user) ---------- */
  function defaultUserData() {
    return {
      profile: { name: "", phone: "", email: "", avatar: "", yandexName: "", yandexPhone: "" },
      addresses: [],
      orders: [],
      activeOrder: null,
      seenLastOrderId: null,
    };
  }

  function defaultState() {
    return Object.assign(
      {
        loggedIn: false,
        method: null,
        yandexLinked: false,
        userId: null,
        token: null,
        expiresAt: 0,
        tab: "active",
      },
      defaultUserData()
    );
  }

  function readJson(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "null");
      return raw && typeof raw === "object" ? raw : null;
    } catch {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function userKey(id) {
    return STORAGE_USER_PREFIX + String(id);
  }

  function loadUserData(id) {
    const raw = readJson(userKey(id));
    const data = Object.assign(defaultUserData(), raw || {});
    data.profile = Object.assign({ name: "", phone: "", email: "", avatar: "", yandexName: "", yandexPhone: "" }, data.profile || {});
    data.profile.phone = ensureProfilePhone(data.profile.phone, data.profile.yandexPhone);
    if (!Array.isArray(data.addresses)) data.addresses = [];
    if (!Array.isArray(data.orders)) data.orders = [];
    // Never show legacy demo records
    data.orders = data.orders.filter((o) => o && !o.demo);
    if (data.activeOrder && data.activeOrder.demo) data.activeOrder = null;
    return data;
  }

  function saveUserData(id, data) {
    if (!id) return;
    writeJson(userKey(id), {
      profile: data.profile,
      addresses: data.addresses,
      orders: data.orders,
      activeOrder: data.activeOrder,
      seenLastOrderId: data.seenLastOrderId,
    });
  }

  function loadState() {
    // Drop the old demo account ("Анна", Д-1087 …) entirely.
    try {
      localStorage.removeItem(STORAGE_LEGACY);
    } catch {}
    const st = defaultState();
    const sess = readJson(STORAGE_SESSION);
    if (sess && sess.loggedIn && sess.userId && sess.token && (!sess.expiresAt || sess.expiresAt > Date.now())) {
      st.loggedIn = true;
      st.method = "yandex";
      st.yandexLinked = true;
      st.userId = String(sess.userId);
      st.token = sess.token;
      st.expiresAt = Number(sess.expiresAt) || 0;
      st.tab = sess.tab || "active";
      Object.assign(st, loadUserData(st.userId));
    }
    return st;
  }

  let acc = loadState();

  function saveState() {
    if (acc.loggedIn && acc.userId) {
      writeJson(STORAGE_SESSION, {
        loggedIn: true,
        userId: acc.userId,
        token: acc.token,
        expiresAt: acc.expiresAt,
        tab: acc.tab,
      });
      saveUserData(acc.userId, acc);
    } else {
      try {
        localStorage.removeItem(STORAGE_SESSION);
      } catch {}
    }
  }

  function addrLabelText(a) {
    if (a.label === "home") return t("home");
    if (a.label === "work") return t("work");
    return a.label || "";
  }

  function fullAddress(a) {
    return [a.street, a.flat].filter(Boolean).join(", ");
  }

  function defaultAddress() {
    return acc.addresses.find((a) => a.isDefault) || null;
  }

  /* ---------- UI state ---------- */
  const ui = {
    open: false,
    authBusy: false,
    authError: "",
    phone: "",
    error: "",
    addrForm: null, // null | { id?, label, street, flat, note, isDefault }
    addrError: "",
    profileSaved: false,
  };

  /* ---------- Orders sync: newly placed checkout orders ---------- */
  function readLastOrder() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_LAST_ORDER) || "null");
    } catch {
      return null;
    }
  }

  function isLive(o) {
    return Boolean(o && o.live && o.token);
  }

  function readGuestOrders() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_GUEST_ORDERS) || "[]");
      return Array.isArray(raw) ? raw.filter((x) => x && x.orderId && x.token) : [];
    } catch {
      return [];
    }
  }

  function writeGuestOrders(list) {
    try {
      localStorage.setItem(STORAGE_GUEST_ORDERS, JSON.stringify(list.slice(0, 60)));
    } catch {}
  }

  function readLivePointer() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_LIVE_ORDER) || "null");
      return raw && raw.orderId && raw.token ? { orderId: String(raw.orderId), token: String(raw.token) } : null;
    } catch {
      return null;
    }
  }

  function belongsToCurrentUser(rec) {
    if (!acc.loggedIn || !acc.userId) return false;
    if (rec.yandexId) return String(rec.yandexId) === String(acc.userId);
    if (rec.email && acc.profile && acc.profile.email) return String(rec.email).toLowerCase() === String(acc.profile.email).toLowerCase();
    return false;
  }

  function fromDeviceRecord(rec) {
    return {
      orderId: String(rec.orderId),
      token: String(rec.token),
      live: true,
      number: rec.number || rec.orderId,
      items: Array.isArray(rec.items) ? rec.items : [],
      total: Number(rec.total) || 0,
      subtotal: Number(rec.subtotal) || 0,
      fee: Number(rec.fee) || 0,
      createdAt: rec.createdAt || new Date().toISOString(),
      status: rec.status || "new",
      statusTexts: rec.statusTexts || null,
      paymentStatus: rec.paymentStatus || "pending",
      deliveryType: rec.deliveryType === "pickup" ? "pickup" : "courier",
      address: rec.address || "",
      etaMin: rec.etaMin,
      etaMax: rec.etaMax,
      final: Boolean(rec.final),
      yandexId: rec.yandexId ? String(rec.yandexId) : "",
    };
  }

  function syncPlacedOrders() {
    if (!acc.loggedIn || !acc.userId) return false;
    let changed = false;
    const device = readGuestOrders();

    // Legacy pointer written by the live status card: bind an unowned device order to the
    // Yandex ID that is signed in now (only once; afterwards it belongs to that account).
    const ptr = readLivePointer();
    if (ptr && !device.some((x) => String(x.orderId) === ptr.orderId)) {
      device.unshift({ orderId: ptr.orderId, token: ptr.token, yandexId: String(acc.userId), email: acc.profile.email || "", live: true, status: "new", createdAt: new Date().toISOString() });
      writeGuestOrders(device);
      changed = true;
    } else if (ptr) {
      const rec = device.find((x) => String(x.orderId) === ptr.orderId);
      if (rec && !rec.yandexId) {
        rec.yandexId = String(acc.userId);
        rec.email = rec.email || acc.profile.email || "";
        writeGuestOrders(device);
        changed = true;
      }
    }

    if (!Array.isArray(acc.orders)) acc.orders = [];
    for (const rec of device) {
      if (!belongsToCurrentUser(rec)) continue;
      const id = String(rec.orderId);
      const existing = (acc.activeOrder && String(acc.activeOrder.orderId) === id ? acc.activeOrder : null) || acc.orders.find((o) => String(o.orderId) === id);
      if (existing) {
        if (!existing.token && rec.token) {
          Object.assign(existing, { token: rec.token, live: true });
          changed = true;
        }
        if (!existing.deliveryType && rec.deliveryType) existing.deliveryType = rec.deliveryType;
        if (!existing.address && rec.address) existing.address = rec.address;
        if ((!existing.items || !existing.items.length) && rec.items && rec.items.length) existing.items = rec.items;
        continue;
      }
      acc.orders.unshift(fromDeviceRecord(rec));
      changed = true;
    }

    // Older checkout flow stored the last order in dub-delivery-last-order.
    const last = readLastOrder();
    if (last && last.orderId && acc.seenLastOrderId !== last.orderId) {
      acc.seenLastOrderId = last.orderId;
      const known =
        (acc.activeOrder && acc.activeOrder.orderId === last.orderId) ||
        acc.orders.some((o) => o.orderId === last.orderId) ||
        device.some((x) => String(x.orderId) === String(last.orderId));
      if (!known) {
        acc.orders.unshift(Object.assign({}, last, { status: last.status || "new" }));
      }
      changed = true;
    }
    if (changed) {
      rebalanceOrders();
      saveState();
    }
    return changed;
  }

  function liveFinal(o) {
    return o.status === "delivered" || o.status === "canceled";
  }

  function orderAgeMin(o) {
    return (Date.now() - new Date(o.createdAt || Date.now()).getTime()) / 60000;
  }

  function isCompleted(o) {
    if (!o) return true;
    if (isDineIn(o)) return false;
    if (isLive(o)) return liveFinal(o) || Boolean(o.final);
    if (o.status === "delivered" || o.status === "canceled") return true;
    return orderAgeMin(o) > (Number(o.etaMax) || 45) + 15;
  }

  function allDeliveryOrders() {
    const list = [];
    if (acc.activeOrder && !isDineIn(acc.activeOrder)) list.push(acc.activeOrder);
    for (const o of acc.orders || []) if (o && !isDineIn(o)) list.push(o);
    const seen = new Set();
    return list
      .filter((o) => {
        if (seen.has(o.orderId)) return false;
        seen.add(o.orderId);
        return true;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  // activeOrder = newest delivery order still in progress; everything else lives in orders.
  function rebalanceOrders() {
    const dineInActive = acc.activeOrder && isDineIn(acc.activeOrder) ? acc.activeOrder : null;
    const delivery = allDeliveryOrders();
    const current = delivery.find((o) => !isCompleted(o)) || null;
    acc.orders = (acc.orders || []).filter((o) => o && isDineIn(o));
    for (const o of delivery) if (o !== current) acc.orders.push(o);
    if (current && dineInActive && !acc.orders.some((o) => o.orderId === dineInActive.orderId)) acc.orders.push(dineInActive);
    acc.activeOrder = current || dineInActive;
  }

  function activeOrder() {
    if (!acc.loggedIn) return null;
    if (acc.activeOrder && isDineIn(acc.activeOrder)) return acc.activeOrder;
    if (acc.activeOrder && !isCompleted(acc.activeOrder)) return acc.activeOrder;
    return null;
  }

  function historyOrders() {
    if (!acc.loggedIn) return [];
    const list = (acc.orders || []).slice();
    if (acc.activeOrder) list.unshift(acc.activeOrder);
    const seen = new Set();
    return list
      .filter((o) => {
        if (!o || seen.has(o.orderId)) return false;
        seen.add(o.orderId);
        return true;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function orderStage(o) {
    // 0 paid, 1 kitchen, 2 cooking, 3 courier/ready, 4 done
    if (isLive(o)) {
      const map = { new: 0, accepted: 1, cooking: 2, courier: 3, delivered: 4, canceled: 4 };
      return map[o.status] != null ? map[o.status] : 0;
    }
    const age = orderAgeMin(o);
    if (isCompleted(o)) return 4;
    if (age < 1) return 0;
    if (age < 4) return 1;
    if (age < 15) return 2;
    return 3;
  }

  function liveStatusLabel(o) {
    const l = currentLang();
    if (o.statusTexts && o.statusTexts[l]) return o.statusTexts[l];
    const pickup = o.deliveryType === "pickup";
    const key = {
      new: "stNew",
      accepted: "stAccepted",
      cooking: "stCooking",
      courier: pickup ? "stPickupReady" : "stCourier",
      delivered: "stDelivered",
      canceled: "stCanceled",
    }[o.status];
    return key ? t(key) : String(o.status || "");
  }

  function paymentLabel(o) {
    const key = { pending: "payPending", paid: "payPaid", failed: "payFailed", refunded: "payRefunded" }[o.paymentStatus || "pending"];
    return key ? t(key) : String(o.paymentStatus || "");
  }

  /* API host: same origin first; if dubrest.ru still resolves to the old Tilda (HTML 404 / network error),
     fall back to https://www.dubrest.ru (always our VPS, CORS allowed). Shared with delivery.js via window.DUB_API_ROUTE. */
  const ACC_API_FALLBACK = "https://www.dubrest.ru";
  const accApiRoute = (window.DUB_API_ROUTE = window.DUB_API_ROUTE || { base: "" });
  async function accApiFetch(path) {
    if (!accApiRoute.base) {
      let res = null;
      try {
        res = await fetch(path, { cache: "no-store", credentials: "same-origin" });
      } catch (e) {
        res = null;
      }
      if (res) {
        const ct = String(res.headers.get("content-type") || "").toLowerCase();
        const htmlErr = [404, 403, 502, 503, 504].indexOf(res.status) !== -1 && ct.indexOf("application/json") === -1;
        if (!htmlErr) return res;
      }
      // Already on the fallback host: a second request to the same origin would only repeat the failure.
      if (location.origin === ACC_API_FALLBACK) {
        if (res) return res;
        throw new TypeError("Failed to fetch");
      }
      accApiRoute.base = ACC_API_FALLBACK;
    }
    return await fetch(accApiRoute.base + path, { cache: "no-store", credentials: "omit" });
  }

  /* ---------- Live status sync: GET /api/public/orders/:id?t=… ---------- */
  let liveSyncBusy = false;
  async function syncLiveStatuses() {
    if (!acc.loggedIn || liveSyncBusy) return false;
    const targets = historyOrders().filter((o) => isLive(o) && !(liveFinal(o) && o.final));
    if (!targets.length) return false;
    liveSyncBusy = true;
    let changed = false;
    try {
      for (const o of targets.slice(0, 20)) {
        try {
          const res = await accApiFetch("/api/public/orders/" + encodeURIComponent(o.orderId) + "?t=" + encodeURIComponent(o.token));
          let gone404 = false;
          if (res.status === 404) {
            // Only the API's own JSON 404 means the order is gone; the proxy sometimes returns an HTML 404.
            try {
              const ej = await res.clone().json();
              gone404 = Boolean(ej && typeof ej === "object" && ej.error);
            } catch (e) { gone404 = false; }
          }
          if (gone404) {
            // Order no longer exists on the server (e.g. test orders were deleted): drop the local copy.
            const gone = String(o.orderId);
            acc.orders = (acc.orders || []).filter((x) => String(x.orderId) !== gone);
            if (acc.activeOrder && String(acc.activeOrder.orderId) === gone) acc.activeOrder = null;
            const rest = readGuestOrders().filter((x) => String(x.orderId) !== gone);
            writeGuestOrders(rest);
            const ptr = readLivePointer();
            if (ptr && ptr.orderId === gone) {
              try { localStorage.removeItem(STORAGE_LIVE_ORDER); } catch {}
            }
            changed = true;
            continue;
          }
          if (!res.ok) continue;
          const d = await res.json();
          if (!d || !d.orderId) continue;
          const before = JSON.stringify([o.status, o.paymentStatus, o.total, (o.items || []).length, o.final]);
          o.status = d.status || o.status;
          o.statusTexts = d.statusTexts || o.statusTexts || null;
          o.paymentStatus = d.paymentStatus || o.paymentStatus;
          if (d.fulfillment) o.deliveryType = d.fulfillment === "pickup" ? "pickup" : "courier";
          if (Array.isArray(d.items) && d.items.length) {
            o.items = d.items.map((it) => {
              const prev = (o.items || []).find((x) => x.id === it.id) || {};
              return Object.assign({}, prev, it);
            });
          }
          if (d.total != null) o.total = d.total;
          if (d.createdAt) o.createdAt = d.createdAt;
          if (d.number) o.number = d.number;
          o.final = Boolean(d.final);
          if (d.etaMin != null) o.etaMin = d.etaMin;
          if (d.etaMax != null) o.etaMax = d.etaMax;
          if (JSON.stringify([o.status, o.paymentStatus, o.total, (o.items || []).length, o.final]) !== before) changed = true;
        } catch {}
      }
    } finally {
      liveSyncBusy = false;
    }
    if (changed) {
      rebalanceOrders();
      saveState();
      refreshDelivery();
    }
    return changed;
  }

  function refreshLiveOrders() {
    const merged = syncPlacedOrders();
    return syncLiveStatuses().then((changed) => {
      if ((merged || changed) && ui.open) render();
      else if (merged) refreshDelivery();
      return merged || changed;
    });
  }

  /* ---------- Header button ---------- */
  window.DUBROVSKY_ACCOUNT_BUTTON = function () {
    const logged = acc.loggedIn;
    const initial = logged && acc.profile.name ? esc(latinInitial(acc.profile.name)) : "";
    const avatar = logged && acc.profile.avatar ? acc.profile.avatar : "";
    const hasActive = logged && Boolean(activeOrder());
    const face = avatar
      ? '<span class="dlv-account__avatar dlv-account__avatar--photo"><img src="' + esc(avatar) + '" alt="" referrerpolicy="no-referrer"></span>'
      : initial
        ? '<span class="dlv-account__avatar">' + initial + "</span>"
        : USER_ICON;
    return (
      '<button type="button" class="dlv-account' + (logged ? " is--logged" : "") + (hasActive ? " is--active-order" : "") + '" data-acc-open aria-label="' + esc(t("accountAria")) + '" title="' + esc(t("accountAria")) + '">' +
      face +
      '<span class="dlv-account__label">' + esc(t("account")) + "</span>" +
      "</button>"
    );
  };

  function refreshDelivery() {
    const d = window.DUBROVSKY_DELIVERY;
    if (d && typeof d.refresh === "function") d.refresh();
  }

  /* ---------- Rendering ---------- */
  function ensureOverlay() {
    let ov = document.getElementById("acc-overlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "acc-overlay";
      ov.className = "acc-overlay";
      ov.hidden = true;
      document.body.appendChild(ov);
    }
    let toast = document.getElementById("acc-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "acc-toast";
      toast.className = "acc-toast";
      toast.hidden = true;
      toast.setAttribute("role", "status");
      document.body.appendChild(toast);
    }
    return ov;
  }

  let toastTimer = null;
  function showToast(text) {
    const el = document.getElementById("acc-toast");
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  function renderSignin() {
    const pending = readPendingDineIn().length > 0;
    return (
      '<div class="acc-signin">' +
      '<p class="acc-signin__lead">' + esc(t("signinLead")) + "</p>" +
      (pending ? '<p class="acc-signin__pending">' + esc(t("pendingNote")) + "</p>" : "") +
      (ui.authError ? '<p class="acc-error">' + esc(ui.authError) + "</p>" : "") +
      '<button type="button" class="acc-yandex-btn" data-acc-yandex data-acc-oauth="yandex-id"' + (ui.authBusy ? " disabled" : "") + '><span class="acc-ya__mark">Я</span><span>' + esc(ui.authBusy ? t("authLoading") : t("yandexBtn")) + "</span></button>" +
      '<p class="acc-signin__note">' + esc(t("signinNote")) + "</p>" +
      '<div class="acc-benefits">' +
      "<div class=\"acc-benefit\"><b>" + esc(t("b1t")) + "</b>" + esc(t("b1")) + "</div>" +
      "<div class=\"acc-benefit\"><b>" + esc(t("b2t")) + "</b>" + esc(t("b2")) + "</div>" +
      "<div class=\"acc-benefit\"><b>" + esc(t("b3t")) + "</b>" + esc(t("b3")) + "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function itemsHtml(o) {
    return (
      '<div class="acc-items">' +
      (o.items || [])
        .map((it) => {
          const photo = dishPhoto(it.id, it.photo);
          return (
            '<div class="acc-item">' +
            '<div class="acc-item__thumb">' + (photo ? '<img src="' + esc(resolveAsset(photo)) + '" alt="">' : "") + "</div>" +
            '<div class="acc-item__name">' + esc(dishName(it.id, it.name)) + "</div>" +
            '<div class="acc-item__qty">× ' + it.qty + "</div>" +
            '<div class="acc-item__price">' + esc(formatRub(it.lineTotal)) + "</div>" +
            "</div>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function dineInActiveCardHtml(o) {
    return (
      '<div class="acc-card acc-card--active acc-card--dinein" data-acc-active-order="' + esc(o.orderId) + '">' +
      '<div class="acc-card__type">' + orderTypeBadge(o) + "</div>" +
      '<div class="acc-card__top">' +
      "<div>" +
      '<div class="acc-order-id">' + esc(t("orderNum")) + esc(o.orderId) + "</div>" +
      '<div class="acc-order-date">' + esc(formatDate(o.createdAt)) + " · " + esc(t("dinein")) + " · " + esc(t("tableOrder")) + "</div>" +
      "</div>" +
      '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">' +
      '<div class="acc-order-total">' + esc(formatRub(o.total)) + "</div>" +
      '<span class="acc-pill acc-pill--muted">' + esc(t("savedPill")) + "</span>" +
      "</div>" +
      "</div>" +
      itemsHtml(o) +
      '<div class="acc-actions">' +
      '<button type="button" class="acc-btn acc-btn--ghost" data-acc-repeat="' + esc(o.orderId) + '">' + esc(t("repeat")) + "</button>" +
      "</div>" +
      "</div>"
    );
  }

  function activeCardHtml(o) {
    if (isDineIn(o)) return dineInActiveCardHtml(o);
    const isCourier = o.deliveryType !== "pickup";
    const liveOrder = isLive(o);
    const canceled = liveOrder && o.status === "canceled";
    const stage = orderStage(o);
    const created = new Date(o.createdAt || Date.now());
    const steps = [
      t("stepPaid"),
      t("stepKitchen"),
      t("stepCooking"),
      isCourier ? t("stepCourier") : t("stepPickupReady"),
    ];
    const offsets = [0, 1, 4, Math.max(10, (Number(o.etaMin) || 35) - 15)];
    const liveSteps = [t("stNew"), t("stAccepted"), t("stCooking"), isCourier ? t("stCourier") : t("stPickupReady"), isCourier ? t("stDelivered") : t("stepPicked")];
    const track = canceled
      ? ""
      : '<ol class="acc-track">' +
        (liveOrder ? liveSteps : steps)
          .map((name, i) => {
            const done = liveOrder ? i < stage || (stage === 4 && i <= 4) : i < stage;
            const cls = done ? " is--done" : i === stage ? " is--current" : "";
            const time = liveOrder ? "" : i <= stage ? hhmm(new Date(created.getTime() + offsets[i] * 60000)) : "";
            return '<li class="acc-track__step' + cls + '"><span class="acc-track__dot"></span><span>' + esc(name) + '</span><span class="acc-track__time">' + esc(time) + "</span></li>";
          })
          .join("") +
        "</ol>";
    const liveHead = liveOrder
      ? '<div class="acc-live-status' + (canceled ? " is--canceled" : "") + '" data-acc-live-status="' + esc(o.status) + '">' +
        '<span class="acc-live-status__dot" aria-hidden="true"></span><span class="acc-live-status__text">' + esc(liveStatusLabel(o)) + "</span>" +
        '<span class="acc-live-status__pay">' + esc(t("livePayment")) + ": " + esc(paymentLabel(o)) + "</span>" +
        "</div>"
      : "";
    const etaStart = new Date(created.getTime() + (Number(o.etaMin) || 35) * 60000);
    const etaEnd = new Date(created.getTime() + (Number(o.etaMax) || 45) * 60000);
    const courierBlock = isCourier
      ? '<div><span class="acc-label">' + esc(t("courierInfo")) + "</span>" +
        '<div class="acc-courier"><div class="acc-courier__sub"><span class="acc-ya"><span class="acc-ya__mark" style="width:16px;height:16px;font-size:10px">Я</span>' + esc(t("courierSub")) + "</span></div></div></div>"
      : '<div><span class="acc-label">' + esc(t("pickupInfo")) + '</span><div class="acc-meta-val">' + esc(t("pickupPoint")) + "</div></div>";

    return (
      '<div class="acc-card acc-card--active" data-acc-active-order="' + esc(o.orderId) + '">' +
      '<div class="acc-card__type">' + orderTypeBadge(o) + "</div>" +
      '<div class="acc-card__top">' +
      "<div>" +
      '<div class="acc-order-id">' + esc(t("orderNum")) + esc(o.number || o.orderId) + "</div>" +
      '<div class="acc-order-date">' + esc(formatDate(o.createdAt)) + " · " + esc(isCourier ? t("courier") : t("pickup")) + " · " + esc(liveOrder ? paymentLabel(o) : t("paidVia")) + "</div>" +
      "</div>" +
      '<div class="acc-order-total">' + esc(formatRub(o.total)) + "</div>" +
      "</div>" +
      liveHead +
      track +
      '<div class="acc-meta-grid">' +
      '<div><span class="acc-label">' + esc(t("eta")) + '</span><div class="acc-eta">' + esc(hhmm(etaStart)) + "–" + esc(hhmm(etaEnd)) + "</div>" +
      (isCourier && o.address ? '<div style="margin-top:10px"><span class="acc-label">' + esc(t("addressTo")) + '</span><div class="acc-meta-val">' + esc(t("city")) + ", " + esc(o.address) + "</div></div>" : "") +
      "</div>" +
      courierBlock +
      "</div>" +
      itemsHtml(o) +
      '<div class="acc-actions">' +
      '<button type="button" class="acc-btn" data-acc-track="' + esc(o.orderId) + '">' + PIN_ICON + " " + esc(isCourier ? t("trackFull") : t("trackPickup")) + "</button>" +
      "</div>" +
      "</div>"
    );
  }

  function historyCardHtml(o) {
    const dinein = isDineIn(o);
    const isCourier = !dinein && o.deliveryType !== "pickup";
    const names = (o.items || []).map((it) => dishName(it.id, it.name) + (it.qty > 1 ? " × " + it.qty : "")).join(" · ");
    const where = dinein ? t("pickupPoint") : isCourier ? t("city") + (o.address ? ", " + o.address : "") : t("pickupPoint");
    let pill = dinein ? t("savedPill") : isCourier ? t("delivered") : t("pickedUp");
    let pillCls = " acc-pill--muted";
    if (!dinein && isLive(o)) {
      pill = liveStatusLabel(o);
      pillCls = isCompleted(o) ? " acc-pill--muted" : " acc-pill--live";
    } else if (!dinein && o.status && !isCompleted(o)) {
      pill = liveStatusLabel(o);
      pillCls = " acc-pill--live";
    }
    const payLine = !dinein && isLive(o) ? " · " + t("livePayment") + ": " + paymentLabel(o) : "";
    return (
      '<div class="acc-card" data-acc-history-order="' + esc(o.orderId) + '">' +
      '<div class="acc-card__type">' + orderTypeBadge(o) + "</div>" +
      '<div class="acc-card__top">' +
      "<div>" +
      '<div class="acc-order-id">' + esc(t("orderNum")) + esc(o.number || o.orderId) + "</div>" +
      '<div class="acc-order-date">' + esc(formatDate(o.createdAt)) + " · " + esc(orderKindLabel(o)) + esc(payLine) + "</div>" +
      "</div>" +
      '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">' +
      '<div class="acc-order-total" style="font-size:22px">' + esc(formatRub(o.total)) + "</div>" +
      '<span class="acc-pill' + pillCls + '">' + esc(pill) + "</span>" +
      "</div>" +
      "</div>" +
      '<div class="acc-hist__items">' + esc(names) + "</div>" +
      '<div class="acc-hist__foot">' +
      '<span class="acc-hist__addr">' + esc(where) + "</span>" +
      '<button type="button" class="acc-btn acc-btn--ghost acc-btn--sm" data-acc-repeat="' + esc(o.orderId) + '">' + esc(t("repeat")) + "</button>" +
      "</div>" +
      "</div>"
    );
  }

  function emptyHtml(text) {
    return (
      '<div class="acc-empty"><span class="acc-muted">' + esc(text) + "</span>" +
      '<button type="button" class="acc-btn acc-btn--ghost acc-btn--sm" data-acc-to-menu>' + esc(t("toMenu")) + "</button></div>"
    );
  }

  function renderActiveTab() {
    const a = activeOrder();
    const hist = historyOrders().slice(0, 3);
    return (
      '<section class="acc-sec">' +
      '<div class="acc-sec__head"><h3 class="acc-h">' + esc(t("activeTitle")) + "</h3>" +
      (a ? '<span class="acc-pill">' + esc(orderTypeLabel(a)) + "</span>" : "") +
      "</div>" +
      (a ? activeCardHtml(a) : emptyHtml(t("noActive"))) +
      "</section>" +
      '<section class="acc-sec">' +
      '<div class="acc-sec__head"><h3 class="acc-h">' + esc(t("recentTitle")) + "</h3>" +
      (hist.length ? '<button type="button" class="acc-link" data-acc-tab="history">' + esc(t("allHistory")) + "</button>" : "") +
      "</div>" +
      (hist.length ? hist.map(historyCardHtml).join("") : emptyHtml(t("noHistory"))) +
      "</section>"
    );
  }

  function renderHistoryTab() {
    const hist = historyOrders();
    return (
      '<section class="acc-sec">' +
      '<div class="acc-sec__head"><h3 class="acc-h">' + esc(t("historyTitle")) + '</h3><span class="acc-muted">' + hist.length + "</span></div>" +
      (hist.length ? hist.map(historyCardHtml).join("") : emptyHtml(t("noHistory"))) +
      "</section>"
    );
  }

  function addrFormHtml() {
    const f = ui.addrForm;
    if (!f) return "";
    return (
      '<div class="acc-form" data-acc-addr-form>' +
      '<div class="acc-field--full"><h3 class="acc-h" style="font-size:22px">' + esc(f.id ? t("editAddr") : t("newAddr")) + "</h3></div>" +
      '<div class="acc-field"><label class="acc-label" for="acc-addr-label">' + esc(t("addrLabel")) + '</label><input id="acc-addr-label" class="acc-input" type="text" data-acc-addr-field="label" value="' + esc(f.labelText) + '" placeholder="' + esc(t("addrLabelPh")) + '"></div>' +
      '<div class="acc-field"><label class="acc-label" for="acc-addr-flat">' + esc(t("addrFlat")) + '</label><input id="acc-addr-flat" class="acc-input" type="text" data-acc-addr-field="flat" value="' + esc(f.flat) + '" placeholder="' + esc(t("addrFlatPh")) + '"></div>' +
      '<div class="acc-field acc-field--full"><label class="acc-label" for="acc-addr-street">' + esc(t("addrStreet")) + " · " + esc(t("city")) + '</label><input id="acc-addr-street" class="acc-input" type="text" data-acc-addr-field="street" value="' + esc(f.street) + '" placeholder="' + esc(t("addrStreetPh")) + '"></div>' +
      '<div class="acc-field acc-field--full"><label class="acc-label" for="acc-addr-note">' + esc(t("addrNote")) + '</label><input id="acc-addr-note" class="acc-input" type="text" data-acc-addr-field="note" value="' + esc(f.note) + '" placeholder="' + esc(t("addrNotePh")) + '"></div>' +
      '<div class="acc-field--full"><label class="acc-check"><input type="checkbox" data-acc-addr-field="isDefault"' + (f.isDefault ? " checked" : "") + "> " + esc(t("addrDefaultChk")) + "</label></div>" +
      (ui.addrError ? '<p class="acc-error acc-field--full">' + esc(ui.addrError) + "</p>" : "") +
      '<div class="acc-form__actions"><button type="button" class="acc-btn" data-acc-addr-save>' + esc(t("save")) + '</button><button type="button" class="acc-btn acc-btn--ghost" data-acc-addr-cancel>' + esc(t("cancel")) + "</button></div>" +
      "</div>"
    );
  }

  function renderAddressesTab() {
    const list = acc.addresses
      .map((a) => {
        return (
          '<div class="acc-card" data-acc-addr="' + esc(a.id) + '">' +
          '<div class="acc-addr">' +
          '<button type="button" class="acc-addr__radio' + (a.isDefault ? " is--default" : "") + '" data-acc-addr-default="' + esc(a.id) + '" aria-label="' + esc(t("setDefault")) + '" aria-pressed="' + Boolean(a.isDefault) + '"></button>' +
          '<div class="acc-addr__main">' +
          '<div class="acc-addr__title"><span>' + esc(addrLabelText(a) || t("addressesTitle")) + "</span>" + (a.isDefault ? '<span class="acc-pill">' + esc(t("defaultBadge")) + "</span>" : "") + "</div>" +
          '<div class="acc-addr__line">' + esc(t("city")) + ", " + esc(fullAddress(a)) + "</div>" +
          (a.note ? '<div class="acc-addr__note">' + esc(a.note) + "</div>" : "") +
          '<div class="acc-addr__btns">' +
          (!a.isDefault ? '<button type="button" class="acc-btn acc-btn--ghost acc-btn--sm" data-acc-addr-default="' + esc(a.id) + '">' + esc(t("setDefault")) + "</button>" : "") +
          '<button type="button" class="acc-btn acc-btn--ghost acc-btn--sm" data-acc-addr-edit="' + esc(a.id) + '">' + esc(t("edit")) + "</button>" +
          '<button type="button" class="acc-btn acc-btn--danger acc-btn--sm" data-acc-addr-delete="' + esc(a.id) + '">' + esc(t("del")) + "</button>" +
          "</div>" +
          "</div>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
    return (
      '<section class="acc-sec">' +
      '<div class="acc-sec__head"><h3 class="acc-h">' + esc(t("addressesTitle")) + "</h3>" +
      (!ui.addrForm ? '<button type="button" class="acc-btn acc-btn--ghost acc-btn--sm" data-acc-addr-add>' + esc(t("addAddr")) + "</button>" : "") +
      "</div>" +
      '<p class="acc-muted" style="margin:-6px 0 14px">' + esc(t("defaultHint")) + "</p>" +
      (acc.addresses.length ? list : emptyHtml(t("noAddr"))) +
      addrFormHtml() +
      "</section>"
    );
  }

  function renderProfileTab() {
    const p = acc.profile;
    const initial = latinInitial(p.name || "D");
    const avatarHtml = p.avatar
      ? '<span class="acc-profile-avatar acc-profile-avatar--photo"><img src="' + esc(p.avatar) + '" alt="" referrerpolicy="no-referrer"></span>'
      : '<span class="acc-profile-avatar">' + esc(initial) + "</span>";
    return (
      '<section class="acc-sec">' +
      '<div class="acc-sec__head"><h3 class="acc-h">' + esc(t("profileTitle")) + "</h3></div>" +
      '<div class="acc-profile-head">' +
      avatarHtml +
      "<div>" +
      '<div class="acc-profile-name">' + esc(displayPersonName(p.name) || "—") + "</div>" +
      '<span class="acc-badge"><span class="acc-ya__mark">Я</span>' + esc(t("yandexLinked")) + "</span>" +
      '<div class="acc-order-date">' + esc(t("signedViaYandex")) + "</div>" +
      "</div>" +
      "</div>" +
      '<div class="acc-profile-form">' +
      '<div class="acc-field acc-field--full"><label class="acc-label" for="acc-prof-name">' + esc(t("nameLabel")) + '</label><input id="acc-prof-name" class="acc-input" type="text" data-acc-prof="name" value="' + esc(p.name) + '"></div>' +
      '<div class="acc-field"><label class="acc-label" for="acc-prof-phone">' + esc(t("phoneField")) + '</label><input id="acc-prof-phone" class="acc-input" type="tel" data-acc-prof="phone" value="' + esc(ensureProfilePhone(p.phone, p.yandexPhone)) + '"></div>' +
      '<div class="acc-field"><label class="acc-label" for="acc-prof-email">' + esc(t("emailLabel")) + '</label><input id="acc-prof-email" class="acc-input" type="email" data-acc-prof="email" value="' + esc(p.email) + '"></div>' +
      "</div>" +
      '<div class="acc-actions">' +
      '<button type="button" class="acc-btn" data-acc-prof-save>' + esc(t("saveProfile")) + "</button>" +
      (ui.profileSaved ? '<span class="acc-saved" style="align-self:center">' + esc(t("saved")) + "</span>" : "") +
      "</div>" +
      "</section>" +
      '<section class="acc-sec">' +
      '<button type="button" class="acc-btn acc-btn--danger" data-acc-logout>' + esc(t("logout")) + "</button>" +
      "</section>" +
      renderGuestTerms()
    );
  }

  function renderGuestTerms() {
    const phone = "+7 (4162) 36-66-66";
    const rows = [
      [t("termsDeliveryLabel"), esc(t("termsDeliveryText"))],
      [t("termsPayLabel"), esc(t("termsPayText"))],
      [t("termsCancelLabel"), esc(t("termsCancelText")) + '<a class="acc-terms__phone" href="tel:+74162366666">' + phone + "</a>"],
    ];
    return (
      '<section class="acc-sec acc-terms" aria-label="' + esc(t("termsTitle")) + '">' +
      '<h3 class="acc-terms__title">' + esc(t("termsTitle")) + "</h3>" +
      '<ul class="acc-terms__list">' +
      rows.map(([label, text]) => '<li class="acc-terms__item"><span class="acc-terms__label">' + esc(label) + "</span> " + text + "</li>").join("") +
      "</ul>" +
      "</section>"
    );
  }

  function rebalanceIfLogged() {
    if (acc.loggedIn) rebalanceOrders();
  }

  function render() {
    const ov = ensureOverlay();
    if (!ui.open) {
      ov.hidden = true;
      document.body.classList.remove("is--acc-open");
      return;
    }
    syncPlacedOrders();
    rebalanceIfLogged();
    const logged = acc.loggedIn;
    const tabs = [
      ["active", t("tabActive")],
      ["history", t("tabHistory")],
      ["addresses", t("tabAddresses")],
      ["profile", t("tabProfile")],
    ];
    let body;
    if (!logged) body = renderSignin();
    else if (acc.tab === "history") body = renderHistoryTab();
    else if (acc.tab === "addresses") body = renderAddressesTab();
    else if (acc.tab === "profile") body = renderProfileTab();
    else body = renderActiveTab();

    const scrollTop = ov.querySelector(".acc-body")?.scrollTop || 0;
    const panel = ov.querySelector(".acc-panel");
    // Panel already on screen: update it in place. Rebuilding the overlay with innerHTML
    // recreates .acc-panel and restarts its slide-in / slide-up animation, which made the
    // whole cabinet jump on every tab switch (and on the 5 s live-status refresh).
    if (panel && !ov.hidden) {
      const sub = panel.querySelector(".acc-sub");
      if (sub) sub.textContent = logged ? t("subUser")(displayPersonName(acc.profile.name || "")) : t("subGuest");
      const actions = panel.querySelector(".acc-bar__actions");
      if (actions) {
        const logoutBtn = actions.querySelector("[data-acc-logout]");
        if (logged && !logoutBtn) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "acc-logout";
          b.setAttribute("data-acc-logout", "");
          b.textContent = t("logout");
          actions.insertBefore(b, actions.firstChild);
        } else if (!logged && logoutBtn) {
          logoutBtn.remove();
        } else if (logoutBtn) {
          logoutBtn.textContent = t("logout");
        }
      }
      let tabsEl = panel.querySelector(".acc-tabs");
      const bodyEl0 = panel.querySelector(".acc-body");
      if (logged && !tabsEl && bodyEl0) {
        tabsEl = document.createElement("div");
        tabsEl.className = "acc-tabs";
        tabsEl.setAttribute("role", "tablist");
        panel.insertBefore(tabsEl, bodyEl0);
      } else if (!logged && tabsEl) {
        tabsEl.remove();
        tabsEl = null;
      }
      if (tabsEl) {
        const existing = [...tabsEl.querySelectorAll(".acc-tab")];
        const same = existing.length === tabs.length && existing.every((b, i) => b.dataset.accTab === tabs[i][0]);
        if (!same) {
          tabsEl.innerHTML = tabs
            .map(([id, label]) => '<button type="button" role="tab" class="acc-tab" data-acc-tab="' + id + '">' + esc(label) + "</button>")
            .join("");
        }
        tabsEl.querySelectorAll(".acc-tab").forEach((b, i) => {
          const on = b.dataset.accTab === acc.tab;
          b.classList.toggle("is--active", on);
          b.setAttribute("aria-selected", String(on));
          if (tabs[i] && b.textContent !== tabs[i][1]) b.textContent = tabs[i][1];
        });
      }
      if (bodyEl0 && bodyEl0.innerHTML !== body) {
        bodyEl0.innerHTML = body;
        if (ui.tabSwap) {
          bodyEl0.classList.remove("is--tab-swap");
          void bodyEl0.offsetWidth;
          bodyEl0.classList.add("is--tab-swap");
        }
      }
      if (bodyEl0) bodyEl0.scrollTop = scrollTop;
      ui.tabSwap = false;
      document.body.classList.add("is--acc-open");
      return;
    }
    ui.tabSwap = false;
    ov.innerHTML =
      '<div class="acc-dim" data-acc-close></div>' +
      '<aside class="acc-panel" role="dialog" aria-modal="true" aria-label="' + esc(t("title")) + '">' +
      '<div class="acc-panel__handle" aria-hidden="true"></div>' +
      '<div class="acc-bar"><div>' +
      '<div class="acc-eyebrow">' + esc(t("eyebrow")) + "</div>" +
      '<h2 class="acc-title">' + esc(t("title")) + "</h2>" +
      '<p class="acc-sub">' + esc(logged ? t("subUser")(displayPersonName(acc.profile.name || "")) : t("subGuest")) + "</p>" +
      "</div>" +
      '<div class="acc-bar__actions">' +
      (logged ? '<button type="button" class="acc-logout" data-acc-logout>' + esc(t("logout")) + "</button>" : "") +
      '<button type="button" class="acc-close" data-acc-close>' + esc(t("close")) + "</button>" +
      "</div>" +
      "</div>" +
      (logged
        ? '<div class="acc-tabs" role="tablist">' +
          tabs
            .map(([id, label]) => '<button type="button" role="tab" class="acc-tab' + (acc.tab === id ? " is--active" : "") + '" data-acc-tab="' + id + '" aria-selected="' + (acc.tab === id) + '">' + esc(label) + "</button>")
            .join("") +
          "</div>"
        : "") +
      '<div class="acc-body">' + body + "</div>" +
      "</aside>";
    ov.hidden = false;
    document.body.classList.add("is--acc-open");
    const bodyEl = ov.querySelector(".acc-body");
    if (bodyEl) bodyEl.scrollTop = scrollTop;
  }

  /* ---------- Actions ---------- */
  function openAccount(tab) {
    ui.open = true;
    if (acc.loggedIn) refreshLiveOrders();
    ui.error = "";
    if (tab) acc.tab = tab;
    // Close delivery drawer/status if open so panels don't stack
    const d = window.DUBROVSKY_DELIVERY;
    if (d && typeof d.closeCheckout === "function") d.closeCheckout();
    const st = document.getElementById("dlv-status-overlay");
    if (st && !st.hidden) {
      const closer = st.querySelector("[data-dlv-close-status]");
      if (closer) closer.click();
    }
    render();
  }

  function closeAccount() {
    ui.open = false;
    ui.addrForm = null;
    render();
  }

  function applyDefaultAddressToCheckout(notify) {
    const a = defaultAddress();
    const d = window.DUBROVSKY_DELIVERY;
    if (!a || !d || typeof d.setAddress !== "function") return;
    d.setAddress(fullAddress(a));
    if (notify) showToast(t("defaultApplied"));
  }

  /* ---------- Yandex ID OAuth (implicit flow) ---------- */
  function ssGet(k) {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  }
  function ssSet(k, v) {
    try {
      sessionStorage.setItem(k, v);
    } catch {}
  }
  function ssDel(k) {
    try {
      sessionStorage.removeItem(k);
    } catch {}
  }

  // Safety net: if the OAuth hash is still in the URL (menu.js not updated), capture it here.
  function captureOAuthHashFallback() {
    const h = String(location.hash || "");
    if (!/^#(.*&)?(access_token|error)=/.test(h)) return;
    const params = new URLSearchParams(h.slice(1));
    const token = params.get("access_token");
    if (token) {
      ssSet(SS_TOKEN, JSON.stringify({ access_token: token, expires_in: Number(params.get("expires_in")) || 0, at: Date.now() }));
    } else if (params.get("error")) {
      ssSet(SS_ERROR, params.get("error"));
    }
    let back = ssGet(SS_RETURN) || "";
    if (!/^#\//.test(back)) back = "";
    history.replaceState(null, "", location.pathname + location.search + back);
  }
  captureOAuthHashFallback();

  function startYandexLogin(opts) {
    const fromCheckout = Boolean(opts && opts.checkout);
    const h = String(location.hash || "");
    ssSet(SS_RETURN, h.startsWith("#/") ? h : "");
    if (fromCheckout) {
      ssSet(SS_CHECKOUT_RETURN, "1");
      ssDel(SS_OPEN);
    } else {
      ssDel(SS_CHECKOUT_RETURN);
      ssSet(SS_OPEN, "1");
    }
    // Без завершающего «/»: ссылки с главной ведут на /menu/, а в Яндекс ID зарегистрирован /menu.
    const redirect = (location.origin + location.pathname).replace(/\/+$/, "") || location.origin;
    // After an explicit «Выйти» ask Yandex to show the account chooser instead of silently
    // signing the guest back into the previous account.
    const forceConfirm = ssGet(SS_FORCE_CONFIRM) === "1";
    ssDel(SS_FORCE_CONFIRM);
    location.assign(
      YANDEX_AUTHORIZE +
        "?response_type=token&client_id=" + encodeURIComponent(YANDEX_CLIENT_ID) +
        "&redirect_uri=" + encodeURIComponent(redirect) +
        "&scope=" + encodeURIComponent("login:info login:default_phone login:email login:avatar") +
        "&force_confirm=" + (forceConfirm ? "yes" : "no")
    );
  }

  async function fetchYandexProfile(token) {
    // CORS on login.yandex.ru/info: Access-Control-Allow-Origin: * and Authorization is an allowed header,
    // so the token goes in the Authorization header (not in the URL).
    let res;
    try {
      res = await fetch(YANDEX_INFO, { headers: { Authorization: "OAuth " + token }, credentials: "omit" });
    } catch (e) {
      res = await fetch(YANDEX_INFO + "&oauth_token=" + encodeURIComponent(token), { credentials: "omit" });
    }
    if (!res.ok) {
      const err = new Error("yandex info " + res.status);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  function yandexName(info) {
    const full = [info.first_name, info.last_name].filter(Boolean).join(" ").trim();
    return String(info.real_name || full || info.display_name || info.login || "").trim();
  }

  function yandexAvatar(info) {
    if (!info || info.is_avatar_empty || !info.default_avatar_id) return "";
    return "https://avatars.yandex.net/get-yapic/" + encodeURIComponent(info.default_avatar_id) + "/islands-200";
  }

  function yandexPhone(info) {
    const n = info && info.default_phone && info.default_phone.number;
    if (!n) return "";
    return digits(n).length === 11 ? formatPhone(n) : String(n);
  }

  function applyYandexLogin(info, token, expiresIn) {
    const id = String(info.id || info.psuid || "");
    if (!id) throw new Error("no yandex id");
    const data = loadUserData(id);
    const fresh = {
      name: yandexName(info),
      phone: yandexPhone(info),
      email: String(info.default_email || (info.emails && info.emails[0]) || ""),
      avatar: yandexAvatar(info),
    };
    fresh.yandexName = fresh.name;
    fresh.yandexPhone = fresh.phone;
    // Keep what the guest edited in the profile; fill gaps from Yandex.
    const prof = Object.assign({}, fresh, {});
    for (const k of ["name", "phone", "email"]) {
      if (data.profile && data.profile[k]) prof[k] = data.profile[k];
    }
    if (!prof.avatar && data.profile) prof.avatar = data.profile.avatar || "";
    acc = Object.assign(defaultState(), data, {
      loggedIn: true,
      method: "yandex",
      yandexLinked: true,
      userId: id,
      token,
      expiresAt: expiresIn ? Date.now() + Number(expiresIn) * 1000 : 0,
      profile: prof,
      tab: "active",
    });
    ui.authError = "";
    ui.authBusy = false;
    attachPendingDineIn();
    syncPlacedOrders();
    saveState();
    if (defaultAddress()) applyDefaultAddressToCheckout(false);
    syncPlacedOrders();
    refreshDelivery();
    const backToCheckout = ssGet(SS_CHECKOUT_RETURN) === "1";
    lastLoginReturnedToCheckout = backToCheckout;
    ssDel(SS_CHECKOUT_RETURN);
    notifyAccountChanged("login", backToCheckout);
    refreshLiveOrders();
  }

  let lastLoginReturnedToCheckout = false;

  function notifyAccountChanged(reason, returnToCheckout) {
    try {
      window.dispatchEvent(new CustomEvent("dub-account-changed", { detail: { reason, loggedIn: Boolean(acc.loggedIn), returnToCheckout: Boolean(returnToCheckout) } }));
    } catch {}
  }

  function getGuest() {
    if (!acc.loggedIn || !acc.userId) return { loggedIn: false };
    const p = acc.profile || {};
    return {
      loggedIn: true,
      userId: String(acc.userId),
      name: String(p.yandexName || p.name || "").trim(),
      phone: String(p.yandexPhone || p.phone || "").trim(),
      email: String(p.email || "").trim(),
    };
  }

  async function finishOAuthReturn() {
    const err = ssGet(SS_ERROR);
    const raw = ssGet(SS_TOKEN);
    ssDel(SS_ERROR);
    ssDel(SS_TOKEN);
    const wantOpen = ssGet(SS_OPEN) === "1";
    ssDel(SS_OPEN);
    ssDel(SS_RETURN);
    if (err) {
      ui.authError = t("authError");
      openAccount();
      return;
    }
    if (!raw) return;
    let payload = null;
    try {
      payload = JSON.parse(raw);
    } catch {}
    if (!payload || !payload.access_token) return;
    ui.authBusy = true;
    try {
      const info = await fetchYandexProfile(payload.access_token);
      applyYandexLogin(info, payload.access_token, payload.expires_in);
      if (lastLoginReturnedToCheckout) {
        // delivery.js reopens the checkout drawer on dub-account-changed.
        ui.open = false;
      } else {
        openAccount("active");
      }
    } catch (e) {
      console.error("[dubrovsky-account] Yandex ID sign-in failed:", e);
      ui.authBusy = false;
      ui.authError = t("authError");
      openAccount();
    }
    if (wantOpen) ui.open = true;
    render();
  }

  async function refreshYandexProfile() {
    if (!acc.loggedIn || !acc.token) return;
    if (acc.expiresAt && acc.expiresAt < Date.now()) {
      logout();
      return;
    }
    try {
      const info = await fetchYandexProfile(acc.token);
      if (String(info.id) !== String(acc.userId)) return;
      let changed = false;
      const av = yandexAvatar(info);
      if (av !== acc.profile.avatar) {
        acc.profile.avatar = av;
        changed = true;
      }
      const nm = yandexName(info);
      const ph = yandexPhone(info);
      if (nm && nm !== acc.profile.yandexName) {
        acc.profile.yandexName = nm;
        if (!acc.profile.name) acc.profile.name = nm;
        changed = true;
      }
      if (ph && ph !== acc.profile.yandexPhone) {
        acc.profile.yandexPhone = ph;
        if (!acc.profile.phone) acc.profile.phone = ph;
        changed = true;
      }
      if (changed) {
        saveState();
        refreshDelivery();
        notifyAccountChanged("profile");
        if (ui.open) render();
      }
    } catch (e) {
      if (e && e.status === 401) logout();
    }
  }

  function signIn() {
    startYandexLogin();
  }

  function logout(explicit) {
    // Keep this user's orders, addresses and profile under their Yandex id.
    if (acc.loggedIn && acc.userId) saveUserData(acc.userId, acc);
    const wasLogged = acc.loggedIn;
    acc = defaultState();
    // Drop the session and its OAuth token completely (history stays under dub-guest-user:<id>).
    try {
      localStorage.removeItem(STORAGE_SESSION);
    } catch {}
    ssDel(SS_TOKEN);
    ssDel(SS_ERROR);
    if (explicit && wasLogged) ssSet(SS_FORCE_CONFIRM, "1");
    ui.addrForm = null;
    ui.error = "";
    ui.authError = "";
    ui.profileSaved = false;
    saveState();
    render();
    refreshDelivery();
    notifyAccountChanged("logout");
  }

  /* ---------- Dine-in orders saved from the table order panel ---------- */
  function readPendingDineIn() {
    const raw = readJson(STORAGE_PENDING_DINEIN);
    return Array.isArray(raw) ? raw : [];
  }

  function attachPendingDineIn() {
    const pending = readPendingDineIn();
    if (!pending.length || !acc.loggedIn) return;
    for (const o of pending) {
      if (!o || !o.orderId) continue;
      o.yandexId = String(acc.userId);
      if (acc.orders.some((x) => x.orderId === o.orderId)) continue;
      if (acc.activeOrder && acc.activeOrder.orderId === o.orderId) continue;
      placeDineInOrder(o);
    }
    try {
      localStorage.removeItem(STORAGE_PENDING_DINEIN);
    } catch {}
  }

  function placeDineInOrder(o) {
    if (acc.activeOrder && acc.activeOrder.orderId !== o.orderId) {
      const prev = acc.activeOrder;
      if (!acc.orders.some((x) => x.orderId === prev.orderId)) {
        acc.orders.unshift(isDineIn(prev) ? prev : Object.assign({}, prev, { status: "delivered" }));
      }
    }
    acc.activeOrder = o;
    if (!acc.orders.some((x) => x.orderId === o.orderId)) acc.orders.unshift(o);
  }

  function nextDineInNumber() {
    let n = 1000;
    try {
      n = Number(localStorage.getItem(STORAGE_DINEIN_SEQ) || "1000") || 1000;
    } catch {}
    n += 1;
    try {
      localStorage.setItem(STORAGE_DINEIN_SEQ, String(n));
    } catch {}
    return "З-" + n;
  }

  function dishUnitPrice(dish) {
    if (!dish) return 0;
    return Array.isArray(dish.price) ? Number(dish.price[0]) || 0 : Number(dish.price) || 0;
  }

  function buildDineInOrder() {
    let cart = {};
    const m = window.DUBROVSKY_MENU;
    if (m && typeof m.getDineInCart === "function") cart = m.getDineInCart() || {};
    else cart = readJson("dub-menu-cart") || {};
    const items = [];
    for (const [id, q] of Object.entries(cart)) {
      const qty = Number(q) || 0;
      const dish = menu.byId.get(id);
      if (!dish || qty <= 0) continue;
      const price = dishUnitPrice(dish);
      items.push({ id, name: dish.name, photo: dish.photo || "", qty, price, lineTotal: price * qty });
    }
    if (!items.length) return null;
    const total = items.reduce((s, x) => s + x.lineTotal, 0);
    return {
      orderId: nextDineInNumber(),
      createdAt: new Date().toISOString(),
      items,
      count: items.reduce((s, x) => s + x.qty, 0),
      subtotal: total,
      fee: 0,
      total,
      deliveryType: "dinein",
      channel: "dinein",
      address: "",
      status: "saved",
    };
  }

  function orderPanelMsg(text) {
    const el = document.querySelector("[data-dub-save-msg]");
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  }

  const DINEIN_DEDUPE_MS = 10 * 60 * 1000;

  function dineInSignature(o) {
    return (o && o.items ? o.items : [])
      .map((it) => String(it.id) + "×" + (Number(it.qty) || 0))
      .sort()
      .join("|");
  }

  // Same composition saved recently -> return the existing order instead of creating a duplicate.
  function findRecentSameDineIn(order, list) {
    const sig = dineInSignature(order);
    if (!sig) return null;
    const now = Date.now();
    for (const o of list || []) {
      if (!o || !isDineIn(o)) continue;
      const age = now - new Date(o.createdAt || 0).getTime();
      if (age >= 0 && age <= DINEIN_DEDUPE_MS && dineInSignature(o) === sig) return o;
    }
    return null;
  }

  function saveDineInOrder() {
    const order = buildDineInOrder();
    if (!order) return;
    if (acc.loggedIn && acc.userId) {
      const dup = findRecentSameDineIn(order, historyOrders());
      if (dup) {
        orderPanelMsg(t("dineinDup")(dup.orderId));
        showToast(t("dineinDup")(dup.orderId));
        return dup;
      }
      order.yandexId = String(acc.userId);
      placeDineInOrder(order);
      saveState();
      orderPanelMsg(t("dineinSaved")(order.orderId));
      showToast(t("dineinSaved")(order.orderId));
      refreshDelivery();
      return;
    }
    const pending = readPendingDineIn();
    const dupPending = findRecentSameDineIn(order, pending);
    if (dupPending) {
      orderPanelMsg(t("pendingNote"));
      openAccount();
      return dupPending;
    }
    pending.push(order);
    writeJson(STORAGE_PENDING_DINEIN, pending);
    orderPanelMsg(t("pendingNote"));
    openAccount();
  }

  function repeatOrder(orderId) {
    const all = historyOrders().concat(acc.activeOrder ? [acc.activeOrder] : []);
    const o = all.find((x) => x.orderId === orderId);
    const d = window.DUBROVSKY_DELIVERY;
    if (!o) return;
    if (isDineIn(o)) {
      if (d) d.setMode("dinein");
      const m = window.DUBROVSKY_MENU;
      if (m && typeof m.addToDineInCart === "function") m.addToDineInCart(o.items || []);
      else {
        const cart = readJson("dub-menu-cart") || {};
        for (const it of o.items || []) cart[it.id] = (Number(cart[it.id]) || 0) + (Number(it.qty) || 1);
        writeJson("dub-menu-cart", cart);
      }
      closeAccount();
      showToast(t("repeatedDinein"));
      return;
    }
    if (!d) return;
    d.setMode("delivery");
    for (const it of o.items || []) {
      const dish = menu.byId.get(it.id);
      if (!dish || isAlcoholicDish(dish)) continue;
      d.addItem(it.id, Number(it.qty) || 1);
    }
    showToast(t("repeated"));
  }

  function openTracking(orderId) {
    const d = window.DUBROVSKY_DELIVERY;
    if (!d) return;
    const o = acc.activeOrder && acc.activeOrder.orderId === orderId ? acc.activeOrder : historyOrders().find((x) => x.orderId === orderId);
    if (o && typeof d.setLastOrder === "function") {
      const copy = Object.assign({}, o);
      delete copy.status;
      delete copy.demo;
      d.setLastOrder(copy);
    }
    closeAccount();
    d.setMode("delivery");
    d.openStatus(o ? o.deliveryType !== "pickup" : true);
  }

  function saveAddrForm() {
    const f = ui.addrForm;
    if (!f) return;
    if (String(f.street || "").trim().length < 3) {
      ui.addrError = t("addrRequired");
      render();
      return;
    }
    const label = String(f.labelText || "").trim();
    let rec;
    if (f.id) {
      rec = acc.addresses.find((a) => a.id === f.id);
      if (!rec) return;
      const prevLabel = addrLabelText(rec);
      rec.label = label === prevLabel ? rec.label : label;
      rec.street = f.street.trim();
      rec.flat = String(f.flat || "").trim();
      rec.note = String(f.note || "").trim();
    } else {
      rec = { id: uid("addr"), label, street: f.street.trim(), flat: String(f.flat || "").trim(), note: String(f.note || "").trim(), isDefault: false };
      acc.addresses.push(rec);
    }
    const makeDefault = Boolean(f.isDefault) || acc.addresses.length === 1;
    if (makeDefault) {
      acc.addresses.forEach((a) => (a.isDefault = a.id === rec.id));
    }
    saveState();
    ui.addrForm = null;
    ui.addrError = "";
    if (makeDefault) applyDefaultAddressToCheckout(true);
    render();
  }

  /* ---------- Events ---------- */
  document.addEventListener(
    "click",
    (e) => {
      const openBtn = e.target.closest("[data-acc-open]");
      if (openBtn) {
        e.preventDefault();
        e.stopPropagation();
        openAccount();
        return;
      }
      if (!ui.open) {
        // Opening checkout/cart: close nothing here; account isn't open
        return;
      }
      if (e.target.closest("[data-acc-close]")) {
        e.preventDefault();
        closeAccount();
        return;
      }
      const tabBtn = e.target.closest("[data-acc-tab]");
      if (tabBtn) {
        e.preventDefault();
        acc.tab = tabBtn.dataset.accTab;
        ui.addrForm = null;
        ui.profileSaved = false;
        saveState();
        const body = document.querySelector("#acc-overlay .acc-body");
        if (body) body.scrollTop = 0;
        ui.tabSwap = true;
        render();
        return;
      }
      if (e.target.closest("[data-acc-yandex]")) {
        e.preventDefault();
        startYandexLogin();
        return;
      }
      const trackBtn = e.target.closest("[data-acc-track]");
      if (trackBtn) {
        e.preventDefault();
        openTracking(trackBtn.dataset.accTrack);
        return;
      }
      const repBtn = e.target.closest("[data-acc-repeat]");
      if (repBtn) {
        e.preventDefault();
        repeatOrder(repBtn.dataset.accRepeat);
        return;
      }
      if (e.target.closest("[data-acc-to-menu]")) {
        e.preventDefault();
        closeAccount();
        const d = window.DUBROVSKY_DELIVERY;
        if (d) d.setMode("delivery");
        if (!location.hash.startsWith("#/kitchen")) location.hash = "#/kitchen";
        return;
      }
      const defBtn = e.target.closest("[data-acc-addr-default]");
      if (defBtn) {
        e.preventDefault();
        const id = defBtn.dataset.accAddrDefault;
        acc.addresses.forEach((a) => (a.isDefault = a.id === id));
        saveState();
        applyDefaultAddressToCheckout(true);
        render();
        return;
      }
      if (e.target.closest("[data-acc-addr-add]")) {
        e.preventDefault();
        ui.addrForm = { id: null, labelText: "", street: "", flat: "", note: "", isDefault: acc.addresses.length === 0 };
        ui.addrError = "";
        render();
        document.getElementById("acc-addr-street")?.focus();
        return;
      }
      const editBtn = e.target.closest("[data-acc-addr-edit]");
      if (editBtn) {
        e.preventDefault();
        const a = acc.addresses.find((x) => x.id === editBtn.dataset.accAddrEdit);
        if (a) {
          ui.addrForm = { id: a.id, labelText: addrLabelText(a), street: a.street, flat: a.flat, note: a.note, isDefault: a.isDefault };
          ui.addrError = "";
          render();
        }
        return;
      }
      const delBtn = e.target.closest("[data-acc-addr-delete]");
      if (delBtn) {
        e.preventDefault();
        const id = delBtn.dataset.accAddrDelete;
        const wasDefault = acc.addresses.some((a) => a.id === id && a.isDefault);
        acc.addresses = acc.addresses.filter((a) => a.id !== id);
        if (wasDefault && acc.addresses.length) acc.addresses[0].isDefault = true;
        if (ui.addrForm && ui.addrForm.id === id) ui.addrForm = null;
        saveState();
        if (wasDefault && defaultAddress()) applyDefaultAddressToCheckout(false);
        render();
        return;
      }
      if (e.target.closest("[data-acc-addr-save]")) {
        e.preventDefault();
        saveAddrForm();
        return;
      }
      if (e.target.closest("[data-acc-addr-cancel]")) {
        e.preventDefault();
        ui.addrForm = null;
        ui.addrError = "";
        render();
        return;
      }
      if (e.target.closest("[data-acc-prof-save]")) {
        e.preventDefault();
        document.querySelectorAll("[data-acc-prof]").forEach((inp) => {
          acc.profile[inp.dataset.accProf] = inp.value.trim();
        });
        acc.profile.phone = ensureProfilePhone(acc.profile.phone, acc.profile.yandexPhone);
        saveState();
        ui.profileSaved = true;
        render();
        refreshDelivery();
        return;
      }
      if (e.target.closest("[data-acc-logout]")) {
        e.preventDefault();
        logout(true);
        return;
      }
    },
    true
  );

  // Close account when checkout or order status is opened
  document.addEventListener(
    "click",
    (e) => {
      if (!ui.open) return;
      if (e.target.closest("[data-dlv-open-checkout], #cart-link, #cart-link-bar")) {
        ui.open = false;
        render();
      }
    },
    true
  );

  document.addEventListener("input", (e) => {
    const el = e.target;
    const af = el.dataset?.accAddrField;
    if (af && ui.addrForm) {
      ui.addrForm[af] = el.type === "checkbox" ? el.checked : el.value;
    }
  });

  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset?.accAddrField === "isDefault" && ui.addrForm) ui.addrForm.isDefault = el.checked;
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && ui.open) {
      closeAccount();
      return;
    }
    if (e.key === "Enter" && ui.open && ui.addrForm && e.target.matches?.("[data-acc-addr-field]")) {
      e.preventDefault();
      saveAddrForm();
    }
  });

  // Language switch -> re-render labels
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-lang]")) {
      setTimeout(() => {
        if (ui.open) render();
      }, 450);
    }
  });

  // Detect newly placed orders (checkout submit) and refresh account
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest("[data-dlv-submit]")) {
        setTimeout(() => refreshLiveOrders(), 900);
        setTimeout(() => refreshLiveOrders(), 3000);
      }
    },
    true
  );

  window.addEventListener("dub-guest-orders-changed", () => {
    refreshLiveOrders();
  });

  // Live status refresh for the signed-in guest (real statuses from /api/public/orders)
  setInterval(() => {
    if (!acc.loggedIn || document.hidden) return;
    const focused = document.activeElement;
    if (focused && focused.closest && focused.closest("#acc-overlay input")) return;
    refreshLiveOrders().then(() => {
      if (ui.open && acc.tab !== "addresses" && acc.tab !== "profile") render();
    });
  }, 5000);

  /* ---------- Init ---------- */
  async function loadMenu() {
    try {
      const [dataRes, i18nRes] = await Promise.all([
        fetch(dataUrl("data/menu-data.json")).then((r) => r.json()),
        fetch(dataUrl("data/menu-i18n.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      menu.i18n = i18nRes;
      for (const sec of dataRes.sections || []) {
        for (const d of sec.dishes || []) menu.byId.set(d.id, Object.assign({ section: sec.id }, d));
      }
      menu.loaded = true;
      if (acc.loggedIn) attachPendingDineIn();
      syncPlacedOrders();
      refreshDelivery();
      if (ui.open) render();
      refreshLiveOrders();
    } catch (err) {
      console.error("[dubrovsky-account] Failed to load menu data:", err);
    }
  }

  function init() {
    ensureOverlay();
    refreshDelivery();
    loadMenu();
    finishOAuthReturn().then(() => refreshYandexProfile()).then(() => refreshLiveOrders());
    const params = new URLSearchParams(location.search);
    if (params.get("account") === "1" || location.hash.includes("account")) {
      setTimeout(() => openAccount(), 600);
    }
  }

  window.DUBROVSKY_ACCOUNT = {
    open: openAccount,
    close: closeAccount,
    signIn,
    logout,
    getState: () => JSON.parse(JSON.stringify(acc)),
    repeatOrder,
    saveDineInOrder,
    isLoggedIn: () => Boolean(acc.loggedIn),
    getGuest,
    refreshOrders: refreshLiveOrders,
    startYandexLogin,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();


  function maskProfilePhone(input, ev) {
    const raw = String(input.value || "");
    const inputType = ev && ev.inputType ? String(ev.inputType) : "";
    const deleting = inputType.indexOf("delete") === 0;
    if (isCorruptedRuPhone(raw)) {
      const fixed = ensureProfilePhone(raw, acc.profile && acc.profile.yandexPhone);
      input.value = fixed;
      return;
    }
    let d = digits(raw);
    if (d.startsWith("7") || d.startsWith("8")) d = d.slice(1);
    // If the guest typed a leading 8/7 before the operator code, drop it.
    while (d.length > 1 && (d[0] === "8" || d[0] === "7") && d[1] === "9") d = d.slice(1);
    if (deleting && input._accPrevNational != null && d === input._accPrevNational && d.length) d = d.slice(0, -1);
    d = d.slice(0, 10);
    const out = d ? formatPhone("7" + d) : PHONE_PREFIX;
    if (input.value !== out) input.value = out;
    input._accPrevNational = d;
    try { input.setSelectionRange(out.length, out.length); } catch {}
  }

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!el || el.dataset?.accProf !== "phone") return;
    maskProfilePhone(el, e);
  });

  document.addEventListener("keydown", (e) => {
    const input = e.target;
    if (!input || input.dataset?.accProf !== "phone") return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    if (start == null) return;
    const prefixLen = PHONE_PREFIX.length;
    if ((e.key === "Backspace" && start <= prefixLen && end <= prefixLen) || (e.key === "Delete" && start < prefixLen && end <= prefixLen)) {
      e.preventDefault();
      try { input.setSelectionRange(Math.max(prefixLen, start), Math.max(prefixLen, end)); } catch {}
    }
  }, true);

  document.addEventListener("focusin", (e) => {
    const input = e.target;
    if (!input || input.dataset?.accProf !== "phone") return;
    const fixed = ensureProfilePhone(input.value, acc.profile && acc.profile.yandexPhone);
    if (input.value !== fixed) input.value = fixed;
  });


})();
