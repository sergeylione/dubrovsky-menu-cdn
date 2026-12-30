/* Yandex ID implicit OAuth returns to /menu#access_token=...&expires_in=... .
   Capture it BEFORE the hash router reads location.hash, drop it from the URL and
   restore the menu route saved before the redirect (e.g. #/kitchen). account.js then
   picks the token up from sessionStorage. */
(function captureYandexOAuthReturn() {
  try {
    const h = String(location.hash || "");
    if (!/^#(.*&)?(access_token|error)=/.test(h)) return;
    const params = new URLSearchParams(h.slice(1));
    const token = params.get("access_token");
    if (token) {
      sessionStorage.setItem("dub-yandex-oauth", JSON.stringify({
        access_token: token,
        expires_in: Number(params.get("expires_in")) || 0,
        at: Date.now(),
      }));
    } else if (params.get("error")) {
      sessionStorage.setItem("dub-yandex-oauth-error", params.get("error"));
    }
    let back = "";
    try { back = sessionStorage.getItem("dub-yandex-return-hash") || ""; } catch (e) {}
    if (!/^#\//.test(back)) back = "";
    history.replaceState(null, "", location.pathname + location.search + back);
  } catch (e) {}
})();

/* CA-62: image fallback. If a menu picture from the jsDelivr CDN fails to load (temporary CDN
   errors / blocked responses), reload the same file from the GitHub raw mirror of this repository. */
(function dubImageFallback() {
  const RAW = "https://raw.githubusercontent.com/sergeylione/dubrovsky-menu-cdn/";
  const CDN_RE = /^https?:\/\/cdn\.jsdelivr\.net\/gh\/sergeylione\/dubrovsky-menu-cdn@([^/]+)\/(.+)$/i;
  function fallbackFor(url) {
    const m = CDN_RE.exec(String(url || ""));
    if (!m) return "";
    const path = m[2].split("?")[0];
    if (!/^(assets|brand)\//.test(path)) return "";
    return RAW + m[1] + "/" + path;
  }
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!img || img.tagName !== "IMG" || img.dataset.dubFallback) return;
      const next = fallbackFor(img.getAttribute("src") || img.src);
      if (!next) return;
      img.dataset.dubFallback = "1";
      img.src = next;
    },
    true
  );
  // Pictures that failed before this script ran (cached errors) are retried once the DOM is ready.
  const retryBroken = () => {
    document.querySelectorAll("img").forEach((img) => {
      if (img.dataset.dubFallback || !img.complete || img.naturalWidth) return;
      const next = fallbackFor(img.getAttribute("src") || img.src);
      if (!next) return;
      img.dataset.dubFallback = "1";
      img.src = next;
    });
  };
  window.addEventListener("load", () => setTimeout(retryBroken, 1500));
})();

/* Tilda kit runtime: one page /menu, hash routes, kit or Tilda file URLs. */
const BASE = "/menu";
const DUB_TILDA = window.DUB_MENU_TILDA !== false;

function dubBase() {
  return String(window.DUB_MENU_BASE || "").replace(/\/$/, "");
}

function dubFile(rel) {
  const map = window.DUB_TILDA_FILES || {};
  if (map[rel]) return map[rel];
  const base = dubBase();
  return (base ? base + "/" : "") + rel;
}

function dubAsset(path) {
  if (!path) return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  let rel = String(path);
  if (rel.startsWith("/__cursor/assets/menu/")) rel = "assets/" + rel.slice("/__cursor/assets/menu/".length);
  else if (rel.startsWith("/menu/")) rel = rel.slice("/menu/".length);
  else if (rel.startsWith("/brand/")) rel = "brand/" + rel.slice("/brand/".length);
  else if (rel.startsWith("/")) rel = rel.slice(1);
  return dubFile(rel);
}

function remapAssets(value) {
  if (Array.isArray(value)) return value.map(remapAssets);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = remapAssets(v);
    return out;
  }
  if (typeof value === "string" && (value.startsWith("assets/") || value.startsWith("/menu/") || value.startsWith("/__cursor/") || value.startsWith("/brand/"))) {
    return dubAsset(value);
  }
  return value;
}

function routeState() {
  if (DUB_TILDA) {
    const raw = (location.hash || "#/").replace(/^#/, "") || "/";
    const qIndex = raw.indexOf("?");
    const path = (qIndex >= 0 ? raw.slice(0, qIndex) : raw) || "/";
    const query = qIndex >= 0 ? raw.slice(qIndex + 1) : "";
    return { path: path.startsWith("/") ? path : "/" + path, query };
  }
  return { path: location.pathname.replace(/\/+$/, "") || "/", query: location.search.replace(/^\?/, "") };
}

function menuUrl(path) {
  const clean = String(path || "/");
  if (!DUB_TILDA) return clean;
  if (clean.startsWith("#")) return clean;
  if (clean.startsWith("/menu")) {
    const rest = clean.slice(5) || "/";
    return "#" + (rest.startsWith("/") ? rest : "/" + rest);
  }
  return clean;
}

function currentHref() {
  return DUB_TILDA ? (location.hash || "#/") : `${location.pathname}${location.search}`;
}

function pushMenuUrl(url) {
  const next = menuUrl(url);
  if (DUB_TILDA) {
    const full = location.pathname + location.search + next;
    if (location.hash !== next) history.pushState({}, "", full);
    else history.replaceState({}, "", full);
    lastNavHref = currentHref();
    return;
  }
  history.pushState({}, "", next);
}

function replaceMenuUrl(url) {
  const next = menuUrl(url);
  if (DUB_TILDA) {
    history.replaceState({}, "", location.pathname + location.search + next);
    return;
  }
  history.replaceState({}, "", next);
}


const ICONS = {
  list: `<svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="5" height="5.33333" rx="2.5" fill="currentColor"></rect><rect x="10" y="4.16675" width="15" height="3" rx="1" fill="currentColor"></rect><rect x="3" y="11.3333" width="5" height="5.33333" rx="2.5" fill="currentColor"></rect><rect x="10" y="12.5" width="15" height="3" rx="1" fill="currentColor"></rect><rect x="3" y="19.6667" width="5" height="5.33333" rx="2.5" fill="currentColor"></rect><rect x="10" y="20.8335" width="15" height="3" rx="1" fill="currentColor"></rect></svg>`,
  grid: `<svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor"></rect><rect x="15" y="3" width="10" height="10" rx="2" fill="currentColor"></rect><rect x="3" y="15" width="10" height="10" rx="2" fill="currentColor"></rect><rect x="15" y="15" width="10" height="10" rx="2" fill="currentColor"></rect></svg>`,
  arrow: `<svg width="100%" height="100%" viewBox="0 0 15 12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11.25 5.366L7.434 1.55L8.442 0.559999L14.04 6.158L8.442 11.756L7.434 10.748L11.25 6.95H0.702V5.366H11.25Z" fill="currentColor"></path></svg>`,
  prev: `<svg width="11" height="24" viewBox="0 0 16 27" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14.0952 1.5L2.66664 13.5L14.0952 25.5" stroke="currentColor" stroke-width="3"></path></svg>`,
  next: `<svg width="11" height="24" viewBox="0 0 16 27" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1.90479 25.5L13.3334 13.5L1.90479 1.5" stroke="currentColor" stroke-width="3"></path></svg>`,
  back: `<svg width="100%" height="100%" viewBox="0 0 11 11" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2.45003 5.84988L5.41803 8.81788L4.63403 9.58788L0.280029 5.23388L4.63403 0.879883L5.41803 1.66388L2.45003 4.61788H10.654V5.84988H2.45003Z" fill="currentColor"></path></svg>`,
  leaf: `<svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 23.9552V18.0907C11.0239 18.1035 8.26339 17.9123 6.16963 15.4828C4.06927 13.0911 4.11198 10.135 4.14554 9.4185L4.18216 8.6368H4.91538L4.95418 8.63676C5.64842 8.6358 8.35868 8.63206 10.5555 10.796C11.7917 12.0075 12.4096 13.4501 12.7143 14.6782C13.0393 13.4501 13.6984 12.0075 15.0171 10.796C17.3603 8.63206 20.2512 8.6358 20.9918 8.63676L21.0332 8.6368H21.8153L21.8543 9.41849C21.8901 10.1348 21.9356 13.0892 19.6974 15.4805C17.7837 17.5918 15.3128 18.014 14 18.0804V23.9552C19.6065 23.4499 24 18.738 24 13C24 6.92487 19.0751 2 13 2C6.92487 2 2 6.92487 2 13C2 18.738 6.3935 23.4499 12 23.9552ZM26 13C26 20.1797 20.1797 26 13 26C5.8203 26 0 20.1797 0 13C0 5.8203 5.8203 0 13 0C20.1797 0 26 5.8203 26 13Z" fill="currentColor"></path></svg>`,
  warn: `<svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M11.9999 5V16.0007H13.9999V5H11.9999ZM11.9999 18.0007V20.0007H13.9999V18.0007H11.9999Z" fill="currentColor"></path><path fill-rule="evenodd" clip-rule="evenodd" d="M13 24C19.0751 24 24 19.0751 24 13C24 6.92487 19.0751 2 13 2C6.92487 2 2 6.92487 2 13C2 19.0751 5.8203 26 13 26C20.1797 26 26 20.1797 26 13C26 5.8203 20.1797 0 13 0C5.8203 0 0 5.8203 0 13C0 20.1797 5.8203 26 13 26Z" fill="currentColor"></path></svg>`,
};

const state = {
  data: null,
  i18n: null,
  lang: readStoredLang(),
  layout: "list",
  category: null,
  group: null,
  searchOpen: false,
  desktopSearchOpen: false,
  query: "",
  cart: loadCart(),
  orderOpen: false,
  detailQty: 1,
  animating: false,
  arriveFromOther: false,
  holdPairings: false,
  dishSwitchEnter: false,
};

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem("dub-menu-cart") || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function saveCart() {
  localStorage.setItem("dub-menu-cart", JSON.stringify(state.cart));
}

function cartQty() {
  return Object.values(state.cart).reduce((sum, qty) => sum + Number(qty || 0), 0);
}

function plusBtn(id) {
  const qty = Number(state.cart[id] || 0);
  const label = qty ? String(qty) : "+";
  return `<button type="button" class="dub-plus${qty ? " is--added" : ""}" data-add="${id}" aria-label="${ui("addToOrder")}">${label}</button>`;
}

function $(sel, root = document) {
  return root.querySelector(sel);
}

function sectionById(id) {
  return state.data.sections.find((s) => s.id === id);
}

function allDishes() {
  return state.data.sections.flatMap((s) => s.dishes);
}

function dishById(id) {
  return allDishes().find((d) => d.id === id);
}

function dishPath(dish) {
  const map = { kitchen: "meals", bar: "drinks", wine: "wines" };
  return `${BASE}/${map[dish.section]}/${encodeURIComponent(dish.id)}`;
}

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^a-zа-я0-9]+/gi, "-")
    .replace(/^-|-$/g, "");
}

const KITCHEN_GROUPS = {
  snacks: {
    aliases: ["закуски", "zakuski", "snacks"],
    cats: ["Закуски холодные", "Салаты", "Закуски горячие / к пиву"],
    title: { ru: "Закуски", en: "Starters", ch: "前菜" },
  },
  hot: {
    aliases: ["горячие-блюда", "горячее", "goryachie-blyuda", "goryachee", "hot-dishes"],
    cats: ["Горячее", "Пасты", "Супы", "Стейки", "Бургеры", "Сеты и тарелки на компанию", "Гарниры"],
    title: { ru: "Горячие блюда", en: "Hot dishes", ch: "热菜" },
  },
  desserts: {
    aliases: ["десерты", "deserty", "desserts"],
    cats: ["Десерты и завтрак"],
    title: { ru: "Десерты", en: "Desserts", ch: "甜点" },
  },
};

const HOME_BLOCKS = [
  { id: "snacks", href: `#/kitchen?cat=${encodeURIComponent("закуски")}`, color: "#8A8478", title: { ru: "Закуски", en: "Starters", ch: "前菜" }, photo: "assets/home/snacks.webp" },
  { id: "hot", href: `#/kitchen?cat=${encodeURIComponent("горячее")}`, color: "#233728", title: { ru: "Горячее", en: "Hot", ch: "热菜" }, photo: "assets/home/hot.webp" },
  { id: "drinks", href: `#/bar`, color: "#8A6A32", title: { ru: "Напитки", en: "Drinks", ch: "饮品" }, photo: "assets/home/drinks.webp" },
  { id: "desserts", href: `#/kitchen?cat=${encodeURIComponent("десерты")}`, color: "#966F51", title: { ru: "Десерты", en: "Desserts", ch: "甜点" }, photo: "assets/home/desserts.webp" },
  { id: "wine", href: `#/wine`, color: "#6E2A32", title: { ru: "Вино", en: "Wine", ch: "葡萄酒" }, photo: "assets/home/wine.webp" },
];

const CAT_ALIASES = {
  "закуски-холодные": "Закуски холодные",
  горячее: "Горячее",
  goryachee: "Горячее",
  "десерты-и-завтрак": "Десерты и завтрак",
  белые: "БЕЛЫЕ ВИНА",
  красные: "КРАСНЫЕ ВИНА",
  розовые: "РОЗОВЫЕ ВИНА",
  игристые: "ИГРИСТЫЕ ВИНА",
  безалкогольные: "БЕЗАЛКОГОЛЬНЫЕ ВИНА",
};

function kitchenGroupFromAlias(section, raw) {
  if (!section || section.id !== "kitchen" || !raw) return null;
  const key = decodeURIComponent(raw).trim().toLowerCase().replace(/ё/g, "е");
  const slug = slugify(key);
  return Object.values(KITCHEN_GROUPS).find((group) => group.aliases.includes(key) || group.aliases.includes(slug)) || null;
}

function kitchenGroupById(id) {
  return KITCHEN_GROUPS[id] || null;
}

function homeBlockTitle(block) {
  return block.title[lang()] || block.title.ru;
}

function resolveCategory(section, raw) {
  if (!raw) return { id: section.categories[0]?.id || null, all: false };
  const key = decodeURIComponent(raw).trim().toLowerCase().replace(/ё/g, "е");
  const alias = CAT_ALIASES[key] || CAT_ALIASES[slugify(key)];
  const hit = section.categories.find((cat) => {
    const id = String(cat.id || "");
    const title = String(cat.title || "");
    return (
      id === alias ||
      title === alias ||
      id.toLowerCase().replace(/ё/g, "е") === key ||
      title.toLowerCase().replace(/ё/g, "е") === key ||
      slugify(id) === slugify(key) ||
      slugify(title) === slugify(key) ||
      slugify(cat.slug) === slugify(key)
    );
  });
  if (hit) return { id: hit.id, all: false };
  return { id: null, all: true };
}

function parseRoute() {
  const { path } = routeState();
  const normalized = path.replace(/\/+$/, "") || "/";
  if (normalized === "/menu" || normalized === "/") return { page: "home" };
  const parts = normalized.split("/").filter(Boolean);
  const head = parts[0] === "menu" ? parts.slice(1) : parts;
  if (!head.length) return { page: "home" };
  if (["kitchen", "bar", "wine"].includes(head[0])) {
    return { page: "catalog", section: head[0] };
  }
  if (head[0] === "search") return { page: "search" };
  if (["meals", "drinks", "wines"].includes(head[0]) && head[1]) {
    return { page: "dish", id: decodeURIComponent(head.slice(1).join("/")) };
  }
  return { page: "home" };
}

function readStoredLang() {
  // dubrest.ru (main site) stores the visitor language in localStorage "dubrovsky-lang".
  // The menu follows it, so the language chosen on the main site carries over to /menu.
  try {
    const site = localStorage.getItem("dubrovsky-lang");
    if (site === "ru" || site === "en" || site === "ch") return site;
    return localStorage.getItem("dub-menu-lang") || "ru";
  } catch (e) {
    return "ru";
  }
}

function storeLang(value) {
  try {
    localStorage.setItem("dub-menu-lang", value);
    localStorage.setItem("dubrovsky-lang", value);
  } catch (e) {}
}

