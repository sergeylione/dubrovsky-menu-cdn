/* ==========================================================================
   Dubrovsky QR-Menu — Guest Personal Account (account.js)
   Adds «Личный кабинет» on top of the approved delivery & cart layer.
   Sign-in: Yandex ID (ready for Yandex ID OAuth) or phone (demo SMS code).
   Tabs: active order / order history / delivery addresses / profile.
   State persisted in localStorage. RU / EN / CH.
   ========================================================================== */
(function () {
  "use strict";

  const STORAGE_ACC = "dub-guest-account";
  const STORAGE_LAST_ORDER = "dub-delivery-last-order";
  const DEMO_CODE = "1234";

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
      demoHint: "Демо-режим: введите код " + DEMO_CODE,
      confirm: "войти",
      changePhone: "изменить номер",
      badPhone: "Введите номер телефона полностью",
      badCode: "Неверный код. Демо-код: " + DEMO_CODE,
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
      stepPaid: "оплачен",
      stepKitchen: "на кухне",
      stepCooking: "готовится",
      stepCourier: "курьер в пути",
      stepDelivered: "доставлен",
      stepPickupReady: "готов к выдаче",
      stepPicked: "выдан",
      eta: "ожидаемое время",
      courierInfo: "курьер",
      courierName: "Алексей",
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
      addrStreetPh: "ул. Ленина, 139",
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
      signedViaPhone: "вход по номеру телефона",
      signedViaYandex: "вход через Яндекс ID",
      minShort: "мин",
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
      demoHint: "Demo mode: enter code " + DEMO_CODE,
      confirm: "sign in",
      changePhone: "change number",
      badPhone: "Please enter the full phone number",
      badCode: "Wrong code. Demo code: " + DEMO_CODE,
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
      stepPaid: "paid",
      stepKitchen: "in kitchen",
      stepCooking: "preparing",
      stepCourier: "courier on the way",
      stepDelivered: "delivered",
      stepPickupReady: "ready for pickup",
      stepPicked: "picked up",
      eta: "estimated time",
      courierInfo: "courier",
      courierName: "Alexey",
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
      addrStreetPh: "Lenina St, 139",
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
      signedViaPhone: "signed in by phone",
      signedViaYandex: "signed in with Yandex ID",
      minShort: "min",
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
      demoHint: "演示模式：请输入验证码 " + DEMO_CODE,
      confirm: "登录",
      changePhone: "更改号码",
      badPhone: "请输入完整的手机号码",
      badCode: "验证码错误。演示验证码：" + DEMO_CODE,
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
      stepPaid: "已支付",
      stepKitchen: "已到后厨",
      stepCooking: "制作中",
      stepCourier: "骑手配送中",
      stepDelivered: "已送达",
      stepPickupReady: "可自取",
      stepPicked: "已取餐",
      eta: "预计时间",
      courierInfo: "骑手",
      courierName: "Alexey",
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
      addrStreetPh: "Lenina St, 139",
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
      signedViaPhone: "手机号登录",
      signedViaYandex: "通过 Yandex ID 登录",
      minShort: "分钟",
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
    // Demo guest name stays Latin in EN/CH versions
    if (currentLang() !== "ru" && name === "Анна") return "Anna";
    return name;
  }

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  }

  function digits(s) {
    return String(s || "").replace(/\D/g, "");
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

  /* ---------- Account state ---------- */
  function demoOrders() {
    const now = Date.now();
    const mk = (orderId, daysAgo, hour, minute, ids, type, address, status) => {
      const d = new Date(now - daysAgo * 86400000);
      d.setHours(hour, minute, 0, 0);
      const items = ids.map(([id, qty]) => {
        const price = dishPrice(id);
        return { id, name: dishName(id), photo: dishPhoto(id), qty, price, lineTotal: price * qty };
      });
      const count = items.reduce((s, x) => s + x.qty, 0);
      const subtotal = items.reduce((s, x) => s + x.lineTotal, 0);
      const fee = type === "courier" ? 290 : 0;
      return {
        orderId,
        createdAt: d.toISOString(),
        items,
        count,
        subtotal,
        fee,
        total: subtotal + fee,
        deliveryType: type,
        address,
        paymentMethod: "yandex_pay",
        etaMin: type === "courier" ? 35 : 25,
        etaMax: type === "courier" ? 45 : 30,
        status: status || "delivered",
        demo: true,
      };
    };
    return {
      active: mk("Д-1087", 0, new Date(now).getHours(), new Date(now).getMinutes(), [
        ["котлета-по-киевски", 1],
        ["оливье-с-крабом", 1],
        ["лосось-гриль-с-зелеными-овощами", 1],
      ], "courier", "ул. Ленина, 139, кв. 24", "active"),
      history: [
        mk("Д-1062", 3, 19, 40, [["царский-борщ-с-водкой", 1], ["феттучине-с-курицей-и-грибами", 1], ["наполеон", 2]], "courier", "ул. Ленина, 139, кв. 24"),
        mk("Д-1041", 8, 13, 15, [["цезарь-с-курицей", 1], ["жареный-бри-с-джемом-из-облепихи-и-кедровым-орехом", 1], ["bar-149", 2]], "pickup", ""),
        mk("Д-1018", 15, 20, 5, [["салат-из-морского-гребешка-с-апельсином-и-вялеными-томатами", 1], ["томленые-свиные-ребра-в-глазури-из-темного-пива-и-меда", 1], ["bar-127", 1]], "courier", "ул. 50 лет Октября, 15, кв. 8"),
      ],
    };
  }

  function defaultState() {
    return {
      loggedIn: false,
      method: null,
      yandexLinked: false,
      profile: { name: "", phone: "", email: "" },
      addresses: [],
      orders: [],
      activeOrder: null,
      tab: "active",
      seeded: false,
      seenLastOrderId: null,
    };
  }

  let acc = loadState();

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_ACC) || "null");
      if (raw && typeof raw === "object") return Object.assign(defaultState(), raw);
    } catch {}
    return defaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_ACC, JSON.stringify(acc));
    } catch {}
  }

  function seedDemoIfNeeded() {
    if (acc.seeded || !menu.loaded) return;
    const demo = demoOrders();
    // Fix demo active order time: started 12 minutes ago
    demo.active.createdAt = new Date(Date.now() - 12 * 60000).toISOString();
    acc.activeOrder = demo.active;
    acc.orders = demo.history;
    acc.addresses = [
      { id: "addr-home", label: "home", street: "ул. Ленина, 139", flat: "кв. 24", note: "", isDefault: true },
      { id: "addr-work", label: "work", street: "ул. 50 лет Октября, 15", flat: "оф. 8", note: "", isDefault: false },
    ];
    acc.seeded = true;
    saveState();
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
    phoneStep: "phone", // phone | code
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

  function syncPlacedOrders() {
    const last = readLastOrder();
    if (!last || !last.orderId) return false;
    if (acc.seenLastOrderId === last.orderId) return false;
    const known =
      (acc.activeOrder && acc.activeOrder.orderId === last.orderId) ||
      acc.orders.some((o) => o.orderId === last.orderId);
    acc.seenLastOrderId = last.orderId;
    if (!known) {
      if (acc.activeOrder && !isCompleted(acc.activeOrder)) {
        acc.orders.unshift(Object.assign({}, acc.activeOrder, { status: "delivered" }));
      } else if (acc.activeOrder) {
        acc.orders.unshift(acc.activeOrder);
      }
      acc.activeOrder = Object.assign({}, last, { status: "active" });
    }
    saveState();
    return true;
  }

  function orderAgeMin(o) {
    return (Date.now() - new Date(o.createdAt || Date.now()).getTime()) / 60000;
  }

  function isCompleted(o) {
    if (!o) return true;
    if (o.status === "delivered") return true;
    return orderAgeMin(o) > (Number(o.etaMax) || 45) + 15;
  }

  function activeOrder() {
    if (acc.activeOrder && !isCompleted(acc.activeOrder)) return acc.activeOrder;
    return null;
  }

  function historyOrders() {
    const list = acc.orders.slice();
    if (acc.activeOrder && isCompleted(acc.activeOrder)) list.unshift(Object.assign({}, acc.activeOrder, { status: "delivered" }));
    const seen = new Set();
    return list
      .filter((o) => {
        if (seen.has(o.orderId)) return false;
        seen.add(o.orderId);
        return true;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function orderStage(o) {
    // 0 paid, 1 kitchen, 2 cooking, 3 courier/ready, 4 done
    const age = orderAgeMin(o);
    if (isCompleted(o)) return 4;
    if (age < 1) return 0;
    if (age < 4) return 1;
    if (age < 15) return 2;
    return 3;
  }

  /* ---------- Header button ---------- */
  window.DUBROVSKY_ACCOUNT_BUTTON = function () {
    const logged = acc.loggedIn;
    const initial = logged && acc.profile.name ? esc(latinInitial(acc.profile.name)) : "";
    const hasActive = logged && Boolean(activeOrder());
    return (
      '<button type="button" class="dlv-account' + (hasActive ? " is--active-order" : "") + '" data-acc-open aria-label="' + esc(t("accountAria")) + '" title="' + esc(t("accountAria")) + '">' +
      (initial ? '<span class="dlv-account__avatar">' + initial + "</span>" : USER_ICON) +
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
    const phoneBlock =
      ui.phoneStep === "phone"
        ? '<div class="acc-field">' +
          '<label class="acc-label" for="acc-phone">' + esc(t("phoneLabel")) + "</label>" +
          '<input id="acc-phone" class="acc-input" type="tel" inputmode="tel" autocomplete="tel" data-acc-phone value="' + esc(ui.phone) + '" placeholder="' + esc(t("phonePlaceholder")) + '">' +
          "</div>" +
          (ui.error ? '<p class="acc-error">' + esc(ui.error) + "</p>" : "") +
          '<button type="button" class="acc-btn" data-acc-get-code>' + esc(t("getCode")) + "</button>"
        : '<div class="acc-row-between"><span class="acc-muted">' + esc(t("codeSent")(ui.phone)) + '</span><button type="button" class="acc-link" data-acc-change-phone>' + esc(t("changePhone")) + "</button></div>" +
          '<div class="acc-field">' +
          '<label class="acc-label" for="acc-code">' + esc(t("codeLabel")) + "</label>" +
          '<input id="acc-code" class="acc-input acc-input--code" type="text" inputmode="numeric" maxlength="4" autocomplete="one-time-code" data-acc-code placeholder="••••">' +
          "</div>" +
          (ui.error ? '<p class="acc-error">' + esc(ui.error) + "</p>" : "") +
          '<button type="button" class="acc-btn" data-acc-confirm-code>' + esc(t("confirm")) + "</button>" +
          '<p class="acc-demo-hint">' + esc(t("demoHint")) + "</p>";

    return (
      '<div class="acc-signin">' +
      '<p class="acc-signin__lead">' + esc(t("signinLead")) + "</p>" +
      '<button type="button" class="acc-yandex-btn" data-acc-yandex data-acc-oauth="yandex-id"><span class="acc-ya__mark">Я</span><span>' + esc(t("yandexBtn")) + "</span></button>" +
      '<div class="acc-or"><span>' + esc(t("or")) + "</span></div>" +
      '<div class="acc-phone-box">' + phoneBlock + "</div>" +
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

  function activeCardHtml(o) {
    const isCourier = o.deliveryType !== "pickup";
    const stage = orderStage(o);
    const created = new Date(o.createdAt || Date.now());
    const steps = [
      t("stepPaid"),
      t("stepKitchen"),
      t("stepCooking"),
      isCourier ? t("stepCourier") : t("stepPickupReady"),
    ];
    const offsets = [0, 1, 4, Math.max(10, (Number(o.etaMin) || 35) - 15)];
    const track =
      '<ol class="acc-track">' +
      steps
        .map((name, i) => {
          const cls = i < stage ? " is--done" : i === stage ? " is--current" : "";
          const time = i <= stage ? hhmm(new Date(created.getTime() + offsets[i] * 60000)) : "";
          return '<li class="acc-track__step' + cls + '"><span class="acc-track__dot"></span><span>' + esc(name) + '</span><span class="acc-track__time">' + esc(time) + "</span></li>";
        })
        .join("") +
      "</ol>";
    const etaStart = new Date(created.getTime() + (Number(o.etaMin) || 35) * 60000);
    const etaEnd = new Date(created.getTime() + (Number(o.etaMax) || 45) * 60000);
    const courierBlock = isCourier
      ? '<div><span class="acc-label">' + esc(t("courierInfo")) + "</span>" +
        '<div class="acc-courier"><span class="acc-courier__avatar">' + esc(t("courierName").charAt(0)) + "</span>" +
        '<div><div class="acc-courier__name">' + esc(t("courierName")) + '</div><div class="acc-courier__sub"><span class="acc-ya"><span class="acc-ya__mark" style="width:16px;height:16px;font-size:10px">Я</span>' + esc(t("courierSub")) + "</span></div></div></div></div>"
      : '<div><span class="acc-label">' + esc(t("pickupInfo")) + '</span><div class="acc-meta-val">' + esc(t("pickupPoint")) + "</div></div>";

    return (
      '<div class="acc-card acc-card--active" data-acc-active-order="' + esc(o.orderId) + '">' +
      '<div class="acc-card__top">' +
      "<div>" +
      '<div class="acc-order-id">' + esc(t("orderNum")) + esc(o.orderId) + "</div>" +
      '<div class="acc-order-date">' + esc(formatDate(o.createdAt)) + " · " + esc(isCourier ? t("courier") : t("pickup")) + " · " + esc(t("paidVia")) + "</div>" +
      "</div>" +
      '<div class="acc-order-total">' + esc(formatRub(o.total)) + "</div>" +
      "</div>" +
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
    const isCourier = o.deliveryType !== "pickup";
    const names = (o.items || []).map((it) => dishName(it.id, it.name) + (it.qty > 1 ? " × " + it.qty : "")).join(" · ");
    const where = isCourier ? t("city") + (o.address ? ", " + o.address : "") : t("pickupPoint");
    return (
      '<div class="acc-card" data-acc-history-order="' + esc(o.orderId) + '">' +
      '<div class="acc-card__top">' +
      "<div>" +
      '<div class="acc-order-id">' + esc(t("orderNum")) + esc(o.orderId) + "</div>" +
      '<div class="acc-order-date">' + esc(formatDate(o.createdAt)) + " · " + esc(isCourier ? t("courier") : t("pickup")) + "</div>" +
      "</div>" +
      '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">' +
      '<div class="acc-order-total" style="font-size:22px">' + esc(formatRub(o.total)) + "</div>" +
      '<span class="acc-pill acc-pill--muted">' + esc(isCourier ? t("delivered") : t("pickedUp")) + "</span>" +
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
      (a ? '<span class="acc-pill">' + esc(a.deliveryType !== "pickup" ? t("courier") : t("pickup")) + "</span>" : "") +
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
    return (
      '<section class="acc-sec">' +
      '<div class="acc-sec__head"><h3 class="acc-h">' + esc(t("profileTitle")) + "</h3></div>" +
      '<div class="acc-profile-head">' +
      '<span class="acc-profile-avatar">' + esc(initial) + "</span>" +
      "<div>" +
      '<div class="acc-profile-name">' + esc(displayPersonName(p.name) || "—") + "</div>" +
      (acc.yandexLinked
        ? '<span class="acc-badge"><span class="acc-ya__mark">Я</span>' + esc(t("yandexLinked")) + "</span>"
        : '<span class="acc-badge acc-badge--off">' + esc(t("yandexNotLinked")) + "</span>") +
      '<div class="acc-order-date">' + esc(acc.method === "yandex" ? t("signedViaYandex") : t("signedViaPhone")) + "</div>" +
      "</div>" +
      "</div>" +
      '<div class="acc-profile-form">' +
      '<div class="acc-field acc-field--full"><label class="acc-label" for="acc-prof-name">' + esc(t("nameLabel")) + '</label><input id="acc-prof-name" class="acc-input" type="text" data-acc-prof="name" value="' + esc(p.name) + '"></div>' +
      '<div class="acc-field"><label class="acc-label" for="acc-prof-phone">' + esc(t("phoneField")) + '</label><input id="acc-prof-phone" class="acc-input" type="tel" data-acc-prof="phone" value="' + esc(p.phone) + '"></div>' +
      '<div class="acc-field"><label class="acc-label" for="acc-prof-email">' + esc(t("emailLabel")) + '</label><input id="acc-prof-email" class="acc-input" type="email" data-acc-prof="email" value="' + esc(p.email) + '"></div>' +
      "</div>" +
      '<div class="acc-actions">' +
      '<button type="button" class="acc-btn" data-acc-prof-save>' + esc(t("saveProfile")) + "</button>" +
      (!acc.yandexLinked ? '<button type="button" class="acc-btn acc-btn--ghost" data-acc-link-yandex><span class="acc-ya__mark">Я</span>' + esc(t("linkYandex")) + "</button>" : "") +
      (ui.profileSaved ? '<span class="acc-saved" style="align-self:center">' + esc(t("saved")) + "</span>" : "") +
      "</div>" +
      "</section>" +
      '<section class="acc-sec">' +
      '<button type="button" class="acc-btn acc-btn--danger" data-acc-logout>' + esc(t("logout")) + "</button>" +
      "</section>"
    );
  }

  function render() {
    const ov = ensureOverlay();
    if (!ui.open) {
      ov.hidden = true;
      document.body.classList.remove("is--acc-open");
      return;
    }
    syncPlacedOrders();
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
    ov.innerHTML =
      '<div class="acc-dim" data-acc-close></div>' +
      '<aside class="acc-panel" role="dialog" aria-modal="true" aria-label="' + esc(t("title")) + '">' +
      '<div class="acc-panel__handle" aria-hidden="true"></div>' +
      '<div class="acc-bar"><div>' +
      '<div class="acc-eyebrow">' + esc(t("eyebrow")) + "</div>" +
      '<h2 class="acc-title">' + esc(t("title")) + "</h2>" +
      '<p class="acc-sub">' + esc(logged ? t("subUser")(displayPersonName(acc.profile.name || "")) : t("subGuest")) + "</p>" +
      "</div>" +
      '<button type="button" class="acc-close" data-acc-close>' + esc(t("close")) + "</button>" +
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

  function signIn(method, phone) {
    seedDemoIfNeeded();
    acc.loggedIn = true;
    acc.method = method;
    if (method === "yandex") {
      acc.yandexLinked = true;
      if (!acc.profile.name) acc.profile.name = "Анна";
      if (!acc.profile.email) acc.profile.email = "anna.guest@yandex.ru";
      if (!acc.profile.phone) acc.profile.phone = "+7 (914) 555-12-40";
    } else {
      if (!acc.profile.name) acc.profile.name = "Анна";
      acc.profile.phone = phone || acc.profile.phone;
    }
    acc.tab = "active";
    ui.phoneStep = "phone";
    ui.error = "";
    syncPlacedOrders();
    saveState();
    if (defaultAddress()) applyDefaultAddressToCheckout(false);
    render();
    refreshDelivery();
  }

  function logout() {
    acc.loggedIn = false;
    saveState();
    ui.phoneStep = "phone";
    ui.error = "";
    render();
    refreshDelivery();
  }

  function repeatOrder(orderId) {
    const all = historyOrders().concat(acc.activeOrder ? [acc.activeOrder] : []);
    const o = all.find((x) => x.orderId === orderId);
    const d = window.DUBROVSKY_DELIVERY;
    if (!o || !d) return;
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
        render();
        return;
      }
      if (e.target.closest("[data-acc-yandex]")) {
        e.preventDefault();
        signIn("yandex");
        return;
      }
      if (e.target.closest("[data-acc-get-code]")) {
        e.preventDefault();
        const inp = document.querySelector("[data-acc-phone]");
        const val = inp ? inp.value : ui.phone;
        if (digits(val).length < 11) {
          ui.error = t("badPhone");
          ui.phone = val;
          render();
          return;
        }
        ui.phone = formatPhone(val);
        ui.phoneStep = "code";
        ui.error = "";
        render();
        document.querySelector("[data-acc-code]")?.focus();
        return;
      }
      if (e.target.closest("[data-acc-change-phone]")) {
        e.preventDefault();
        ui.phoneStep = "phone";
        ui.error = "";
        render();
        return;
      }
      if (e.target.closest("[data-acc-confirm-code]")) {
        e.preventDefault();
        const inp = document.querySelector("[data-acc-code]");
        if (!inp || digits(inp.value) !== DEMO_CODE) {
          ui.error = t("badCode");
          render();
          return;
        }
        signIn("phone", ui.phone);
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
        saveState();
        ui.profileSaved = true;
        render();
        refreshDelivery();
        return;
      }
      if (e.target.closest("[data-acc-link-yandex]")) {
        e.preventDefault();
        acc.yandexLinked = true;
        saveState();
        render();
        return;
      }
      if (e.target.closest("[data-acc-logout]")) {
        e.preventDefault();
        logout();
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
    if (el.matches?.("[data-acc-phone]")) {
      const formatted = digits(el.value) ? formatPhone(el.value) : "";
      el.value = formatted;
      ui.phone = formatted;
    }
    if (el.matches?.("[data-acc-code]")) {
      el.value = digits(el.value).slice(0, 4);
    }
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
    if (e.key === "Enter" && ui.open && !acc.loggedIn) {
      if (e.target.matches?.("[data-acc-phone]")) {
        e.preventDefault();
        document.querySelector("[data-acc-get-code]")?.click();
      } else if (e.target.matches?.("[data-acc-code]")) {
        e.preventDefault();
        document.querySelector("[data-acc-confirm-code]")?.click();
      }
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
        setTimeout(() => {
          const changed = syncPlacedOrders();
          if (changed) refreshDelivery();
          if (ui.open) render();
        }, 700);
      }
    },
    true
  );

  // Live timeline refresh while the active-order tab is open
  setInterval(() => {
    if (!ui.open || !acc.loggedIn) return;
    if (acc.tab !== "active") return;
    const focused = document.activeElement;
    if (focused && focused.closest && focused.closest("#acc-overlay input")) return;
    render();
  }, 30000);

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
      if (acc.loggedIn || acc.seeded) seedDemoIfNeeded();
      syncPlacedOrders();
      refreshDelivery();
      if (ui.open) render();
    } catch (err) {
      console.error("[dubrovsky-account] Failed to load menu data:", err);
    }
  }

  function init() {
    ensureOverlay();
    // Mark any pre-existing last order as seen so it doesn't duplicate demo data later
    if (acc.seenLastOrderId === null) {
      const last = readLastOrder();
      if (last && last.orderId && !acc.seeded) {
        acc.seenLastOrderId = last.orderId;
        saveState();
      }
    }
    refreshDelivery();
    loadMenu();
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
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