function lang() {
  return state.lang === "en" || state.lang === "ch" ? state.lang : "ru";
}

const UI_RU = {
  search: "Поиск",
  order: "Заказ",
  photo: "фото",
  details: "Узнать подробнее",
  searchEmpty: "Ничего не найдено.",
  searchHint: "Начните вводить название блюда, коктейля или вина.",
  searchPlaceholder: "Поиск по меню",
  emptySection: "В этом разделе пока нет позиций. Их можно добавить в menu-data.json.",
  no: "Нет",
  yes: "Да",
  back: "Вернуться в каталог",
  composition: "Состав",
  volume: "Объём",
  weight: "Вес",
  grams: "г",
  kcal: "Ккал",
  protein: "Белки",
  fat: "Жиры",
  carbs: "Углеводы",
  kbjuNote: "*всего блюда",
  kbjuNote100: "*на 100 мл",
  dishPhoto: "фото блюда",
  pairing: "С чем сочетается",
  pairingBar: "С каким блюдом сочетается",
  pairingWine: "Похожее вино",
  characteristics: "Характеристики",
  strength: "Крепость",
  sweetness: "Сладость",
  intensity: "Насыщенность",
  wineFact: "Вино",
  country: "Страна",
  alcohol: "Крепость",
  grape: "Сорт винограда",
  aroma: "Ароматность",
  tannin: "Танинность",
  acidity: "Кислотность",
  body: "Плотность",
  wine: "вино",
  bar: "бар",
  dish: "Блюдо",
  brand: "Дубровский",
  pageTitle: "Меню — Рестобар «Дубровский»",
  loadError: "Не удалось загрузить меню.",
  close: "Закрыть",
  price: "Цена",
  addToOrder: "Добавить в заказ",
  orderEmpty: "В заказе пока ничего нет.",
  orderTotal: "Итого",
  remove: "Убрать",
};

function ui(key) {
  return state.i18n?.ui?.[lang()]?.[key] || state.i18n?.ui?.ru?.[key] || UI_RU[key] || key;
}

function sectionTitle(section) {
  if (lang() === "ru") return section.title;
  return state.i18n?.sections?.[section.id]?.[lang()] || section.title;
}

function catTitle(cat) {
  if (!cat) return "";
  if (lang() === "ru") return cat.title;
  return state.i18n?.categories?.[cat.id]?.[lang()] || cat.title;
}

function dishName(dish) {
  if (!dish) return "";
  if (lang() === "ru") return dish.name;
  return state.i18n?.dishes?.[dish.id]?.[lang()]?.name || dish.name;
}

function dishDesc(dish) {
  if (!dish) return "";
  if (lang() === "ru") return dish.description || "";
  return state.i18n?.dishes?.[dish.id]?.[lang()]?.description || dish.description || "";
}

function dishComposition(dish) {
  if (lang() === "ru") return dish.composition || dish.description || "—";
  return state.i18n?.dishes?.[dish.id]?.[lang()]?.description || dish.composition || dish.description || "—";
}

function logo(kind) {
  const src = kind === "white" ? state.data.brand.logoWhite : state.data.brand.logoDark;
  return `<img class="dub-sig" src="${dubAsset(src)}" alt="Дубровский">`;
}

function heroLogo() {
  return `<img class="dub-logo-full" src="${dubAsset("brand/logo-full-black.png")}" alt="Дубровский — рестобар">`;
}

function sidebarLogo() {
  if (window.matchMedia("(min-width: 768px) and (max-width: 1023px)").matches) {
    return `<img class="dub-head-img" src="${dubAsset("assets/logo-head-white.png")}" alt="">`;
  }
  return logo("white");
}

function homeTitleLetter(title) {
  const first = [...String(title || "").trim()][0];
  return first ? first.toLocaleUpperCase("ru") : "";
}

function alcoholKbju(dish) {
  if (!dish) return false;
  if (dish.section === "wine") return String(dish.alcohol || "") !== "0%";
  const cat = dish.category || "";
  if (cat.startsWith("ПИВО") || cat.startsWith("КРЕПКИЙ")) return true;
  return cat.startsWith("КОКТЕЙЛИ") && !cat.includes("БЕЗАЛКОГОЛЬНЫЕ");
}

function isStrongAlcohol(dish) {
  return dish?.section === "bar" && String(dish.category || "").startsWith("КРЕПКИЙ АЛКОГОЛЬ");
}

function priceLabel(dish) {
  if (dish.priceLabel) return dish.priceLabel;
  if (typeof dish.price === "number") return `${dish.price.toLocaleString("ru-RU")} ₽`;
  return "";
}

function photoStyle(dish, src = dish?.photo) {
  if (!src) return "";
  const url = encodeURI(dubAsset(src)).replace(/'/g, "%27");
  return `background-image:url('${url}')`;
}

/* Tea (bar-152..bar-169): slate texture as a separate background layer (cover) + transparent bowl on top. */
function teaBg(dish) {
  return dish?.photoBg || "";
}

function cardPhotoStyle(src, extra = "") {
  const extras = extra.replace(/^;/, "");
  if (!src) return extras ? ` style="${extras}"` : "";
  const url = encodeURI(dubAsset(src)).replace(/'/g, "%27");
  return ` style="--card-photo:url('${url}')${extras ? `;${extras}` : ""}"`;
}

function studioBg(dish, kind = "card") {
  if (kind === "detail") return dishDetailBg(dish) || dishBg(dish) || "#1E3040";
  return dishBg(dish) || "#1E3040";
}

function studioStyle(color) {
  return color ? `--studio-bg:${color}` : "";
}

function isBottleDish(dish) {
  return Boolean(dish?.palette && (dish.section === "wine" || dish.section === "bar"));
}

function isKitchenPhoto(dish) {
  return dish?.section === "kitchen" && Boolean(dish?.photo);
}

function dishBg(dish) {
  return dish?.palette?.card_bg || dish?.bg || "";
}

function dishDetailBg(dish) {
  return dish?.palette?.detail_bg || dish?.bg || "";
}

function kitchenDetailSrc(dish) {
  return dish?.photoDetail || dish?.detail || dish?.photo || "";
}

function kitchenPalette(dish) {
  if (dish?.palette) return dish.palette;
  if (!dish?.bg && !dish?.theme) return null;
  const dark = dish.theme === "dark";
  return {
    card_bg: dish.bg,
    detail_bg: dish.bg,
    text: dark ? "#F1E9DA" : "#131312",
    muted: dark ? "#ABA397" : "#655E54",
    accent: dark ? "#C9A96E" : "#8F7330",
    theme: dark ? "dark" : "light",
  };
}

function dishPaletteFor(dish) {
  if ((dish?.section === "wine" || dish?.section === "bar") && dish.palette) return dish.palette;
  if (dish?.section === "kitchen") return kitchenPalette(dish);
  return null;
}

function parseColorChannels(color) {
  const value = String(color).trim();
  const rgb = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgb) return rgb.slice(1).map(Number);
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (!hex) return null;
  return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
}

function mixColors(from, to, amount) {
  const a = parseColorChannels(from);
  const b = parseColorChannels(to);
  if (!a || !b) return from;
  const mix = a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

function kitchenArchShade(bg, dark) {
  return mixColors(bg, "#131312", dark ? 0.22 : 0.12);
}

function paletteColors(palette) {
  const dark = palette.theme === "dark";
  return {
    bg: palette.detail_bg,
    text: dark ? "#F1E9DA" : palette.text,
    muted: palette.muted,
    accent: palette.accent,
    arch: kitchenArchShade(palette.detail_bg, dark),
  };
}

function fallbackSurface(dish) {
  if (dish?.section === "kitchen") {
    return {
      bg: "#D1D1C0",
      text: "rgba(43, 42, 39, 0.6)",
      muted: "#655E54",
      accent: "#8F7330",
      arch: kitchenArchShade("#D1D1C0", false),
    };
  }
  if (dish?.section === "bar" || dish?.section === "wine") {
    return {
      bg: "#F1E9DA",
      text: "rgba(22, 22, 9, 0.5)",
      muted: "#655E54",
      accent: "#8F7330",
      arch: "#F1E9DA",
    };
  }
  return null;
}

function dishSurfaceColors(dish) {
  const palette = dishPaletteFor(dish);
  return palette ? paletteColors(palette) : fallbackSurface(dish);
}

function dishPage() {
  return document.querySelector(".body--is-wine-page, .body--is-bar-page, .body--is-kitchen-page");
}

function setSurfaceTransitions(enabled) {
  const value = enabled ? "" : "none";
  const page = dishPage();
  [page, page?.querySelector(".navbar"), document.querySelector(".sidebar"), document.querySelector(".sidebar__menu-content"), document.querySelector(".card__center-align"), document.body]
    .filter(Boolean)
    .forEach((el) => {
      el.style.transition = value;
    });
}

function paintDishSurfaces(bg, arch) {
  const page = dishPage();
  if (page) {
    page.style.backgroundColor = bg;
    page.style.setProperty("--dub-dish-bg", bg);
  }
  const mobBar = page?.querySelector(".dlv-mobile-bar");
  if (mobBar) {
    mobBar.style.setProperty("--dub-dish-bg", bg);
    mobBar.style.backgroundColor = bg;
  }
  const navbar = page?.querySelector(".navbar");
  if (navbar) navbar.style.backgroundColor = bg;
  const center = document.querySelector(".card__center-align");
  if (center) {
    const shade = arch || center.style.getPropertyValue("--studio-bg").trim() || bg;
    center.style.backgroundColor = shade;
    center.style.setProperty("--studio-bg", shade);
  }
  const sidebar = document.querySelector(".sidebar");
  const menu = sidebar?.querySelector(".sidebar__menu-content");
  if (sidebar) {
    sidebar.style.backgroundColor = bg;
    const light = isLightColor(bg);
    sidebar.classList.toggle("is--on-light", light);
    const logoImg = sidebar.querySelector("a.sidebar__logo.is--maximized img.dub-sig");
    if (logoImg) logoImg.src = light ? state.data.brand.logoDark : state.data.brand.logoWhite;
  }
  if (menu) menu.style.backgroundColor = bg;
  document.body.style.backgroundColor = bg;
}

function paintedBackground(el) {
  let node = el;
  while (node) {
    const bg = getComputedStyle(node).backgroundColor;
    if (bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") return bg;
    node = node.parentElement;
  }
  return getComputedStyle(document.body).backgroundColor;
}

function isLightColor(color) {
  const channels = parseColorChannels(color);
  if (!channels) return false;
  const [r, g, b] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150;
}

function syncSidebarToCard() {
  const sidebar = document.querySelector(".sidebar");
  if (!sidebar) return;
  const menu = sidebar.querySelector(".sidebar__menu-content");
  const logoImg = sidebar.querySelector("a.sidebar__logo.is--maximized img.dub-sig");
  const info = document.querySelector("div.item__info-container");
  if (!info) {
    sidebar.classList.remove("is--on-light");
    sidebar.style.removeProperty("background-color");
    menu?.style.removeProperty("background-color");
    if (logoImg) logoImg.src = state.data.brand.logoWhite;
    return;
  }
  const bg = paintedBackground(info);
  sidebar.style.backgroundColor = bg;
  if (menu) menu.style.backgroundColor = bg;
  const light = isLightColor(bg);
  sidebar.classList.toggle("is--on-light", light);
  if (logoImg) logoImg.src = light ? state.data.brand.logoDark : state.data.brand.logoWhite;
}

function applyWinePalette(dish) {
  const page = document.querySelector(".body--is-wine-page, .body--is-bar-page, .body--is-kitchen-page");
  if (!page) return;
  const palette = isBottleDish(dish) ? dish.palette : dish?.section === "kitchen" ? kitchenPalette(dish) : null;
  if (!palette) {
    page.removeAttribute("data-theme");
    page.style.removeProperty("--wine-detail-bg");
    page.style.removeProperty("--wine-text");
    page.style.removeProperty("--wine-muted");
    page.style.removeProperty("--wine-accent");
    page.style.removeProperty("--kitchen-arch-bg");
    return;
  }
  const dark = palette.theme === "dark";
  const colors = paletteColors(palette);
  page.dataset.theme = dark ? "dark" : "light";
  page.style.setProperty("--wine-detail-bg", colors.bg);
  page.style.setProperty("--wine-text", colors.text);
  page.style.setProperty("--wine-muted", colors.muted);
  page.style.setProperty("--wine-accent", colors.accent);
  if (dish?.section === "kitchen") page.style.setProperty("--kitchen-arch-bg", colors.arch);
  else page.style.removeProperty("--kitchen-arch-bg");
  document.body.style.backgroundColor = colors.bg;
  page.style.setProperty("--dub-dish-bg", colors.bg);
  const paletteMobBar = page.querySelector(".dlv-mobile-bar");
  if (paletteMobBar) {
    paletteMobBar.style.setProperty("--dub-dish-bg", colors.bg);
    paletteMobBar.style.backgroundColor = colors.bg;
  }
  const center = document.querySelector(".card__center-align");
  if (center) {
    const archColor = dish?.section === "kitchen" ? colors.arch : kitchenArchShade(studioBg(dish, "detail"), palette.theme === "dark");
    center.style.setProperty("--studio-bg", archColor);
    center.style.backgroundColor = archColor;
  }
}

function tweenDishBackground(dish, duration = 1) {
  const page = dishPage();
  const next = dishSurfaceColors(dish);
  if (!page || !next) return;
  if (!gsapReady()) {
    applyWinePalette(dish);
    syncSidebarToCard();
    return;
  }
  setSurfaceTransitions(false);
  const from = {
    bg: page.style.getPropertyValue("--wine-detail-bg").trim() || getComputedStyle(page).backgroundColor,
    text: page.style.getPropertyValue("--wine-text").trim() || getComputedStyle(page).color,
    muted: page.style.getPropertyValue("--wine-muted").trim() || next.muted,
    accent: page.style.getPropertyValue("--wine-accent").trim() || next.accent,
    arch:
      document.querySelector(".card__center-align")?.style.backgroundColor ||
      document.querySelector(".card__center-align")?.style.getPropertyValue("--studio-bg").trim() ||
      page.style.getPropertyValue("--kitchen-arch-bg").trim() ||
      getComputedStyle(document.querySelector(".card__center-align") || page).backgroundColor,
  };
  const mixBg = gsap.utils.interpolate(from.bg, next.bg);
  const mixText = gsap.utils.interpolate(from.text, next.text);
  const mixMuted = gsap.utils.interpolate(from.muted, next.muted);
  const mixAccent = gsap.utils.interpolate(from.accent, next.accent);
  const mixArch = gsap.utils.interpolate(from.arch, next.arch);
  gsap.to(
    { t: 0 },
    {
      t: 1,
      duration,
      ease: "power1.inOut",
      onUpdate() {
        const t = this.ratio;
        const bg = mixBg(t);
        const arch = mixArch(t);
        page.style.setProperty("--wine-detail-bg", bg);
        page.style.setProperty("--wine-text", mixText(t));
        page.style.setProperty("--wine-muted", mixMuted(t));
        page.style.setProperty("--wine-accent", mixAccent(t));
        if (dish?.section === "kitchen") page.style.setProperty("--kitchen-arch-bg", arch);
        paintDishSurfaces(bg, arch);
      },
      onComplete() {
        setSurfaceTransitions(true);
      },
    }
  );
}

function sidebar(active) {
  const items = visibleSections()
    .map((s) => {
      const current = s.id === active ? ' aria-current="page" class="sidebar__menu-item w-inline-block w--current"' : ' class="sidebar__menu-item w-inline-block"';
      return `<li><a id="${s.id}-link" href="${s.href}"${current}><div class="sidebar__link-text is--out">${sectionTitle(s)}</div></a></li>`;
    })
    .join("");
  const currentLang = lang();
  return `
    <div class="sidebar">
      <div class="sidebar__content">
        <div class="sidebar__mobile-btn w-embed"></div>
        <a href="/" class="sidebar__logo is--maximized is--out" aria-label="Дубровский">${sidebarLogo()}</a>
        <div class="sidebar__menu-content">
          <ul role="list" class="sidebar__menu w-list-unstyled">
            <li><a href="${BASE}/" class="sidebar__logo is--mobile">${logo("white")}</a></li>
            ${items}
          </ul>
        </div>
        <div class="sidebar__options">
          <a id="search-link" href="${BASE}/search" class="sidebar__menu-item is--options w-inline-block">
            <div class="sidebar__link-text is--option is--out">${ui("search")}</div>
          </a>
          <div class="sidebar__menu-item is--options language">
            <button type="button" class="sidebar__link-language${currentLang === "ru" ? " active" : ""}" data-lang="ru">RU</button>
            <p class="sidebar__link-language separator">|</p>
            <button type="button" class="sidebar__link-language${currentLang === "en" ? " active" : ""}" data-lang="en">EN</button>
            <p class="sidebar__link-language separator">|</p>
            <button type="button" class="sidebar__link-language${currentLang === "ch" ? " active" : ""}" data-lang="ch">CH</button>
          </div>
        </div>
      </div>
    </div>`;
}

function navbar(section, showLayout, activeCat, overrideCats) {
  const catList = Array.isArray(overrideCats) ? overrideCats : (section.categories || []);
  const selected = activeCat || (!state.showAll && (state.category || catList[0]?.id));
  const cats = catList
    .map((c) => {
      const active = selected === c.id ? " is--active" : "";
      return `<li class="categories__name-list-item"><p class="categories__name is--kitchen${active}" data-cat="${escAttr(c.id)}">${catTitle(c)}</p></li>`;
    })
    .join("");
  const layout = showLayout
    ? `<div class="navbar__layout-btns">
        <div layoutbtn="smallCards" class="navbar__layout-btn w-embed${state.layout === "grid" ? " is--active" : ""}">${ICONS.list}</div>
        <div layoutbtn="bigCards" class="navbar__layout-btn w-embed${state.layout === "list" ? " is--active" : ""}">${ICONS.grid}</div>
      </div>`
    : "";
  return `<div class="navbar kitchen-navbar"><ul role="list" class="categories__name-list w-list-unstyled">${cats}</ul>${layout}</div>`;
}

function cardHtml(dish, index) {
  const pos = state.layout === "grid" ? " is--card-position" : "";
  const fit = dish.section === "wine" ? " is--wine" : dish.section === "bar" ? " is--bar" : dish.section === "kitchen" ? " is--kitchen" : "";
  const photoClass = dish.section === "kitchen" ? "kitchen-card__photo" : dish.section === "wine" ? "wine-card__photo" : "bar-card__photo";
  const cardBg = `;${studioStyle(studioBg(dish))}`;
  const studio = " is--studio";
  const tea = teaBg(dish) ? " is--tea" : "";
  const imgLoading = index < 6 ? "eager" : "lazy";
  const bg = dish.photo
    ? `<div class="item__image is--bg${fit}${studio}${tea}"${cardPhotoStyle(dish.photo, cardBg)}><img class="${photoClass}" src="${dubAsset(dish.photo)}" alt="" loading="${imgLoading}" decoding="async"></div>`
    : `<div class="item__image is--bg is--studio"${cardPhotoStyle("", cardBg)}></div>`;
  return `
    <div role="listitem" class="category__item--new is--recommendation item-parent is--new is--kitchen w-dyn-item" style="animation-delay:${Math.min(index, 8) * 0.05}s">
      <a href="${dishPath(dish)}" class="list__tooltip-container w-inline-block">
        <div class="list__tooltip"><p class="list__tooltip-text">${ui("details")}</p></div>
      </a>
      <div positionvalue="cardsPosition" class="category__item-link to-hover is--item is--new${pos}">
        <div class="new-item__bg item-bg-parent is--new">${bg}</div>
        <div class="recom-item__info is--new">
          <h2 class="catalog__item-name is--new">${dishName(dish)}</h2>
          <p class="catalog__item-description">${dishDesc(dish)}</p>
            <div class="catalog-item__price-container is--new is--recom">
            <div class="catalog__item-price w-embed"><h2 class="catalog__item-price is--recommend is--price">${priceLabel(dish)}</h2></div>
            ${plusBtn(dish.id)}
          </div>
        </div>
      </div>
      <div positionvalue="cardsPosition" class="category__item-link to-hover is--item is--new-small is--cards${pos}">
        <div class="new-item__bg item-bg-parent is--hookah is--fruit is--card-position">${bg}</div>
        <div class="recom-item__info is--hookah is--fruit">
          <h2 class="catalog__item-name is--new-recommended is--card-position">${dishName(dish)}</h2>
          <p class="catalog__item-description is--list-card">${dishDesc(dish)}</p>
            <div class="catalog-item__price-container is--recom is--hookah is--card-position">
            <div class="catalog__item-price w-embed"><h2 class="catalog__item-price is--recommend is--price">${priceLabel(dish)}</h2></div>
            ${plusBtn(dish.id)}
          </div>
        </div>
      </div>
      <a href="${dishPath(dish)}" class="category-item__link-block to-hover w-inline-block"></a>
    </div>`;
}

function searchPanel() {
  const q = state.query.trim().toLowerCase();
  const hits = !q
    ? []
    : allDishes().filter((d) => (!isDeliveryMode() || !isAlcoholicDish(d)) && matchesSearchQuery(d, q));
  const list = hits.length
    ? hits
        .slice(0, 40)
        .map((d) => `<a href="${dishPath(d)}"><span>${dishName(d)}</span><span>${priceLabel(d)}</span></a>`)
        .join("")
    : q
      ? `<p class="dub-empty">${ui("searchEmpty")}</p>`
      : `<p class="dub-empty">${ui("searchHint")}</p>`;
  return `
    <div class="dub-search${state.searchOpen ? " is-open" : ""}" id="search-panel">
      <div class="dub-search__bar">
        <h2 class="dub-search__title">${ui("search")}</h2>
        <button type="button" class="dub-search__close" id="search-close">${ui("close")}</button>
      </div>
      <input id="search-input" type="search" placeholder="${ui("searchPlaceholder")}" value="${state.query.replace(/"/g, "\x26quot;")}" />
      <div class="dub-search__results">${list}</div>
    </div>`;
}

function dineInSaveLabel() {
  const l = lang();
  if (l === "en") return "Show to waiter";
  if (l === "ch") return "出示给服务员";
  return "Показать официанту";
}

function dineInPanelText(key) {
  const l = lang();
  const dict = {
    ru: { title: "Корзина", sub: "Заказ в зале — покажите его официанту", items: "Состав заказа", clear: "Очистить", empty: "Корзина пока пуста. Добавьте блюда из меню.", toMenu: "Перейти к меню" },
    en: { title: "Cart", sub: "Dine-in order — show it to your waiter", items: "Your order", clear: "Clear", empty: "Your cart is empty. Add dishes from the menu.", toMenu: "Go to menu" },
    ch: { title: "购物车", sub: "堂食订单 — 请向服务员出示", items: "订单内容", clear: "清空", empty: "购物车是空的，请从菜单中添加菜品。", toMenu: "返回菜单" },
  };
  return (dict[l] || dict.ru)[key];
}

function dineInCountLabel(n) {
  const l = lang();
  if (l === "en") return n === 1 ? "1 item" : `${n} items`;
  if (l === "ch") return `${n} 份`;
  const m10 = n % 10, m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? "блюдо" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "блюда" : "блюд";
  return `${n} ${word}`;
}

function orderPanel() {
  const entries = Object.entries(state.cart).filter(([id, qty]) => dishById(id) && qty);
  const count = entries.reduce((sum, [, qty]) => sum + Number(qty || 0), 0);
  const rows = entries
    .map(([id, qty]) => {
      const dish = dishById(id);
      const photo = dish.photo ? `<img src="${dubAsset(dish.photo)}" alt="">` : "";
      const weight = dish.weight ? `${dish.weight} ${ui("grams")}` : "";
      const line = typeof dish.price === "number" ? dish.price * qty : 0;
      return `<div class="dlv-row" data-order-id="${id}">
        <div class="dlv-thumb">${photo}</div>
        <div><div class="dlv-row__name">${dishName(dish)}</div>${weight ? `<div class="dlv-row__meta">${weight}</div>` : ""}</div>
        <div class="dlv-stepper dlv-stepper--sm">
          <button type="button" class="dlv-stepper__btn" data-order-qty="-1" data-order-id="${id}" aria-label="−">−</button>
          <span class="dlv-stepper__num">${qty}</span>
          <button type="button" class="dlv-stepper__btn" data-order-qty="1" data-order-id="${id}" aria-label="+">+</button>
        </div>
        <div class="dlv-row__price">${line.toLocaleString("ru-RU")} ₽</div>
      </div>`;
    })
    .join("");
  const total = entries.reduce((sum, [id, qty]) => {
    const dish = dishById(id);
    return sum + (dish && typeof dish.price === "number" ? dish.price * qty : 0);
  }, 0);
  return `
    <div class="dub-order dub-order--drawer${state.orderOpen ? " is-open" : ""}" id="order-panel">
      <div class="dub-order__dim" data-dub-order-close></div>
      <aside class="dlv-drawer dub-order__sheet" role="dialog" aria-modal="true">
        <div class="dlv-drawer__handle" aria-hidden="true"></div>
        <div class="dlv-drawer__bar">
          <div>
            <h2 class="dlv-drawer__title">${dineInPanelText("title")}</h2>
            <p class="dlv-drawer__sub">${dineInPanelText("sub")}</p>
          </div>
          <button type="button" class="dlv-drawer__close" id="order-close">${ui("close")}</button>
        </div>
        <div class="dlv-drawer__body">
          <section class="dlv-sec">
            <div class="dlv-sec__head">
              <h3 class="dlv-sec__title">${dineInPanelText("items")}</h3>
              <span class="dlv-sec__hint">${dineInCountLabel(count)}</span>
            </div>
            ${rows || `<div class="dlv-empty-box"><p class="dlv-empty-box__text">${dineInPanelText("empty")}</p><button type="button" class="dlv-pay-btn dlv-pay-btn--ghost" data-dub-order-close>${dineInPanelText("toMenu")}</button></div>`}
          </section>
          ${rows ? `<div class="dlv-drawer__foot dub-order__foot">
            <div class="dlv-sum">
              <div class="dlv-sum__line dlv-sum__line--total"><span>${ui("orderTotal")}</span><span>${total.toLocaleString("ru-RU")} ₽</span></div>
            </div>
            <div class="dub-order__save">
              <button type="button" class="dlv-pay-btn dub-order__save-btn" data-dub-show-waiter>${dineInSaveLabel()}</button>
              <button type="button" class="dlv-pay-btn dlv-pay-btn--ghost dub-order__clear-btn" data-dub-clear-dinein>${dineInPanelText("clear")}</button>
              <p class="dub-order__save-msg" data-dub-save-msg hidden></p>
            </div>
          </div>` : ""}
        </div>
      </aside>
    </div>`;
}

function closeSearch() {
  state.searchOpen = false;
  state.query = "";
  const route = parseRoute();
  if (route.page === "search") {
    go(`${BASE}/kitchen`);
    return;
  }
  closeOverlay($("#search-panel"));
  const input = $("#search-input");
  if (input) input.value = "";
}

function openOverlay(panel) {
  if (!panel) return;
  panel.classList.add("is-open");
}

function closeOverlay(panel) {
  if (!panel) return;
  panel.classList.remove("is-open");
}

function fadeSwap(update) {
  const app = $("#app");
  if (!gsapReady() || !app) {
    update();
    return;
  }
  if (state.animating) return;
  state.animating = true;
  ensureEases();
  gsap.to(app, {
    opacity: 0,
    duration: 0.4,
    ease: "power1.inOut",
    onComplete() {
      update();
      const next = $("#app");
      if (!next) {
        state.animating = false;
        return;
      }
      gsap.fromTo(
        next,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.4,
          ease: "power1.inOut",
          onComplete() {
            state.animating = false;
          },
        }
      );
    },
  });
}

function renderHome() {
  document.body.className = "";
  document.body.removeAttribute("style");
  const cols = HOME_BLOCKS.map((block) => {
    const title = homeBlockTitle(block);
    const photoLow = block.id === "hot" || block.id === "desserts";
    const photoClass = photoLow ? "section__image-container is--home is--centered" : "section__image-container is--home";
    const photoStyle = photoLow ? ' style="top:13.8rem"' : ' style="top:0"';
    const linkStyle = photoLow ? ' style="margin-top:3.1rem"' : "";
    return `
      <a href="${block.href}" class="main__section is--${block.id} w-inline-block" style="background-color:${block.color}">
        ${block.photo ? `<div class="${photoClass}"${photoStyle}><img src="${dubAsset(block.photo)}" alt=""></div>` : ""}
        <div class="section__link is--centered"${linkStyle}><h3>${title}</h3><div class="section__arrow-icon w-embed">${ICONS.arrow}</div></div>
        <h2 id="${block.id}-title" class="title is--main">${homeTitleLetter(title)}</h2>
      </a>`;
  }).join("");
  $("#app").innerHTML = `
    <div class="main">
      <div class="main__hero">
        <div class="hero__logo"><a href="https://dubrest.ru/" class="hero__logo-link" aria-label="Дубровский">${heroLogo()}</a></div>
        ${langSwitchHtml("dub-lang--home dub-lang--desktop-home")}
      </div>
      <div class="sections-container">${cols}</div>
      ${phoneHomeHtml()}
    </div>`;
  bindHomeHover();
}

function compactMenu() {
  return window.matchMedia("(max-width: 1023px)").matches;
}

function phoneMenu() {
  return window.matchMedia("(max-width: 767px)").matches;
}

function isDesktopScrollMenu() {
  return window.innerWidth >= 1200;
}

function escAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isDeliveryMode() {
  try {
    if (window.DUBROVSKY_DELIVERY && typeof window.DUBROVSKY_DELIVERY.getState === "function") {
      return window.DUBROVSKY_DELIVERY.getState().mode === "delivery";
    }
    if (document.body && document.body.classList.contains("is--dlv-delivery")) return true;
    const qm = new URLSearchParams(location.search).get("mode");
    if (qm === "delivery") return true;
    if (qm === "dinein") return false;
    return sessionStorage.getItem("dub-delivery-mode") === "delivery";
  } catch {
    return false;
  }
}

function isAlcoholicDish(dish) {
  if (!dish) return false;
  if (window.DUBROVSKY_DELIVERY && typeof window.DUBROVSKY_DELIVERY.isAlcoholicDish === "function") {
    return window.DUBROVSKY_DELIVERY.isAlcoholicDish(dish);
  }
  if (dish.section === "wine") return true;
  if (dish.section === "kitchen") return dish.id === "царский-борщ-с-водкой";
  const cat = String(dish.category || "").toUpperCase();
  const grp = String(dish.group || "").toUpperCase();
  if (dish.section === "bar") {
    if (grp === "БЕЗАЛКОГОЛЬНЫЕ НАПИТКИ" || grp === "ГОРЯЧИЕ НАПИТКИ") return false;
    if (cat.includes("БЕЗАЛКОГОЛЬН")) return false;
    return true;
  }
  return false;
}

function visibleSections() {
  const sections = (state.data && state.data.sections) || [];
  if (!isDeliveryMode()) return sections;
  return sections.filter((s) => s.id !== "wine");
}

function matchesSearchQuery(dish, rawQuery) {
  const q = String(rawQuery || "").trim().toLowerCase();
  if (!q) return true;
  const sec = sectionById(dish.section);
  const catObj = sec ? (sec.categories || []).find((c) => c.id === dish.category) : null;
  const hay = [
    dishName(dish),
    dishDesc(dish),
    dishComposition(dish),
    dish.name,
    dish.description,
    dish.composition,
    dish.category,
    catObj ? catTitle(catObj) : "",
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

function visibleCategoryGroups(section) {
  const delivery = isDeliveryMode();
  const q = String(state.query || "").trim();
  const groups = [];
  for (const cat of section.categories || []) {
    const items = (section.dishes || []).filter(
      (d) =>
        d.category === cat.id &&
        (!delivery || !isAlcoholicDish(d)) &&
        (!q || matchesSearchQuery(d, q))
    );
    if (items.length > 0) {
      groups.push({ cat, dishes: items });
    }
  }
  return groups;
}

function desktopSearchBarHtml(section, matchCount) {
  if (!state.desktopSearchOpen && !state.query.trim()) return "";
  const q = escAttr(state.query);
  const countLabel = state.query.trim()
    ? `<span class="dub-desktop-search__count">${matchCount}</span>`
    : "";
  return `
    <div class="dub-desktop-search" id="dub-desktop-search">
      <div class="dub-desktop-search__inner">
        <input id="dub-desktop-search-input" class="dub-desktop-search__input" type="search" placeholder="${escAttr(ui("searchPlaceholder"))}" value="${q}" autocomplete="off" />
        ${countLabel}
        <button type="button" class="dub-desktop-search__close" id="dub-desktop-search-close" aria-label="${escAttr(ui("close"))}">×</button>
      </div>
    </div>`;
}

function phoneHomeHtml() {
  const bandColors = { snacks: "#8A867C", hot: "#1E3524", drinks: "#8E6C34", desserts: "#896649", wine: "#5E232B" };
  const bands = HOME_BLOCKS.map((block) => {
    const title = homeBlockTitle(block);
    return '<a href="' + block.href + '" class="dub-phone-band is--' + block.id + '" style="background:' + (bandColors[block.id] || block.color) + '">'
      + '<span class="dub-phone-band__content"><span class="dub-phone-band__title">' + title + '</span><span class="dub-phone-band__arrow" aria-hidden="true">' + ICONS.arrow + '</span></span>'
      + '<span class="dub-phone-band__letter" aria-hidden="true">' + homeTitleLetter(title) + '</span>'
      + '</a>';
  }).join("");
  return '<div class="dub-phone-home">'
    + '<div class="dub-phone-home__top">'
    + '<a href="https://dubrest.ru/" class="dub-phone-home__crest" aria-label="Дубровский">' + heroLogo() + '</a>'
    + langSwitchHtml("dub-lang--home")
    + '</div>'
    + '<div class="dub-phone-home__bands">' + bands + '</div>'
    + '</div>';
}

function langSwitchHtml(extraClass) {
  const current = lang();
  const btn = (code, label) =>
    '<button type="button" class="dub-lang__btn' + (current === code ? " is--active" : "") + '" data-lang="' + code + '" aria-pressed="' + (current === code ? "true" : "false") + '">' + label + "</button>";
  return '<div class="dub-lang' + (extraClass ? " " + extraClass : "") + '" role="group" aria-label="RU / EN / CH">'
    + btn("ru", "RU")
    + '<span class="dub-lang__sep" aria-hidden="true">/</span>'
    + btn("en", "EN")
    + '<span class="dub-lang__sep" aria-hidden="true">/</span>'
    + btn("ch", "CH")
    + "</div>";
}

function mobileBrandHeaderHtml(opts) {
  // Compact phone header: official calligraphic "Дубровский" wordmark (mask of sig PNG, no portrait), centred,
  // with the working RU / EN / CH switch on the right. Logo target = desktop sidebar logo (href="/" -> main site).
  // On dish cards the switch moves to the "← back to catalog" row, so the logo stays alone in the centre.
  const noLang = Boolean(opts && opts.noLang);
  return '<div class="dub-mobile-brand' + (noLang ? " dub-mobile-brand--nolang" : "") + '">'
    + '<a href="/" class="dub-mobile-brand__logo" aria-label="' + ui("brand") + '"><span class="dub-mobile-brand__sig" aria-hidden="true"></span></a>'
    + (noLang ? "" : langSwitchHtml("dub-lang--header"))
    + "</div>";
}

function phoneOrderHtml() {
  // Старая текстовая ссылка «заказ» убрана: на карточке блюда на её месте (справа в строке
  // «← вернуться в каталог») стоит переключатель RU / EN / CH, а корзина открывается кнопкой «Корзина».
  return phoneMenu() ? langSwitchHtml("dub-lang--header dub-lang--dish") : "";
}

function sectionBarHtml(active) {
  const links = visibleSections()
    .map((section) => {
      const current = section.id === active ? " is--current" : "";
      return `<a href="${section.href}" class="dub-section-bar__link${current}">${sectionTitle(section)}</a>`;
    })
    .join('<span class="dub-section-bar__dot">·</span>');
  return phoneMenu()
    ? `<nav class="dub-section-bar" aria-label="Разделы">${links}<span class="dub-section-bar__tools">${langSwitchHtml("dub-lang--bar")}<a href="${BASE}/search" class="dub-section-bar__search" id="search-link-bar">${ui("search")}</a></span></nav>`
    : "";
}

function counterLabel(value) {
  const text = String(value);
  return compactMenu() ? text.padStart(2, "0") : text;
}

function bindHomeHover() {
  const sections = [...document.querySelectorAll(".main__section")];
  const container = $(".sections-container");
  if (!container) return;
  container.addEventListener("mouseleave", () => {
    sections.forEach((sec) => {
      sec.classList.remove("is--opened");
    });
  });
  sections.forEach((section) => {
    section.addEventListener("mouseenter", () => {
      sections.forEach((sec) => {
        sec.classList.toggle("is--opened", sec === section);
      });
    });
  });
}

function filteredDishes(section) {
  if (state.showAll) return section.dishes;
  const cat = state.category || section.categories[0]?.id;
  return section.dishes.filter((d) => !cat || d.category === cat);
}

let desktopScrollSpyHandler = null;
let desktopScrollSpyRaf = 0;
let desktopScrollSpyLockUntil = 0;

let desktopFixedHeaderObserver = null;
let desktopFixedHeaderFrame = 0;

function desktopHeaderHeight() {
  if (!isDesktopScrollMenu()) {
    const head = document.querySelector(".body--is-categories.is--desktop-scroll.is--compact-scroll .dub-compact-head");
    if (head) return Math.ceil(Math.max(head.getBoundingClientRect().height, head.getBoundingClientRect().bottom));
  }
  const nav = document.querySelector(".body--is-categories.is--desktop-scroll .navbar.kitchen-navbar");
  if (nav) return Math.ceil(Math.max(nav.getBoundingClientRect().height, nav.getBoundingClientRect().bottom));
  return 50;
}

function syncDesktopFixedHeader() {
  const root = document.querySelector(".body--is-categories.is--desktop-scroll");
  if (!root) return;
  const compact = !isDesktopScrollMenu();
  const nav = compact ? root.querySelector(".dub-compact-head") : root.querySelector(".navbar.kitchen-navbar");
  const side = root.querySelector(":scope > .sidebar");
  if (!nav) return;
  if (!compact) {
    const sideWidth = side ? side.getBoundingClientRect().right : 176;
    const left = (sideWidth > 0 ? sideWidth : 176) + "px";
    if (root.style.getPropertyValue("--dub-fixed-sidebar-width") !== left) {
      root.style.setProperty("--dub-fixed-sidebar-width", left);
    }
  }
  const height = Math.ceil(nav.getBoundingClientRect().height) + "px";
  if (root.style.getPropertyValue("--dub-fixed-header-height") !== height) {
    root.style.setProperty("--dub-fixed-header-height", height);
  }
}

function observeDesktopFixedHeader() {
  if (desktopFixedHeaderObserver) desktopFixedHeaderObserver.disconnect();
  syncDesktopFixedHeader();
  if (typeof ResizeObserver !== "undefined") {
    if (!desktopFixedHeaderObserver) desktopFixedHeaderObserver = new ResizeObserver(syncDesktopFixedHeader);
    const root = document.querySelector(".body--is-categories.is--desktop-scroll");
    if (root) {
      const nav = root.querySelector(".navbar.kitchen-navbar");
      const head = root.querySelector(".dub-compact-head");
      const mob = root.querySelector(".dlv-mobile-bar");
      const side = root.querySelector(":scope > .sidebar");
      if (nav) desktopFixedHeaderObserver.observe(nav);
      if (head) desktopFixedHeaderObserver.observe(head);
      if (mob) desktopFixedHeaderObserver.observe(mob);
      if (side) desktopFixedHeaderObserver.observe(side);
    }
  }
  cancelAnimationFrame(desktopFixedHeaderFrame);
  desktopFixedHeaderFrame = requestAnimationFrame(() => {
    desktopFixedHeaderFrame = 0;
    syncDesktopFixedHeader();
  });
}
window.addEventListener("resize", syncDesktopFixedHeader);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncDesktopFixedHeader);

function cleanupDesktopScrollSpy() {
  if (desktopFixedHeaderObserver) desktopFixedHeaderObserver.disconnect();
  cancelDesktopSmoothScroll();
  if (desktopScrollSpyHandler) {
    window.removeEventListener("scroll", desktopScrollSpyHandler);
    desktopScrollSpyHandler = null;
  }
  if (desktopScrollSpyRaf) {
    cancelAnimationFrame(desktopScrollSpyRaf);
    desktopScrollSpyRaf = 0;
  }
}

let desktopSmoothScrollRaf = 0;

function cancelDesktopSmoothScroll() {
  if (desktopSmoothScrollRaf) {
    cancelAnimationFrame(desktopSmoothScrollRaf);
    desktopSmoothScrollRaf = 0;
  }
}

function scrollToDesktopCategory(catId, smooth = true) {
  cancelDesktopSmoothScroll();
  const sections = [...document.querySelectorAll(".dub-cat-section")];
  const target = sections.find((el) => el.dataset.cat === catId);
  if (!target) return;
  const getTargetY = () => {
    syncDesktopFixedHeader();
    const navH = desktopHeaderHeight();
    const offset = navH + 20;
    const raw = Math.round(target.getBoundingClientRect().top + window.scrollY - offset);
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(0, Math.min(maxY, raw));
  };
  if (!smooth) {
    desktopScrollSpyLockUntil = Date.now() + 150;
    window.scrollTo(0, getTargetY());
    return;
  }
  const startY = window.scrollY;
  const endY = getTargetY();
  const dist = endY - startY;
  if (Math.abs(dist) < 4) {
    window.scrollTo(0, endY);
    return;
  }
  const duration = Math.min(620, Math.max(260, Math.round(Math.abs(dist) * 0.08)));
  const startTime = performance.now();
  desktopScrollSpyLockUntil = Date.now() + duration + 250;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const step = (now) => {
    const p = Math.min(1, (now - startTime) / duration);
    const currentEndY = getTargetY();
    const y = Math.round(startY + (currentEndY - startY) * easeOutCubic(p));
    window.scrollTo(0, y);
    if (p < 1) {
      desktopSmoothScrollRaf = requestAnimationFrame(step);
    } else {
      desktopSmoothScrollRaf = 0;
      window.scrollTo(0, getTargetY());
      desktopScrollSpyLockUntil = Date.now() + 180;
      setActiveDesktopCategory(catId, true);
    }
  };
  desktopSmoothScrollRaf = requestAnimationFrame(step);
}

function setActiveDesktopCategory(catId, smoothBar = true) {
  if (!catId) return;
  state.category = catId;
  document.querySelectorAll(".categories__name").forEach((el) => {
    el.classList.toggle("is--active", el.dataset.cat === catId);
  });
  revealActiveCategory(smoothBar);
}

function renderCatalog(sectionId) {
  cleanupDesktopScrollSpy();
  if (isDeliveryMode() && sectionId === "wine") {
    const kitchen = sectionById("kitchen");
    if (kitchen) {
      replaceMenuUrl(kitchen.href);
      renderCatalog("kitchen");
      return;
    }
  }
  const section = sectionById(sectionId);
  const queryCat = new URLSearchParams(routeState().query).get("cat");
  let initialScrollCat = null;
  if (queryCat) {
    const resolved = resolveCategory(section, queryCat);
    if (resolved.id) {
      state.showAll = false;
      state.category = resolved.id;
      state.group = null;
      initialScrollCat = resolved.id;
    } else {
      const group = kitchenGroupFromAlias(section, queryCat);
      if (group) {
        state.group = Object.keys(KITCHEN_GROUPS).find((id) => KITCHEN_GROUPS[id] === group) || null;
        state.showAll = false;
        if (!group.cats.includes(state.category)) state.category = group.cats[0];
        initialScrollCat = state.category;
      } else {
        state.showAll = resolved.all;
        state.category = resolved.id;
        state.group = null;
      }
    }
  } else {
    state.group = null;
    if (!state.showAll && (!state.category || !section.categories.some((c) => c.id === state.category))) {
      state.category = section.categories[0]?.id || null;
    }
  }
  if (!state.showAll && state.category && !section.categories.some((c) => c.id === state.category)) {
    state.category = section.categories[0]?.id || null;
  }

  const pos = state.layout === "grid" ? " is--card-position" : "";
  const categoryScroll = categoryListScroll();
  document.body.className = "";
  if (isDeliveryMode()) document.body.classList.add("is--dlv-delivery");
  document.body.style.overflow = "auto";
  paintBodyBackground("#131312");

  // All widths: continuous vertical scroll feed + fixed category header + scroll-spy
  {
    const compactScroll = !isDesktopScrollMenu();
    const groups = visibleCategoryGroups(section);
    const visibleCats = groups.map((g) => g.cat);
    const totalDishes = groups.reduce((sum, g) => sum + g.dishes.length, 0);
    if (!visibleCats.some((c) => c.id === state.category)) {
      state.category = visibleCats[0]?.id || null;
    }
    let globalIdx = 0;
    const feedHtml = groups.length
      ? groups
          .map((g, idx) => {
            const cardsHtml = g.dishes.map((d) => cardHtml(d, globalIdx++)).join("");
            return `
              <section class="dub-cat-section" data-cat="${escAttr(g.cat.id)}" id="dub-cat-${idx}">
                <div class="list__info-container">
                  <div class="list__section-title-container"><h2 class="list__section-title">${catTitle(g.cat)}</h2></div>
                </div>
                <div class="w-dyn-list"><div positionvalue="cardsPosition" role="list" class="category__list is--recommended is--new w-dyn-items${pos}">${cardsHtml}</div></div>
              </section>`;
          })
          .join("")
      : `<p class="dub-empty">${state.query.trim() ? ui("searchEmpty") : ui("emptySection")}</p>`;

    const headHtml = compactScroll
      ? `<div class="dub-compact-head">
          ${mobileBrandHeaderHtml({ noLang: phoneMenu() })}
          ${sectionBarHtml(section.id)}
          ${navbar(section, true, state.category, visibleCats)}
        </div>`
      : navbar(section, true, state.category, visibleCats);

    $("#app").innerHTML = `
      <div class="body--is-categories is--desktop-scroll${compactScroll ? " is--compact-scroll" : ""}">
        ${sidebar(section.id)}
        <div class="dub-catalog-main">
          ${headHtml}
          <div class="categories-items">
            ${compactScroll ? "" : desktopSearchBarHtml(section, totalDishes)}
            ${feedHtml}
          </div>
        </div>
      </div>
      ${searchPanel()}
      ${orderPanel()}`;

    observeDesktopFixedHeader();
    bindDesktopCatalog(section);
    bindCatalogPhotoHover();
    restoreCategoryListScroll(categoryScroll);
    revealActiveCategory(false);
    revealCards();
    fitCardPhotos();
    if (initialScrollCat && visibleCats.some((c) => c.id === initialScrollCat)) {
      requestAnimationFrame(() => {
        setActiveDesktopCategory(initialScrollCat, false);
        scrollToDesktopCategory(initialScrollCat, false);
      });
    }
    return;
  }

  // Tablet / Phone (< 1200px): untouched original layout
  const cat = state.showAll ? null : section.categories.find((c) => c.id === state.category) || section.categories[0];
  const dishes = filteredDishes(section);
  $("#app").innerHTML = `
    <div class="body--is-categories">
      ${mobileBrandHeaderHtml({ noLang: phoneMenu() })}
      ${sectionBarHtml(section.id)}
      ${navbar(section, true)}
      ${sidebar(section.id)}
      <div class="categories-items">
        <div class="list__info-container">
          <div class="list__section-title-container"><h2 class="list__section-title">${catTitle(cat) || sectionTitle(section)}</h2></div>
        </div>
        ${
          dishes.length
            ? `<div class="w-dyn-list"><div positionvalue="cardsPosition" role="list" class="category__list is--recommended is--new w-dyn-items${pos}">${dishes
                .map(cardHtml)
                .join("")}</div></div>`
            : `<p class="dub-empty">${ui("emptySection")}</p>`
        }
      </div>
    </div>
    ${searchPanel()}
    ${orderPanel()}`;
  bindCatalog(section);
  bindCatalogPhotoHover();
  restoreCategoryListScroll(categoryScroll);
  revealActiveCategory(false);
  revealCards();
  fitCardPhotos();
}

function categoryListScroll() {
  const list = document.querySelector("ul.categories__name-list");
  return list ? list.scrollLeft : 0;
}

function restoreCategoryListScroll(scrollLeft) {
  const list = document.querySelector("ul.categories__name-list");
  if (!list) return;
  list.style.paddingLeft = "";
  list.style.paddingRight = "";
  const max = Math.max(0, list.scrollWidth - list.clientWidth);
  list.scrollLeft = Math.max(0, Math.min(max, scrollLeft));
}

function revealActiveCategory(smooth = false) {
  const active = document.querySelector(".categories__name.is--active");
  const list = document.querySelector("ul.categories__name-list");
  const nav = document.querySelector(".navbar");
  if (!active) return;
  const scroller = list && list.scrollWidth > list.clientWidth + 1 ? list : nav;
  if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 1) return;
  const item = active.getBoundingClientRect();
  const box = scroller.getBoundingClientRect();
  const pad = 28;
  let nextLeft = scroller.scrollLeft;
  if (item.left < box.left + pad) {
    nextLeft -= box.left + pad - item.left;
  } else if (item.right > box.right - pad) {
    nextLeft += item.right - (box.right - pad);
  } else {
    return;
  }
  const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  nextLeft = Math.max(0, Math.min(max, nextLeft));
  if (smooth && typeof scroller.scrollTo === "function") {
    scroller.scrollTo({ left: nextLeft, behavior: "smooth" });
  } else {
    scroller.scrollLeft = nextLeft;
  }
}

function bindDesktopCatalog(section) {
  // 1. Anchor smooth-scroll on category click (never hides other categories)
  document.querySelectorAll(".categories__name").forEach((el) => {
    el.addEventListener("click", () => {
      const catId = el.dataset.cat;
      if (!catId) return;
      setActiveDesktopCategory(catId, true);
      scrollToDesktopCategory(catId, true);
      const slug = section.categories.find((c) => c.id === catId)?.slug || slugify(catId);
      replaceMenuUrl(`${section.href}?cat=${encodeURIComponent(slug)}`);
    });
  });

  // 2. Scroll-spy: highlight currently visible category & auto-scroll horizontal strip
  desktopScrollSpyHandler = () => {
    if (desktopScrollSpyRaf) return;
    desktopScrollSpyRaf = requestAnimationFrame(() => {
      desktopScrollSpyRaf = 0;
      if (Date.now() < desktopScrollSpyLockUntil) return;
      const sections = [...document.querySelectorAll(".dub-cat-section")];
      if (!sections.length) return;
      syncDesktopFixedHeader();
      const navH = desktopHeaderHeight();
      const threshold = navH + 36;
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      let currentCat = sections[0].dataset.cat;
      if (nearBottom) {
        currentCat = sections[sections.length - 1].dataset.cat;
      } else {
        for (const secEl of sections) {
          if (secEl.getBoundingClientRect().top <= threshold) {
            currentCat = secEl.dataset.cat;
          } else {
            break;
          }
        }
      }
      if (currentCat && currentCat !== state.category) {
        setActiveDesktopCategory(currentCat, true);
      }
    });
  };
  window.addEventListener("scroll", desktopScrollSpyHandler, { passive: true });

  // 3. Layout switcher (list / grid)
  document.querySelectorAll(".navbar__layout-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.animating) return;
      const nextLayout = btn.getAttribute("layoutbtn") === "smallCards" ? "grid" : "list";
      if (state.layout === nextLayout) return;
      const keepY = window.scrollY;
      state.layout = nextLayout;
      renderCatalog(section.id);
      window.scrollTo(0, keepY);
    });
  });

  // 4. Inline desktop search bar input & close
  const searchInput = $("#dub-desktop-search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      state.query = e.target.value;
      const pos = e.target.selectionStart || state.query.length;
      renderCatalog(section.id);
      const nextInput = $("#dub-desktop-search-input");
      if (nextInput) {
        nextInput.focus();
        try { nextInput.setSelectionRange(pos, pos); } catch {}
      }
    });
  }
  const searchClose = $("#dub-desktop-search-close");
  if (searchClose) {
    searchClose.addEventListener("click", (e) => {
      e.preventDefault();
      state.query = "";
      state.desktopSearchOpen = false;
      renderCatalog(section.id);
    });
  }

  bindChrome();

  // On desktop catalog, clicking sidebar "поиск" opens inline feed search
  const sidebarSearch = isDesktopScrollMenu() ? $("#search-link") : null;
  if (sidebarSearch) {
    const clone = sidebarSearch.cloneNode(true);
    sidebarSearch.replaceWith(clone);
    clone.addEventListener("click", (e) => {
      e.preventDefault();
      state.desktopSearchOpen = true;
      renderCatalog(section.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
      requestAnimationFrame(() => {
        $("#dub-desktop-search-input")?.focus();
      });
    });
  }
}

function bindCatalog(section) {
  document.querySelectorAll(".categories__name").forEach((el) => {
    el.addEventListener("click", () => {
      if (state.animating) return;
      const list = document.querySelector(".categories-items");
      const apply = () => {
        state.showAll = false;
        state.group = null;
        state.category = el.dataset.cat;
        const slug = section.categories.find((c) => c.id === el.dataset.cat)?.slug || slugify(el.dataset.cat);
        replaceMenuUrl(`${section.href}?cat=${encodeURIComponent(slug)}`);
        renderCatalog(section.id);
        const target = document.querySelector(".list__section-title");
        if (target) window.scrollTo(0, Math.max(0, target.getBoundingClientRect().top + window.scrollY - 200));
        const nextList = document.querySelector(".categories-items");
        if (nextList) {
          nextList.style.transition = "none";
          nextList.style.opacity = "0";
          void nextList.offsetWidth;
          nextList.style.transition = "opacity 0.5s ease-in-out";
          nextList.style.opacity = "1";
        }
      };
      if (!list) {
        apply();
        return;
      }
      state.animating = true;
      list.style.transition = "opacity 0.5s ease-in-out";
      list.style.opacity = "0";
      setTimeout(() => {
        apply();
        setTimeout(() => {
          state.animating = false;
        }, 500);
      }, 500);
    });
  });
  document.querySelectorAll(".navbar__layout-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.animating) return;
      const nextLayout = btn.getAttribute("layoutbtn") === "smallCards" ? "grid" : "list";
      if (state.layout === nextLayout) return;
      state.layout = nextLayout;
      const list = document.querySelector(".categories-items");
      if (!list) {
        renderCatalog(section.id);
        return;
      }
      state.animating = true;
      list.style.opacity = "0";
      setTimeout(() => {
        renderCatalog(section.id);
        const nextList = document.querySelector(".categories-items");
        if (nextList) {
          nextList.style.opacity = "0";
          requestAnimationFrame(() => {
            nextList.style.opacity = "1";
          });
        }
        setTimeout(() => {
          state.animating = false;
        }, 500);
      }, 500);
    });
  });
  bindChrome();
}

function kbjuValue(v) {
  if (v === null || v === undefined || v === "") return "—";
  return String(v).replace(".", ",");
}

function isMixedDrink(dish) {
  if (dish?.section !== "bar") return false;
  const cat = String(dish.category || "");
  return (
    cat.startsWith("КОКТЕЙЛИ") ||
    cat.includes("ЛИМОНАД") ||
    cat.includes("СМУЗИ") ||
    cat.includes("ФРЕШ") ||
    cat.includes("МОЛОЧН")
  );
}

function clampScore(n) {
  return Math.max(1, Math.min(5, Math.round(n)));
}

function textScore(text, words, base) {
  const hay = String(text || "").toLowerCase();
  let score = base;
  words.forEach(([word, delta]) => {
    if (hay.includes(word)) score += delta;
  });
  return clampScore(score);
}

function barTraits(dish) {
  const text = `${dish.name} ${dish.composition || ""} ${dish.description || ""} ${dish.category || ""}`;
  const cat = String(dish.category || "");
  let strength = 3;
  if (cat.includes("БЕЗАЛКОГОЛЬ") || cat.includes("ЛИМОНАД") || cat.includes("СМУЗИ") || cat.includes("ФРЕШ") || cat.includes("МОЛОЧН")) strength = 1;
  else if (cat.includes("СПРИТЦ") || cat.includes("ФИЗЗ")) strength = 2;
  else if (cat.includes("КЛАССИКА ВЕЧЕРА")) strength = 4;
  const sweetness = textScore(text, [["слад", 1], ["сироп", 1], ["мёд", 1], ["мед", 1], ["карамел", 1], ["ликёр", 1], ["ликер", 1], ["сух", -1], ["биттер", -1], ["кампари", -1]], 3);
  const intensity = textScore(text, [["копч", 1], ["кофе", 1], ["шоколад", 1], ["прян", 1], ["ягод", 1], ["цитрус", 1], ["лёгк", -1], ["легк", -1], ["содов", -1]], 3);
  return [
    [ui("strength"), strength],
    [ui("sweetness"), sweetness],
    [ui("intensity"), intensity],
  ];
}

function wineTraits(dish) {
  const text = `${dish.description || ""} ${dish.sweetness || ""} ${dish.style || ""} ${dish.grape || ""}`;
  const sweetMap = { сухое: 1, "полусухое": 2, "полусладкое": 4, сладкое: 5 };
  const sweetness = sweetMap[String(dish.sweetness || dish.style || "").toLowerCase()] || textScore(text, [["слад", 2], ["сух", -1]], 2);
  const red = String(dish.category || "").includes("КРАСН");
  return {
    facts: [
      [ui("wineFact"), dishName(dish)],
      [ui("country"), dish.country ? wineTerm(dish.country) : "—"],
      [ui("alcohol"), dish.alcohol || "—"],
      [ui("grape"), dish.grape ? wineTerm(dish.grape) : "—"],
    ],
    grades: [
      [ui("aroma"), textScore(text, [["аромат", 1], ["букет", 1], ["цветоч", 1]], 3), true],
      [ui("tannin"), red ? textScore(text, [["танин", 1], ["мягк", -1]], 3) : 1, true],
      [ui("acidity"), textScore(text, [["кисл", 1], ["свеж", 1], ["минерал", 1]], 3), false],
      [ui("sweetness"), sweetness, false],
      [ui("body"), textScore(text, [["плотн", 1], ["насыщ", 1], ["лёгк", -1], ["легк", -1]], red ? 4 : 3), false],
    ],
  };
}

function diamonds(score) {
  return `<div class="grade__stars is--bar">${[1, 2, 3, 4, 5]
    .map((n) => `<span class="grade__star-icon${n <= score ? " is--on" : ""}" aria-hidden="true"></span>`)
    .join("")}</div>`;
}

function archPhoto(dish) {
  return dish?.photoArch || dish?.photo || "";
}

function slideShift() {
  // Desktop: the centre arch column is 26.8056vw wide, so the outgoing slide travels exactly one arch width.
  // Phone: the arch is ~78-92vw wide, so use the arch width itself to keep the same desktop motion.
  if (phoneMenu()) {
    const arch = document.querySelector(".card__center-align");
    const w = arch ? arch.getBoundingClientRect().width : 0;
    if (w > 0) return w;
  }
  return window.innerWidth * 0.26805555555555554;
}

function alignMobileSlides() {
  if (!phoneMenu()) return;
  const current = document.querySelector(".card__center-align .kitchen__image-container.is--current, .card__center-align .bar__image-container.is--current, .card__center-align .wine__image-container.is--current");
  if (!current || !current.parentElement) return;
  const box = current.parentElement;
  const top = current.offsetTop;
  const left = current.offsetLeft;
  const width = current.offsetWidth;
  const height = current.offsetHeight;
  box.querySelectorAll(".kitchen__image-container.is--prev, .kitchen__image-container.is--next, .bar__image-container.is--prev, .bar__image-container.is--next, .wine__image-container.is--prev, .wine__image-container.is--next").forEach((el) => {
    el.style.top = top + "px";
    el.style.left = left + "px";
    el.style.right = "auto";
    el.style.bottom = "auto";
    el.style.width = width + "px";
    el.style.height = height + "px";
  });
}

function kitchenSlideHtml(dish, side) {
  const src = isKitchenPhoto(dish) ? kitchenDetailSrc(dish) : "";
  const bg = studioStyle(studioBg(dish, "detail"));
  return `
    <div class="kitchen__image-container is--${side}">
      <div class="kitchen__image-bg is--${side} is--studio" style="${bg};box-shadow:none;border:none;"></div>
      ${src ? `<img class="kitchen__image is--${side}" src="${dubAsset(src)}" alt="">` : ""}
    </div>`;
}

function categoryDishes(dish) {
  const section = sectionById(dish.section);
  const same = (section?.dishes || []).filter((item) => item.category === dish.category);
  return same.length ? same : section?.dishes || [];
}

function switchDishes(dish) {
  const section = sectionById(dish.section);
  if (dish?.section === "kitchen") return section?.dishes || [];
  return categoryDishes(dish);
}

function dishPageBackground(dish) {
  if (!dish) return "#F1E9DA";
  if (dish.section === "kitchen") return kitchenPalette(dish)?.detail_bg || dish.bg || "#d1d1c0";
  if (isBottleDish(dish)) return dish.palette?.detail_bg || "#F1E9DA";
  return dish.palette?.detail_bg || dish.bg || "#F1E9DA";
}

function paintBodyBackground(color) {
  document.body.style.backgroundColor = color || "#F1E9DA";
}

function paintSidebarBackground(color) {
  const sidebar = document.querySelector(".sidebar");
  if (!sidebar || !color) return;
  const menu = sidebar.querySelector(".sidebar__menu-content");
  sidebar.style.transition = "background-color 1s ease";
  sidebar.style.backgroundColor = color;
  if (menu) {
    menu.style.transition = "background-color 1s ease";
    menu.style.backgroundColor = color;
  }
}

function backgroundForUrl(url) {
  const nextId = dishIdFromUrl(url);
  if (nextId) return dishPageBackground(dishById(nextId));
  const path = String(url || "").split("?")[0];
  if (path.includes("/menu/kitchen") || path.includes("/menu/bar") || path.includes("/menu/wine") || path.includes("/menu/search")) {
    return "#131312";
  }
  return "#131312";
}

function barSlideHtml(dish, side) {
  const src = archPhoto(dish);
  const bg = studioStyle(studioBg(dish, "detail"));
  const tea = teaBg(dish) ? " is--tea" : "";
  return `<div class="bar__image-container is--${side} is--studio${tea}" style="${bg}">${
    src ? `<img class="bar-arch__photo${tea ? " is--tea" : ""}" src="${dubAsset(src)}" alt="">` : ""
  }</div>`;
}

function wineSlideHtml(dish, side) {
  const src = archPhoto(dish);
  const bg = studioStyle(studioBg(dish, "detail"));
  return `
    <div class="wine__image-container is--${side} is--studio" style="${bg}">
      ${src ? `<img class="wine-arch__photo" src="${dubAsset(src)}" alt="">` : ""}
    </div>`;
}

const ALLERGEN_I18N = {
  "молоко": { en: "milk", ch: "牛奶" },
  "лактоза": { en: "lactose", ch: "乳糖" },
  "глютен": { en: "gluten", ch: "麸质" },
  "яйца": { en: "eggs", ch: "鸡蛋" },
  "яйцо": { en: "egg", ch: "鸡蛋" },
  "горчица": { en: "mustard", ch: "芥末" },
  "рыба": { en: "fish", ch: "鱼类" },
  "соя": { en: "soy", ch: "大豆" },
  "кунжут": { en: "sesame", ch: "芝麻" },
  "орехи": { en: "nuts", ch: "坚果" },
  "арахис": { en: "peanuts", ch: "花生" },
  "ракообразные": { en: "crustaceans", ch: "甲壳类" },
  "моллюски": { en: "molluscs", ch: "软体类" },
  "морепродукты": { en: "seafood", ch: "海鲜" },
  "сульфиты": { en: "sulphites", ch: "亚硫酸盐" },
  "сельдерей": { en: "celery", ch: "芹菜" },
  "мёд": { en: "honey", ch: "蜂蜜" },
  "мед": { en: "honey", ch: "蜂蜜" },
  "цитрусовые": { en: "citrus", ch: "柑橘类" },
};

function allergenLabel(value) {
  const raw = String(value || "").trim();
  const l = lang();
  if (l === "ru") return raw;
  const hit = ALLERGEN_I18N[raw.toLowerCase()];
  return hit ? hit[l] : raw;
}

const WINE_TERMS = {"Австралия": {"en": "Australia", "ch": "澳大利亚"}, "Австрия": {"en": "Austria", "ch": "奥地利"}, "Аргентина": {"en": "Argentina", "ch": "阿根廷"}, "Беларусь": {"en": "Belarus", "ch": "白俄罗斯"}, "Великобритания": {"en": "United Kingdom", "ch": "英国"}, "Гватемала": {"en": "Guatemala", "ch": "危地马拉"}, "Германия": {"en": "Germany", "ch": "德国"}, "Грузия": {"en": "Georgia", "ch": "格鲁吉亚"}, "Доминикана": {"en": "Dominican Republic", "ch": "多米尼加"}, "Ирландия": {"en": "Ireland", "ch": "爱尔兰"}, "Испания": {"en": "Spain", "ch": "西班牙"}, "Италия": {"en": "Italy", "ch": "意大利"}, "Колумбия": {"en": "Colombia", "ch": "哥伦比亚"}, "Мексика": {"en": "Mexico", "ch": "墨西哥"}, "Новая Зеландия": {"en": "New Zealand", "ch": "新西兰"}, "Панама": {"en": "Panama", "ch": "巴拿马"}, "Португалия": {"en": "Portugal", "ch": "葡萄牙"}, "Россия": {"en": "Russia", "ch": "俄罗斯"}, "США": {"en": "USA", "ch": "美国"}, "Франция": {"en": "France", "ch": "法国"}, "Чили": {"en": "Chile", "ch": "智利"}, "Шампань (Франция)": {"en": "Champagne (France)", "ch": "香槟（法国）"}, "Шотландия": {"en": "Scotland", "ch": "苏格兰"}, "ЮАР": {"en": "South Africa", "ch": "南非"}, "Япония": {"en": "Japan", "ch": "日本"}, "Айрен": {"en": "Airén", "ch": "艾琳"}, "Александроули": {"en": "Alexandrouli", "ch": "亚历山德罗利"}, "Альбариньо": {"en": "Albariño", "ch": "阿尔巴利诺"}, "Вельшрислинг": {"en": "Welschriesling", "ch": "威尔施雷司令"}, "Вионье": {"en": "Viognier", "ch": "维欧尼"}, "Гарнача": {"en": "Garnacha", "ch": "歌海娜"}, "Гевюрцтраминер": {"en": "Gewürztraminer", "ch": "琼瑶浆"}, "Глера": {"en": "Glera", "ch": "格雷拉"}, "Гренаш": {"en": "Grenache", "ch": "歌海娜"}, "Грюнер Вельтлинер": {"en": "Grüner Veltliner", "ch": "绿维特利纳"}, "Зинфандель": {"en": "Zinfandel", "ch": "仙粉黛"}, "Каберне Совиньон": {"en": "Cabernet Sauvignon", "ch": "赤霞珠"}, "Каберне Фран": {"en": "Cabernet Franc", "ch": "品丽珠"}, "Канайоло": {"en": "Canaiolo", "ch": "卡奈奥罗"}, "Карменер": {"en": "Carménère", "ch": "佳美娜"}, "Кортезе": {"en": "Cortese", "ch": "科尔特泽"}, "Крахуна": {"en": "Krakhuna", "ch": "克拉胡纳"}, "Ламбруско Бьянко": {"en": "Lambrusco Bianco", "ch": "白朗布鲁斯科"}, "Лоурейру": {"en": "Loureiro", "ch": "劳雷罗"}, "Макабео": {"en": "Macabeo", "ch": "马卡贝奥"}, "Мальбек": {"en": "Malbec", "ch": "马尔贝克"}, "Мальвазия": {"en": "Malvasia", "ch": "玛尔维萨"}, "Мелон де Бургонь": {"en": "Melon de Bourgogne", "ch": "勃艮第香瓜"}, "Мерло": {"en": "Merlot", "ch": "梅洛"}, "Монастрель": {"en": "Monastrell", "ch": "慕合怀特"}, "Монтепульчано": {"en": "Montepulciano", "ch": "蒙帕塞诺"}, "Москатель Де Алехандрия": {"en": "Moscatel de Alejandría", "ch": "亚历山大麝香"}, "Москато Бьянко": {"en": "Moscato Bianco", "ch": "白麝香"}, "Москато Джалло": {"en": "Moscato Giallo", "ch": "黄麝香"}, "Муджуретули (купаж)": {"en": "Mujuretuli (blend)", "ch": "穆朱雷图利（混酿）"}, "Мурведр": {"en": "Mourvèdre", "ch": "慕合怀特"}, "Мускат": {"en": "Muscat", "ch": "麝香"}, "Мускателлер": {"en": "Muskateller", "ch": "麝香"}, "Неббиоло": {"en": "Nebbiolo", "ch": "内比奥罗"}, "Неро д'Авола": {"en": "Nero d'Avola", "ch": "黑珍珠"}, "Оксеруа": {"en": "Auxerrois", "ch": "欧塞瓦"}, "Парельяда": {"en": "Parellada", "ch": "帕雷利亚达"}, "Пино Блан": {"en": "Pinot Blanc", "ch": "白皮诺"}, "Пино Гри": {"en": "Pinot Gris", "ch": "灰皮诺"}, "Пино Гриджо": {"en": "Pinot Grigio", "ch": "灰皮诺"}, "Пино Менье": {"en": "Pinot Meunier", "ch": "莫尼耶皮诺"}, "Пино Неро": {"en": "Pinot Nero", "ch": "黑皮诺"}, "Пино Нуар": {"en": "Pinot Noir", "ch": "黑皮诺"}, "Пино Нуар (Шпетбургундер)": {"en": "Pinot Noir (Spätburgunder)", "ch": "黑皮诺（Spätburgunder）"}, "Пинотаж": {"en": "Pinotage", "ch": "皮诺塔吉"}, "Примитиво": {"en": "Primitivo", "ch": "普米蒂沃"}, "Рейнрислинг": {"en": "Rheinriesling", "ch": "莱茵雷司令"}, "Рислинг": {"en": "Riesling", "ch": "雷司令"}, "Ркацители": {"en": "Rkatsiteli", "ch": "尔卡齐杰利"}, "Санджлвезе": {"en": "Sangiovese", "ch": "桑娇维塞"}, "Санджовезе": {"en": "Sangiovese", "ch": "桑娇维塞"}, "Саперави": {"en": "Saperavi", "ch": "萨别拉维"}, "Семийон": {"en": "Sémillon", "ch": "赛美蓉"}, "Синсо": {"en": "Cinsault", "ch": "神索"}, "Сира": {"en": "Syrah", "ch": "西拉"}, "Совиньон Блан": {"en": "Sauvignon Blanc", "ch": "长相思"}, "Темпранильо": {"en": "Tempranillo", "ch": "丹魄"}, "Тина рориш": {"en": "Tinta Roriz", "ch": "罗丽红"}, "Торронтес": {"en": "Torrontés", "ch": "托伦特斯"}, "Тражадура": {"en": "Trajadura", "ch": "特拉贾杜拉"}, "Треббьяно": {"en": "Trebbiano", "ch": "特雷比奥罗"}, "Трепат": {"en": "Trepat", "ch": "特雷帕特"}, "Турига насьональ": {"en": "Touriga Nacional", "ch": "国产多瑞加"}, "Цвайгельт": {"en": "Zweigelt", "ch": "茨威格"}, "Цитронный Магарача": {"en": "Citronny Magaracha", "ch": "马加拉恰柠檬香"}, "Цицка": {"en": "Tsitska", "ch": "齐茨卡"}, "Шардоне": {"en": "Chardonnay", "ch": "霞多丽"}, "Шарелло": {"en": "Xarel·lo", "ch": "哈雷罗"}, "Шенен Блан": {"en": "Chenin Blanc", "ch": "白诗南"}, "Шираз": {"en": "Shiraz", "ch": "设拉子"}};

function wineTerm(value) {
  const raw = String(value || "").trim();
  const l = lang();
  if (l === "ru" || !raw) return raw;
  if (WINE_TERMS[raw]) return WINE_TERMS[raw][l];
  // Blends: translate each grape, keep the original separators.
  return raw.split(/(\s*[,/]\s*)/).map((part) => (WINE_TERMS[part.trim()] ? WINE_TERMS[part.trim()][l] : part)).join("");
}

function localizeUnits(value) {
  const raw = String(value || "");
  const l = lang();
  if (l === "ru" || !raw) return raw;
  const map = l === "en" ? { мл: "ml", л: "l", г: "g", кг: "kg", шт: "pcs" } : { мл: "毫升", л: "升", г: "克", кг: "千克", шт: "件" };
  return raw.replace(/(^|[\d\s\/.,])(мл|кг|шт|л|г)(?![а-яё])/gi, (m, pre, unit) => pre + map[unit.toLowerCase()]);
}

function detailInfoHtml(dish, orderHtml = "") {
  const allergens = (dish.allergens || []).length ? dish.allergens.map(allergenLabel).join(", ") : ui("no");
  const veg = dish.vegetarian === true ? ui("yes") : ui("no");
  if (dish.section === "wine") {
    const traits = wineTraits(dish);
    return `
      <h1 class="item__name is--wine">${dishName(dish)}</h1>
      <p class="item__description is--kitchen">${dishDesc(dish)}</p>
      ${orderHtml}<div class="item__info-container is--wine">
        <div class="wine__facts">
          ${traits.facts.map(([label, value]) => `<div class="wine__fact-item"><p class="wine__fact-label">${label}</p><p class="wine__fact">${value}</p></div>`).join("")}
        </div>
        <div class="item__grades">
          ${traits.grades
            .map(
              ([label, score, wide]) => `
              <div class="item__grade-item${wide ? " is--wide" : ""}">
                <p class="item__grade-label">${label}</p>
                ${diamonds(score)}
              </div>`
            )
            .join("")}
        </div>
      </div>`;
  }
  if (isMixedDrink(dish)) {
    return `
      <h1 class="item__name is--bar">${dishName(dish)}</h1>
      ${dishDesc(dish) && dishDesc(dish) !== dishComposition(dish) ? `<p class="item__description is--kitchen">${dishDesc(dish)}</p>` : ""}
      ${orderHtml}<div class="item__info-container">
        <div class="item__info"><h2 class="item__info-title is--bar">${ui("composition")}</h2><p class="item__description is--bar">${dishComposition(dish)}</p></div>
        <div class="item__info is--volume"><h2 class="item__info-title is--bar">${ui("volume")}</h2><p class="item__description is--bar">${dish.volume ? localizeUnits(dish.volume) : "—"}</p></div>
        <div class="item__info">
          <h2 class="item__info-title is--bar is--traits">${ui("characteristics")}</h2>
          ${barTraits(dish)
            .map(
              ([label, score]) => `
              <div class="item__grade-item is--bar">
                <p class="item__grade-label">${label}</p>
                ${diamonds(score)}
              </div>`
            )
            .join("")}
        </div>
      </div>`;
  }
  if (dish.section === "bar") {
    return `
      <h1 class="item__name is--bar">${dishName(dish)}</h1>
      <p class="item__description is--kitchen">${dishDesc(dish)}</p>
      ${orderHtml}<div class="item__info-container">
        ${dish.composition || dish.description ? `<div class="item__info"><h2 class="item__info-title is--bar">${ui("composition")}</h2><p class="item__description is--bar">${dishComposition(dish)}</p></div>` : ""}
        <div class="item__info is--volume"><h2 class="item__info-title is--bar">${ui("volume")}</h2><p class="item__description is--bar">${dish.volume ? localizeUnits(dish.volume) : "—"}</p></div>
      </div>`;
  }
  return `
    <h1 class="item__name is--kitchen">${dishName(dish)}</h1>
    <p class="item__description is--kitchen">${dishDesc(dish)}</p>
    ${orderHtml}<div class="item__info-container">
      <div class="item__info"><h2 class="item__info-title is--bar">${ui("composition")}</h2><p class="item__description is--bar">${dishComposition(dish)}</p></div>
      <div class="item__info"><h2 class="item__info-title is--bar">${ui("weight")}</h2><p class="item__description is--bar">${dish.weight ? `${dish.weight} ${ui("grams")}` : "—"}</p></div>
      <div class="kitchen__values-info">
        <div class="kitchen__value-container"><h2 class="kitchen__value">${kbjuValue(dish.kbju?.kcal)}</h2><p class="kitchen__value-description">${ui("kcal")}</p></div>
        <div class="kitchen__value-container"><h2 class="kitchen__value">${kbjuValue(dish.kbju?.protein)}</h2><p class="kitchen__value-description">${ui("protein")}</p></div>
        <div class="kitchen__value-container"><h2 class="kitchen__value">${kbjuValue(dish.kbju?.fat)}</h2><p class="kitchen__value-description">${ui("fat")}</p></div>
        <div class="kitchen__value-container is--last"><h2 class="kitchen__value">${kbjuValue(dish.kbju?.carbs)}</h2><p class="kitchen__value-description">${ui("carbs")}</p></div>
      </div>
      <p class="kitchen__values-warning">${ui("kbjuNote")}</p>
      <div class="kitchen__warnings">
        <div class="kitchen__warning-item"><div class="warning-item__icon w-embed">${ICONS.leaf}</div><p class="kitchen__warning-text">${veg}</p></div>
        <div class="kitchen__warning-item"><div class="warning-item__icon w-embed">${ICONS.warn}</div><p class="kitchen__warning-text">${allergens}</p></div>
      </div>
    </div>`;
}

function orderControls(dish) {
  const qty = Math.max(1, Number(state.detailQty || 1));
  return `
    <div class="card__counter-container is--item">
      <div class="counter__info dub-order-controls">
        <div class="card__add-counter">
          <button type="button" class="card__add-operator" data-qty="-1" aria-label="-">−</button>
          <div class="add__item__counter">${qty}</div>
          <button type="button" class="card__add-operator is--plus" data-qty="1" aria-label="+">+</button>
        </div>
        <div class="card__counter-price is--kitchen w-embed"><p class="card__counter-price is--kitchen is--price">${priceLabel(dish)}</p></div>
      </div>
      <button type="button" class="card__to-cart is--${dish.section}" data-add-qty="${dish.id}">${ui("addToOrder")}</button>
    </div>`;
}

function renderDish(id) {
  const dish = dishById(id);
  if (!dish) {
    replaceMenuUrl(`${BASE}/`); render();
    return;
  }
  const section = sectionById(dish.section);
  const dishes = switchDishes(dish);
  const index = Math.max(0, dishes.findIndex((d) => d.id === dish.id));
  const prev = dishes[(index - 1 + dishes.length) % dishes.length];
  const next = dishes[(index + 1) % dishes.length];
  const pairings = pairingsFor(dish);
  const compact = compactMenu();
  const switcher = `
        <a href="${dishPath(prev)}" class="item-page__arrow is--${dish.section} prev-btn w-inline-block"><div class="item-page__arrow-icon w-embed">${ICONS.prev}</div></a>
        <a href="${dishPath(next)}" class="item-page__arrow is--${dish.section} next-btn w-inline-block"><div class="item-page__arrow-icon w-embed">${ICONS.next}</div></a>
        <div class="page-counter is--${dish.section}">
          <div class="counter__number"><span class="counter__current">${counterLabel(index + 1)}</span><span class="counter__slash">${compact ? " / " : "/"}</span><span class="counter__all">${counterLabel(dishes.length)}</span></div>
        </div>`;
  const pageClass =
    dish.section === "kitchen"
      ? "body--is-kitchen-page"
      : dish.section === "wine"
        ? "body--is-wine-page"
        : "body--is-bar-page";
  const existingPage = document.querySelector(`.${pageClass}`);
  const keepChrome = Boolean(
    state.dishSwitchEnter &&
      existingPage &&
      existingPage.querySelector(".navbar") &&
      existingPage.querySelector(".barba-container") &&
      document.querySelector(".sidebar")
  );
  document.body.style.overflow = "hidden";
  paintBodyBackground(dishPageBackground(dish));
  const categoryScroll = categoryListScroll();
  const center =
    dish.section === "kitchen"
      ? `${kitchenSlideHtml(prev, "prev")}${kitchenSlideHtml(dish, "current")}${kitchenSlideHtml(next, "next")}`
      : dish.section === "wine"
        ? `${wineSlideHtml(prev, "prev")}${wineSlideHtml(dish, "current")}${wineSlideHtml(next, "next")}`
        : `${barSlideHtml(prev, "prev")}${barSlideHtml(dish, "current")}${barSlideHtml(next, "next")}`;
  const backLink = `<a backtolink="catalog" href="${section.href}" class="item__to-category is--${dish.section} w-inline-block"><div class="to-main__icon w-embed">${ICONS.back}</div><p class="item__description is--kitchen">${ui("back")}</p></a>`;
  const dishCard = `
        <div class="item-card is--${dish.section} is--current">
          <div class="item__info-block is--current">
            <div class="card__left-align is--${dish.section}">
              ${detailInfoHtml(dish, phoneMenu() ? orderControls(dish) : "")}
            </div>
          </div>
          <div class="card__center-align is--${dish.section}${teaBg(dish) ? " is--tea" : ""}">
            ${center}
            ${compact && !phoneMenu() ? switcher : ""}
          </div>
          ${phoneMenu() ? `<div class="dub-phone-switcher">${switcher}</div>` : ""}
          <div class="goes-with-container is--${dish.section}">
            <div class="card__rigth-align is--${dish.section}">
              ${pairingBlock(dish, pairings)}
              ${phoneMenu() ? "" : orderControls(dish)}
            </div>
          </div>
        </div>
        ${compact ? "" : switcher}`;
  if (keepChrome) {
    const container = existingPage.querySelector(".barba-container");
    container.querySelector(".item-card")?.remove();
    container.querySelectorAll(":scope > .item-page__arrow, :scope > .page-counter").forEach((el) => el.remove());
    container.insertAdjacentHTML("beforeend", dishCard);
  } else {
    document.body.className = "";
    $("#app").innerHTML = `
    <div class="${pageClass}">
      ${mobileBrandHeaderHtml({ noLang: true })}
      ${phoneOrderHtml()}
      ${navbar(section, false, dish.category)}
      ${sidebar(section.id)}
      <div class="barba-container container">
        ${backLink}
        ${dishCard}
      </div>
    </div>
    ${searchPanel()}
    ${orderPanel()}`;
  }
  if (state.dishSwitchEnter && gsapReady()) {
    gsap.set(
      [
        document.querySelector(".item__info-block.is--current"),
        document.querySelector(".card__rigth-align"),
      ].filter(Boolean),
      { opacity: 0, y: 18 }
    );
    gsap.set(document.querySelectorAll(".item-page__arrow, .page-counter"), {
      opacity: 1,
    });
  }
  document.querySelectorAll(".categories__name").forEach((el) => {
    el.classList.toggle("is--active", el.dataset.cat === dish.category);
    if (!keepChrome) {
      el.addEventListener("click", () => {
        state.group = null;
        state.category = el.dataset.cat;
        go(section.href);
      });
    }
  });
  const entering = state.dishSwitchEnter;
  if (entering) setSurfaceTransitions(false);
  applyWinePalette(dish);
  syncSidebarToCard();
  if (entering) {
    const colors = dishSurfaceColors(dish);
    if (colors) paintDishSurfaces(colors.bg, colors.arch);
    requestAnimationFrame(() => setSurfaceTransitions(true));
  }
  if (!keepChrome) bindChrome();
  bindDetailControls(dish);
  if (!keepChrome) restoreCategoryListScroll(categoryScroll);
  revealActiveCategory();
  fitCardPhotos();
  if (state.arriveFromOther) {
    hintArrows();
    state.arriveFromOther = false;
  }
  if (state.dishSwitchEnter) {
    state.dishSwitchEnter = false;
    enterDishContent();
  } else {
    revealPairings();
  }
}

function renderSearch() {
  state.searchOpen = true;
  const section = sectionById("kitchen");
  document.body.className = "";
  document.body.style.overflow = "auto";
  $("#app").innerHTML = `
    <div class="body--is-categories">
      ${mobileBrandHeaderHtml()}
      ${navbar(section, false)}
      ${sidebar("kitchen")}
      <div class="categories-items">
        <div class="list__info-container">
          <div class="list__section-title-container"><h2 class="list__section-title">${ui("search")}</h2></div>
        </div>
      </div>
    </div>
    ${searchPanel()}
    ${orderPanel()}`;
  bindChrome();
  fitCardPhotos();
  $("#search-input")?.focus();
}

function bindChrome() {
  const openSearch = (e) => {
    e.preventDefault();
    state.searchOpen = true;
    openOverlay($("#search-panel"));
    $("#search-input")?.focus();
  };
  $("#search-link")?.addEventListener("click", openSearch);
  $("#search-link-bar")?.addEventListener("click", openSearch);
  $("#search-close")?.addEventListener("click", (e) => {
    e.preventDefault();
    closeSearch();
  });
  const openOrder = (e) => {
    e.preventDefault();
    state.orderOpen = true;
    syncCartUi();
    openOverlay($("#order-panel"));
  };
  // Sidebar "заказ" was removed; the dine-in order is opened from the header cart button.
  if (!window.__dubOpenOrderBound) {
    window.__dubOpenOrderBound = true;
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-dub-open-order]");
      if (!btn) return;
      e.preventDefault();
      openOrder(e);
    });
  }
  $("#cart-link-bar")?.addEventListener("click", openOrder);
  $("#order-close")?.addEventListener("click", (e) => {
    e.preventDefault();
    state.orderOpen = false;
    closeOverlay($("#order-panel"));
  });
  bindOrderPanel();
  $("#search-input")?.addEventListener("input", (e) => {
    state.query = e.target.value;
    const keep = state.query;
    const open = true;
    const route = parseRoute();
    if (route.page === "catalog") renderCatalog(route.section);
    else if (route.page === "dish") renderDish(route.id);
    else renderSearch();
    state.query = keep;
    state.searchOpen = open;
    openOverlay($("#search-panel"));
    const input = $("#search-input");
    if (input) {
      input.value = keep;
      input.focus();
      input.setSelectionRange(keep.length, keep.length);
    }
  });
  document.querySelectorAll("[data-lang]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (state.animating || btn.dataset.lang === state.lang) return;
      state.lang = btn.dataset.lang;
      storeLang(state.lang);
      document.documentElement.lang = state.lang === "ch" ? "zh" : state.lang;
      fadeSwap(() => render());
    });
  });
  document.addEventListener("keydown", onEsc);
}

function onEsc(e) {
  if (e.key === "Escape") {
    state.searchOpen = false;
    state.orderOpen = false;
    closeOverlay($("#search-panel"));
    closeOverlay($("#order-panel"));
    if (state.desktopSearchOpen || state.query) {
      state.desktopSearchOpen = false;
      state.query = "";
      const route = parseRoute();
      if (route.page === "catalog" && isDesktopScrollMenu()) renderCatalog(route.section);
    }
  }
}

function bindOrderPanel() {
  document.querySelectorAll("#order-panel [data-dub-order-close]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      state.orderOpen = false;
      closeOverlay($("#order-panel"));
    });
  });
  document.querySelectorAll("[data-dub-clear-dinein]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      state.cart = {};
      saveCart();
      state.orderOpen = true;
      syncCartUi();
    });
  });
  document.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      delete state.cart[btn.dataset.remove];
      saveCart();
      state.orderOpen = true;
      syncCartUi();
    });
  });
  document.querySelectorAll("[data-order-qty]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const id = btn.dataset.orderId;
      const next = Number(state.cart[id] || 0) + Number(btn.dataset.orderQty);
      if (next <= 0) delete state.cart[id];
      else state.cart[id] = next;
      saveCart();
      state.orderOpen = true;
      syncCartUi();
    });
  });
}

function refreshOrderPanel() {
  const panel = $("#order-panel");
  if (!panel) return;
  const wrap = document.createElement("div");
  wrap.innerHTML = orderPanel();
  const next = wrap.firstElementChild;
  if (!next) return;
  panel.replaceWith(next);
  $("#order-close")?.addEventListener("click", (e) => {
    e.preventDefault();
    state.orderOpen = false;
    closeOverlay($("#order-panel"));
  });
  bindOrderPanel();
  if (state.orderOpen) openOverlay($("#order-panel"));
}

function syncCartUi() {
  const qty = String(cartQty());
  document.querySelectorAll(".cart__item-num").forEach((el) => {
    el.textContent = qty;
  });
  document.querySelectorAll("[data-add]").forEach((btn) => {
    const n = Number(state.cart[btn.dataset.add] || 0);
    btn.classList.toggle("is--added", n > 0);
    btn.textContent = n ? String(n) : "+";
  });
  refreshOrderPanel();
}

function revealCards() {
  requestAnimationFrame(() => {
    document.querySelectorAll(".category__item--new").forEach((card) => card.classList.add("is-in"));
  });
}

function samplePhotoEdge(img, letterX, letterY) {
  try {
    const canvas = document.createElement("canvas");
    const size = 32;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    const add = (x, y) => {
      const i = (y * size + x) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n += 1;
    };
    if (letterY >= letterX) {
      for (let x = 0; x < size; x += 1) {
        add(x, 0);
        add(x, size - 1);
      }
    } else {
      for (let y = 0; y < size; y += 1) {
        add(0, y);
        add(size - 1, y);
      }
    }
    if (!n) return "";
    return `rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`;
  } catch {
    return "";
  }
}

function reflectIndex(distance, span) {
  if (span <= 1) return 0;
  const period = span * 2;
  const wrapped = ((distance % period) + period) % period;
  return wrapped < span ? wrapped : period - 1 - wrapped;
}

function paintCardPhoto(img) {
  const box = img.parentElement;
  if (!box || !img.naturalWidth || !img.naturalHeight) return;
  if (box.classList.contains("is--studio") || img.classList.contains("bar-card__photo") || img.classList.contains("wine-card__photo") || img.classList.contains("kitchen-card__photo")) {
    box.classList.remove("has--edge-fill");
    box.querySelector(":scope > canvas.card-edge-fill")?.remove();
    return;
  }
  const width = box.clientWidth;
  const height = box.clientHeight;
  if (!width || !height) {
    requestAnimationFrame(() => paintCardPhoto(img));
    return;
  }
  const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
  const drawnW = img.naturalWidth * scale;
  const drawnH = img.naturalHeight * scale;
  const dx = (width - drawnW) / 2;
  const dy = (height - drawnH) / 2;
  const letterX = Math.max(0, dx / width) * 100;
  const letterY = Math.max(0, dy / height) * 100;
  img.style.setProperty("--letter-x", `${letterX.toFixed(3)}%`);
  img.style.setProperty("--letter-y", `${letterY.toFixed(3)}%`);
  box.classList.toggle("is--letterbox-x", letterX > 0.6);
  box.classList.toggle("is--letterbox-y", letterY > 0.6);
  const edge = samplePhotoEdge(img, letterX, letterY);
  if (edge) box.style.setProperty("--card-edge", edge);

  try {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let canvas = box.querySelector(":scope > canvas.card-edge-fill");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "card-edge-fill";
      canvas.setAttribute("aria-hidden", "true");
      box.insertBefore(canvas, img);
    }
    const pixelW = Math.max(1, Math.round(width * dpr));
    const pixelH = Math.max(1, Math.round(height * dpr));
    canvas.width = pixelW;
    canvas.height = pixelH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelW, pixelH);
    const left = Math.round(dx * dpr);
    const top = Math.round(dy * dpr);
    const drawW = Math.max(1, Math.round(drawnW * dpr));
    const drawH = Math.max(1, Math.round(drawnH * dpr));
    ctx.drawImage(img, left, top, drawW, drawH);
    const pixels = ctx.getImageData(0, 0, pixelW, pixelH);
    const data = pixels.data;
    const right = Math.min(pixelW, left + drawW);
    const bottom = Math.min(pixelH, top + drawH);
    const photoW = Math.max(1, right - left);
    const photoH = Math.max(1, bottom - top);
    const bandY = Math.max(2, Math.min(photoH, Math.round(10 * dpr)));
    const bandX = Math.max(2, Math.min(photoW, Math.round(10 * dpr)));
    const copy = (sx, sy, tx, ty) => {
      const si = (sy * pixelW + sx) * 4;
      const ti = (ty * pixelW + tx) * 4;
      data[ti] = data[si];
      data[ti + 1] = data[si + 1];
      data[ti + 2] = data[si + 2];
      data[ti + 3] = 255;
    };
    if (top > 0 || bottom < pixelH) {
      for (let y = 0; y < pixelH; y += 1) {
        if (y >= top && y < bottom) continue;
        const srcY = y < top
          ? top + reflectIndex(top - y, bandY)
          : bottom - 1 - reflectIndex(y - bottom + 1, bandY);
        for (let x = left; x < right; x += 1) copy(x, srcY, x, y);
      }
    }
    if (left > 0 || right < pixelW) {
      for (let x = 0; x < pixelW; x += 1) {
        if (x >= left && x < right) continue;
        const srcX = x < left
          ? left + reflectIndex(left - x, bandX)
          : right - 1 - reflectIndex(x - right + 1, bandX);
        for (let y = 0; y < pixelH; y += 1) copy(srcX, y, x, y);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    box.classList.add("has--edge-fill");
  } catch {
    box.classList.remove("has--edge-fill");
  }
}

function fitCardPhotos() {
  document.querySelectorAll(".category__item--new .item__image.is--bg img, .goes-with__image").forEach((img) => {
    if (img.complete && img.naturalWidth) paintCardPhoto(img);
    else img.addEventListener("load", () => paintCardPhoto(img), { once: true });
  });
}

function photoFrameRect(frame) {
  return frame.getBoundingClientRect();
}

function pointerOverPhotoFrame(card, event) {
  return [...card.querySelectorAll(".new-item__bg")].some((frame) => {
    if (!frame.getClientRects().length) return false;
    const rect = photoFrameRect(frame);
    return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  });
}

function bindCatalogPhotoHover() {
  document.querySelectorAll(".category__item--new").forEach((card) => {
    const sync = (event) => {
      card.classList.toggle("is--photo-hover", pointerOverPhotoFrame(card, event));
    };
    card.addEventListener("pointerenter", sync);
    card.addEventListener("pointermove", sync);
    card.addEventListener("pointerleave", () => card.classList.remove("is--photo-hover"));
  });
}

window.addEventListener("resize", () => {
  fitCardPhotos();
});

function render() {
  const route = parseRoute();
  document.documentElement.lang = lang() === "ch" ? "zh" : lang();
  document.title =
    route.page === "dish"
      ? `${dishName(dishById(route.id)) || ui("dish")} — ${ui("brand")}`
      : ui("pageTitle");
  if (route.page === "home") renderHome();
  else if (route.page === "catalog") renderCatalog(route.section);
  else if (route.page === "dish") {
    if (state.openDishId !== route.id) {
      state.detailQty = 1;
      state.openDishId = route.id;
    }
    renderDish(route.id);
  } else renderSearch();
}

function pairingsFor(dish) {
  const limit = 3;
  if (dish.section === "kitchen") {
    return (dish.pairingIds || [])
      .map((id) => dishById(id))
      .filter((item) => item && (item.section === "bar" || item.section === "wine"))
      .slice(0, limit);
  }
  if (dish.section === "wine") {
    const wines = sectionById("wine")?.dishes || [];
    const same = wines.filter((item) => item.id !== dish.id && item.category === dish.category);
    const pool = same.length ? same : wines.filter((item) => item.id !== dish.id);
    const start = Math.max(0, wines.findIndex((item) => item.id === dish.id));
    const rotated = pool.slice(start % Math.max(pool.length, 1)).concat(pool.slice(0, start % Math.max(pool.length, 1)));
    return rotated.slice(0, limit);
  }
  const kitchen = sectionById("kitchen")?.dishes || [];
  return kitchen.filter((item) => (item.pairingIds || []).includes(dish.id)).slice(0, limit);
}

function pairingPlaceholder(item) {
  if (item.section === "wine") return ui("wine");
  if (item.section === "bar") return ui("bar");
  return ui("dishPhoto");
}

function pairingTitle(dish) {
  if (dish.section === "bar") return ui("pairingBar");
  if (dish.section === "wine") return ui("pairingWine");
  return ui("pairing");
}

function pairingPreview(item) {
  const src = item.photo || "";
  const bg = studioBg(item);
  if (!src) return `<div class="goes-with__image-container is--studio" style="${studioStyle(bg)}"></div>`;
  const fit = "contain";
  const studio = " is--studio";
  const tea = teaBg(item) ? " is--tea" : "";
  return `<div class="goes-with__image-container${studio}${tea}"${cardPhotoStyle(src, `;${studioStyle(bg)};--card-edge:${bg}`)}><img class="goes-with__image${item.section === "kitchen" ? " is--kitchen" : ""}" src="${dubAsset(src)}" alt="" style="object-fit:${fit}"></div>`;
}

function pairingBlock(dish, pairings) {
  if (!pairings.length) return "";
  const right = dish.section === "bar";
  const cards = pairings
    .map((item) => {
      const preview = pairingPreview(item);
      const info = `
          <div class="goes-with__info is--${dish.section}${right ? " is--right" : ""} item-parent">
            <p>${dishName(item)}</p>
            <div class="goes-with__price-container"><div class="goes-with__price is--${dish.section} w-embed"><p class="goes-with__price is--${dish.section} is--price">${priceLabel(item)}</p></div>${plusBtn(item.id)}</div>
          </div>`;
      return `
        <div class="goes-with__card is--current${right ? " is--right" : ""}">
          ${right ? `${info}${preview}` : `${preview}${info}`}
          <a href="${dishPath(item)}" class="goes-with__link w-inline-block"></a>
        </div>`;
    })
    .join("");
  return `<div class="item-card__goes-with"><h2 class="goes-with__title">${pairingTitle(dish)}</h2><div class="dub-pairing-row">${cards}</div></div>`;
}

function bindDetailControls() {
  // Quantity and add stay on a document listener so every slide keeps them active.
}

function changeDetailQty(delta) {
  const next = Math.max(1, Number(state.detailQty || 1) + Number(delta || 0));
  state.detailQty = next;
  const counter = document.querySelector(".add__item__counter");
  if (counter) counter.textContent = String(next);
}

function addDetailToCart(id) {
  if (!id) return;
  state.cart[id] = Number(state.cart[id] || 0) + Math.max(1, Number(state.detailQty || 1));
  saveCart();
  syncCartUi();
}

function gsapReady() {
  return typeof window.gsap !== "undefined";
}

function ensureEases() {
  if (!gsapReady() || !window.CustomEase) return;
  gsap.registerPlugin(CustomEase);
  if (!CustomEase.get("dubIn")) CustomEase.create("dubIn", "M0,0,C0.2,0,0.4,0.8,1,1");
  if (!CustomEase.get("dubOut")) CustomEase.create("dubOut", "M0,0,C0.6,0,0.8,0.2,1,1");
}

function hintArrows() {
  if (!gsapReady()) return;
  const prev = document.querySelector(".item-page__arrow.prev-btn");
  const next = document.querySelector(".item-page__arrow.next-btn");
  if (prev) gsap.from(prev, { x: -15, duration: 0.8, repeat: 4, yoyo: true, ease: "linear" });
  if (next) gsap.from(next, { x: 15, duration: 0.8, repeat: 4, yoyo: true, ease: "linear" });
}

function revealPairings() {
  if (!gsapReady()) return;
  const left = document.querySelector(".card__left-align");
  const right = document.querySelector(".card__rigth-align");
  const cards = document.querySelectorAll(".goes-with__card.is--current");
  const images = document.querySelectorAll(".goes-with__card.is--current .goes-with__image, .goes-with__card.is--current .goes-with__image-container");
  if (left) gsap.set(left, { opacity: 1, clearProps: "transform" });
  if (right) gsap.set(right, { opacity: 1, clearProps: "transform" });
  if (cards.length) gsap.set(cards, { opacity: 1 });
  if (images.length) gsap.set(images, { scale: 1 });
}

function enterDishContent() {
  if (!gsapReady()) {
    state.animating = false;
    return;
  }
  ensureEases();
  const nodes = [
    document.querySelector(".item__info-block.is--current"),
    document.querySelector(".card__rigth-align"),
  ].filter(Boolean);
  gsap.set(document.querySelectorAll(".item-page__arrow, .page-counter"), {
    opacity: 1,
  });
  if (!nodes.length) {
    state.animating = false;
    return;
  }
  gsap.fromTo(
    nodes,
    { opacity: 0, y: 18 },
    {
      opacity: 1,
      y: 0,
      duration: 1,
      ease: "dubIn",
      onComplete() {
        gsap.set(nodes, { clearProps: "transform" });
        state.animating = false;
      },
    }
  );
}

function switchDish(url, side) {
  if (state.animating) return;
  const route = parseRoute();
  const current = dishById(route.id);
  const nextId = decodeURIComponent(url.split("/").pop() || "");
  const incoming = dishById(nextId);
  if (!current || !incoming || !gsapReady()) {
    go(url, true);
    return;
  }
  state.animating = true;
  ensureEases();
  tweenDishBackground(incoming, 1);
  alignMobileSlides();
  const width = slideShift();
  const dir = side === "prev" ? 1 : -1;
  const info = document.querySelector(".item__info-block.is--current");
  const right = document.querySelector(`.card__rigth-align.is--${current.section}`);
  const tl = gsap.timeline({
    onComplete() {
      pushMenuUrl(url);
      state.detailQty = 1;
      state.dishSwitchEnter = true;
      render();
    },
  });
  if (info) tl.to(info, { opacity: 0, duration: 0.5 }, 0);
  if (compactMenu()) {
    const incomingSlide = document.querySelector(
      `.bar__image-container.is--${side}, .wine__image-container.is--${side}, .kitchen__image-container.is--${side}`
    );
    if (incomingSlide) tl.set(incomingSlide, { opacity: 1 }, 0);
  }
  if (right) tl.to(right, { opacity: 0, duration: 0.5 }, 0);

  if (current.section === "bar") {
    const currentImg = document.querySelector(".bar__image-container.is--current");
    const incomingImg = document.querySelector(`.bar__image-container.is--${side}`);
    if (incomingImg) {
      tl.to(incomingImg, { x: 0, duration: 1 }, 0);
      tl.to(incomingImg, { scale: 1.7, duration: 0.3 }, 0);
      tl.to(incomingImg, { scale: 1, duration: 0.7 }, 0.3);
    }
    if (currentImg) tl.to(currentImg, { scale: 1, x: dir * width, duration: 1 }, 0);
  } else if (current.section === "wine") {
    const incomingBg = document.querySelector(`.wine__image-container.is--${side}`);
    const currentBg = document.querySelector(".wine__image-container.is--current");
    if (incomingBg) tl.to(incomingBg, { x: 0, duration: 1 }, 0);
    if (currentBg) tl.to(currentBg, { x: dir * width, duration: 1 }, 0);
  } else {
    // The arch stays put. Only the plate photo turns and slides inside it,
    // while the arch color fades the way the bar and wine pages already do.
    const photos = document.querySelectorAll(".kitchen__image");
    const incomingPhoto = document.querySelector(`.kitchen__image.is--${side}`);
    const currentPhoto = document.querySelector(".kitchen__image.is--current");
    if (photos.length) tl.to(photos, { rotate: side === "prev" ? 720 : -720, duration: 1, ease: "circ.out" }, 0);
    if (incomingPhoto) tl.to(incomingPhoto, { x: 0, scale: 1, duration: 1 }, 0);
    if (currentPhoto) tl.to(currentPhoto, { x: dir * width, duration: 1 }, 0);
  }
  tl.to({}, { duration: 0.01 }, 1);
}

function pageFade(update, targetBg) {
  const app = $("#app");
  if (!gsapReady() || !app) {
    if (targetBg) paintBodyBackground(targetBg);
    update();
    return;
  }
  state.animating = true;
  if (targetBg) paintBodyBackground(targetBg);
  gsap.to(app, {
    opacity: 0,
    duration: 0.5,
    onComplete() {
      update();
      const next = $("#app");
      gsap.fromTo(next, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: 0.5, onComplete() { state.animating = false; } });
    },
  });
}

function dishIdFromUrl(url) {
  let path = String(url || "").split("?")[0].replace(/\/+$/, "");
  if (path.startsWith("#")) path = path.slice(1);
  const parts = path.split("/").filter(Boolean);
  const head = parts[0] === "menu" ? parts.slice(1) : parts;
  if (["meals", "drinks", "wines"].includes(head[0]) && head[1]) {
    return decodeURIComponent(head.slice(1).join("/"));
  }
  return null;
}

function go(url, instant = false) {
  state.searchOpen = false;
  state.desktopSearchOpen = false;
  state.query = "";
  const current = parseRoute();
  const nextId = dishIdFromUrl(url);
  if (!instant && current.page === "dish" && nextId) {
    const from = dishById(current.id);
    const to = dishById(nextId);
    if (from && to && from.section === to.section) {
      const dishes = switchDishes(from);
      const i = dishes.findIndex((d) => d.id === from.id);
      const j = dishes.findIndex((d) => d.id === to.id);
      const side = (j === (i + 1) % dishes.length || (i === dishes.length - 1 && j === 0)) ? "next" : "prev";
      switchDish(url, side);
      return;
    }
  }
  if (!instant && current.page !== "dish" && nextId) state.arriveFromOther = true;
  if (instant) {
    pushMenuUrl(url);
    render();
    return;
  }
  pageFade(() => {
    pushMenuUrl(url);
    if (nextId) state.detailQty = 1;
    if (!nextId && !String(url || "").includes("cat=")) window.scrollTo(0, 0);
    render();
  }, backgroundForUrl(url));
}

document.addEventListener("click", (e) => {
  const langBtn = e.target.closest(".dub-lang [data-lang]");
  if (langBtn) {
    e.preventDefault();
    const next = langBtn.dataset.lang;
    if (state.animating || next === lang() || !["ru", "en", "ch"].includes(next)) return;
    state.lang = next;
    storeLang(next);
    fadeSwap(() => render());
    return;
  }
  const qtyBtn = e.target.closest("[data-qty]");
  if (qtyBtn?.closest(".card__add-counter")) {
    e.preventDefault();
    changeDetailQty(qtyBtn.dataset.qty);
    return;
  }
  const addQty = e.target.closest("[data-add-qty]");
  if (addQty) {
    e.preventDefault();
    addDetailToCart(addQty.dataset.addQty);
    return;
  }
  const add = e.target.closest("[data-add]");
  if (add) {
    e.preventDefault();
    e.stopPropagation();
    const id = add.dataset.add;
    state.cart[id] = Number(state.cart[id] || 0) + 1;
    saveCart();
    syncCartUi();
    return;
  }
  const a = e.target.closest("a");
  if (!a) return;
  const href = a.getAttribute("href") || "";
  if (!(href.startsWith("/menu") || href.startsWith("#/"))) return;
  if (a.id === "search-link" || a.id === "search-link-bar" || a.id === "cart-link" || a.id === "cart-link-bar") return;
  e.preventDefault();
  if (menuUrl(href) === currentHref() || href === currentHref()) return;
  if (state.animating) return;
  go(href);
});

let lastNavHref = "";
function handleBrowserNav() {
  const href = currentHref();
  if (href === lastNavHref) return;
  lastNavHref = href;
  state.searchOpen = false;
  pageFade(() => render(), backgroundForUrl(href));
}
window.addEventListener("popstate", handleBrowserNav);
window.addEventListener("hashchange", () => {
  if (!DUB_TILDA) return;
  handleBrowserNav();
});

let swipeStartX = 0;
let swipeStartY = 0;
document.addEventListener(
  "touchstart",
  (event) => {
    const touch = event.changedTouches[0];
    swipeStartX = touch.clientX;
    swipeStartY = touch.clientY;
  },
  { passive: true }
);
document.addEventListener(
  "touchend",
  (event) => {
    if (!compactMenu() || state.animating || parseRoute().page !== "dish") return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipeStartX;
    const dy = touch.clientY - swipeStartY;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    const button = document.querySelector(dx < 0 ? ".next-btn" : ".prev-btn");
    if (button) button.click();
  },
  { passive: true }
);

window.matchMedia("(max-width: 1023px)").addEventListener("change", () => {
  if (state.data) render();
});
window.matchMedia("(min-width: 1200px)").addEventListener("change", () => {
  if (state.data) render();
});
window.addEventListener("dub-delivery-mode-changed", (e) => {
  if (!state.data) return;
  const mode = e && e.detail ? e.detail.mode : (isDeliveryMode() ? "delivery" : "dinein");
  const route = parseRoute();
  if (mode === "delivery") {
    if (route.page === "catalog" && route.section === "wine") {
      const kitchen = sectionById("kitchen");
      if (kitchen) {
        replaceMenuUrl(kitchen.href);
        renderCatalog("kitchen");
        return;
      }
    }
    if (route.page === "dish") {
      const d = dishById(route.id);
      if (d && isAlcoholicDish(d)) {
        const kitchen = sectionById("kitchen");
        if (kitchen) {
          replaceMenuUrl(kitchen.href);
          renderCatalog("kitchen");
          return;
        }
      }
    }
  }
  if (route.page === "catalog") {
    const keepY = window.scrollY;
    renderCatalog(route.section);
    if (mode === "delivery") window.scrollTo(0, 0);
    else window.scrollTo(0, keepY);
  } else {
    render();
  }
});

Promise.all([
  fetch(dubFile("data/menu-data.json")).then((r) => r.json()),
  fetch(dubFile("data/menu-i18n.json"))
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null),
])
  .then(([data, i18n]) => {
    state.data = remapAssets(data);
    state.i18n = i18n;
    render();
  })
  .catch((err) => {
    console.error(err);
    $("#app").innerHTML = `<p class="dub-empty">${ui("loadError")}</p>`;
  });


/* Dine-in order panel: "Save to history" -> guest account (js/account.js). */
if (!window.__dubSaveDineInBound) {
  window.__dubSaveDineInBound = true;
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-dub-save-dinein]");
    if (!btn) return;
    e.preventDefault();
    const acc = window.DUBROVSKY_ACCOUNT;
    if (acc && typeof acc.saveDineInOrder === "function") acc.saveDineInOrder();
  });
}

/* Public hook so the account can put a repeated dine-in order back into the table order. */
window.DUBROVSKY_MENU = {
  addToDineInCart(items) {
    for (const it of items || []) {
      if (!it || !it.id || !dishById(it.id)) continue;
      state.cart[it.id] = Number(state.cart[it.id] || 0) + Math.max(1, Number(it.qty) || 1);
    }
    saveCart();
    syncCartUi();
  },
  getDineInCart() {
    return Object.assign({}, state.cart);
  },
  changeDineInCart(id, delta) {
    if (!id || !dishById(id)) return;
    const next = (Number(state.cart[id]) || 0) + (Number(delta) || 0);
    if (next <= 0) delete state.cart[id];
    else state.cart[id] = next;
    saveCart();
    syncCartUi();
  },
};
