/* ==========================================================================
   Dubrovsky — Loyalty (Teyca) block inside the guest «Личный кабинет».
   Talks to GET /api/loyalty/status and POST /api/loyalty/register on the Dubrovsky backend,
   sending the guest's Yandex ID OAuth token (saved by account.js in session "dub-guest-session").
   Demo data is used ONLY when the page URL explicitly contains ?loyalty=card|register or ?level=...
   Injected into the existing profile tab; uses the cabinet's own classes
   (acc-sec, acc-h, acc-field, acc-input, acc-btn, acc-check). RU / EN / CH.
   ========================================================================== */
(function () {
  "use strict";

  var LEVELS = [
    { id: "bronze", from: 0, cashback: 2, discount: 0, bg: "#182744", fg: "#ffffff" },
    { id: "silver", from: 10000, cashback: 3, discount: 0, bg: "#ffffff", fg: "#000000" },
    { id: "gold", from: 250000, cashback: 5, discount: 0, bg: "#cdd082", fg: "#000000" },
    { id: "platinum", from: 500000, cashback: 7, discount: 0, bg: "#584f3f", fg: "#ffffff" },
    { id: "premium", from: null, cashback: 0, discount: 10, bg: "#000000", fg: "#ffffff" },
  ];
  var PAY_LIMIT = 40;
  var WELCOME = 1000;
  var BURN_DAYS = 180;
  function assetUrl(rel) {
    var map = window.DUB_TILDA_FILES || {};
    if (map[rel]) return map[rel];
    var base = String(window.DUB_MENU_BASE || "").replace(/\/$/, "");
    return (base ? base + "/" : "") + rel;
  }
  var ASSETS = assetUrl("assets/loyalty/");

  var I18N = {
    ru: {
      title: "Программа лояльности",
      status: "статус карты",
      holder: "гость",
      level: "уровень",
      bonuses: "количество бонусов",
      discount: "скидка",
      cashback: "кешбэк",
      cashbackValue: function (n) { return n + "%"; },
      spent: "сумма покупок",
      toNext: function (sum, name) { return "До уровня «" + name + "» — " + sum; },
      topLevel: "Максимальный накопительный уровень",
      premiumNote: "Премиум · скидка 10%",
      openCard: "открыть электронную карту",
      rules: "Бонусами можно оплатить до " + PAY_LIMIT + "% чека. Бонусы сгорают через " + BURN_DAYS + " дней после последней покупки.",
      levels: { bronze: "Бронза", silver: "Серебро", gold: "Золото", platinum: "Платина", premium: "Премиум" },
      inviteTitle: "Вступайте в программу лояльности",
      inviteText: "При регистрации — уровень «Бронза» и 1 000 приветственных бонусов. Кешбэк от 2% до 7%, бонусами можно оплатить до 40% чека.",
      lastName: "фамилия",
      firstName: "имя",
      phone: "номер телефона",
      gender: "пол",
      male: "мужской",
      female: "женский",
      birthday: "дата рождения",
      privacy: "Я принимаю политику конфиденциальности",
      ads: "Согласен(на) на рекламные рассылки",
      join: "вступить в программу",
      joining: "отправляем…",
      errRequired: "Заполните фамилию, имя и телефон.",
      errPhone: "Введите 10 цифр номера после +7.",
      errPrivacy: "Нужно принять политику конфиденциальности.",
      errServer: "Не удалось зарегистрироваться. Попробуйте ещё раз.",
      unavailable: "Программа лояльности временно недоступна.",
      loading: "Загружаем данные карты…",
      retry: "повторить",
      demoDone: "Карта выпущена (демо превью)",
    },
    en: {
      title: "Loyalty programme",
      status: "card status",
      holder: "guest",
      level: "level",
      bonuses: "bonus balance",
      discount: "discount",
      cashback: "cashback",
      cashbackValue: function (n) { return n + "%"; },
      spent: "total purchases",
      toNext: function (sum, name) { return sum + " to reach " + name; },
      topLevel: "Highest accumulating level",
      premiumNote: "Premium · 10% discount",
      openCard: "open digital card",
      rules: "Bonuses can pay up to " + PAY_LIMIT + "% of the bill. Bonuses expire " + BURN_DAYS + " days after the last purchase.",
      levels: { bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum", premium: "Premium" },
      inviteTitle: "Join the Dubrovsky loyalty programme",
      inviteText: "Sign up to get the Bronze level and 1,000 welcome bonuses. Cashback from 2% to 7%, and bonuses can pay up to 40% of the bill.",
      lastName: "last name",
      firstName: "first name",
      phone: "phone number",
      gender: "gender",
      male: "male",
      female: "female",
      birthday: "date of birth",
      privacy: "I accept the privacy policy",
      ads: "I agree to receive promotional messages",
      join: "join the programme",
      joining: "sending…",
      errRequired: "Please fill in last name, first name and phone.",
      errPhone: "Enter the 10 digits of the number after +7.",
      errPrivacy: "Please accept the privacy policy.",
      errServer: "Registration failed. Please try again.",
      unavailable: "The loyalty programme is temporarily unavailable.",
      loading: "Loading card details…",
      retry: "retry",
      demoDone: "Card issued (preview demo)",
    },
    ch: {
      title: "会员忠诚计划",
      status: "会员卡状态",
      holder: "会员",
      level: "等级",
      bonuses: "积分余额",
      discount: "折扣",
      cashback: "返积分",
      cashbackValue: function (n) { return n + "%"; },
      spent: "累计消费",
      toNext: function (sum, name) { return "距离" + name + "等级还需 " + sum; },
      topLevel: "最高累积等级",
      premiumNote: "尊享会员 · 9折优惠",
      openCard: "打开电子会员卡",
      rules: "积分最多可抵扣账单的 " + PAY_LIMIT + "%。积分在最后一次消费后 " + BURN_DAYS + " 天过期。",
      levels: { bronze: "青铜", silver: "白银", gold: "黄金", platinum: "铂金", premium: "尊享" },
      inviteTitle: "加入 Dubrovsky 会员计划",
      inviteText: "注册即获青铜等级和 1,000 迎新积分。返积分 2% 至 7%，积分最多可抵扣账单的 40%。",
      lastName: "姓",
      firstName: "名",
      phone: "电话号码",
      gender: "性别",
      male: "男",
      female: "女",
      birthday: "出生日期",
      privacy: "我接受隐私政策",
      ads: "我同意接收推广信息",
      join: "加入会员计划",
      joining: "提交中…",
      errRequired: "请填写姓、名和电话。",
      errPhone: "请输入 +7 之后的 10 位号码。",
      errPrivacy: "请接受隐私政策。",
      errServer: "注册失败，请重试。",
      unavailable: "会员计划暂时不可用。",
      loading: "正在加载会员卡信息…",
      retry: "重试",
      demoDone: "会员卡已发放（预览演示）",
    },
  };

  var TRANSLIT = { "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e", "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "kh", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "shch", "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya" };

  function lang() {
    try {
      var b = document.querySelector(".sidebar__link-language.active, .dub-lang__btn.is--active");
      if (b && /^(ru|en|ch)$/.test(b.dataset.lang || "")) return b.dataset.lang;
      var s = localStorage.getItem("dubrovsky-lang") || localStorage.getItem("dub-menu-lang") || "ru";
      return /^(en|ch)$/.test(s) ? s : "ru";
    } catch (e) { return "ru"; }
  }
  function t(k) { var l = lang(); return I18N[l][k] !== undefined ? I18N[l][k] : I18N.ru[k]; }
  function levelName(id) { return t("levels")[id] || id; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function latin(s) {
    return String(s || "").replace(/[А-Яа-яЁё]/g, function (ch) {
      var low = ch.toLowerCase();
      var tr = TRANSLIT[low];
      if (tr === undefined) return ch;
      return ch === low ? tr : tr.charAt(0).toUpperCase() + tr.slice(1);
    });
  }
  function personName(s) { return lang() === "ru" ? String(s || "") : latin(s); }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  function fmtRub(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }
  function fmtNum(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function formatPhone(raw) {
    var d = digits(raw);
    if (d.charAt(0) === "8") d = "7" + d.slice(1);
    if (d.charAt(0) !== "7") d = "7" + d;
    d = d.slice(0, 11);
    var p = d.slice(1);
    var out = "+7";
    if (p.length) out += " (" + p.slice(0, 3);
    if (p.length >= 3) out += ")";
    if (p.length > 3) out += " " + p.slice(3, 6);
    if (p.length > 6) out += "-" + p.slice(6, 8);
    if (p.length > 8) out += "-" + p.slice(8, 10);
    return out;
  }
  function levelById(id) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
    return LEVELS[0];
  }
  function levelFromName(name, template) {
    var s = String(name || template || "").toLowerCase();
    if (/премиум|premium/.test(s)) return "premium";
    if (/платин|platinum/.test(s)) return "platinum";
    if (/золот|gold/.test(s)) return "gold";
    if (/серебр|silver/.test(s)) return "silver";
    return "bronze";
  }

  /* ---------- State ---------- */
  var params = new URLSearchParams(location.search);
  var PREVIEW = params.has("loyalty") || params.has("level") || window.DUB_LOYALTY_PREVIEW === true;
  var state = { status: "idle", data: null, error: "", busy: false, formError: "", done: false };
  var form = { lastName: "", firstName: "", phone: "", gender: "", birthday: "", privacy: false, ads: false, touchedPhone: false };

  function account() {
    try { return window.DUBROVSKY_ACCOUNT && window.DUBROVSKY_ACCOUNT.getState(); } catch (e) { return null; }
  }

  function demoCard(levelId) {
    var demo = {
      bronze: { bonus: 1000, summAll: 4200 },
      silver: { bonus: 1640, summAll: 42300 },
      gold: { bonus: 5870, summAll: 312500 },
      platinum: { bonus: 12400, summAll: 640000 },
      premium: { bonus: 0, summAll: 0 },
    }[levelId] || { bonus: 1000, summAll: 0 };
    var lv = levelById(levelId);
    return {
      registered: true,
      level: lv.id,
      bonus: demo.bonus,
      discount: lv.discount,
      cashback: lv.cashback,
      summAll: demo.summAll,
      cardUrl: "https://cards.teyca.ru/download/",
      demo: true,
    };
  }

  function normalizeServer(d) {
    if (!d || !d.registered) return { registered: false, phone: d && d.phone, firstName: d && d.firstName, lastName: d && d.lastName };
    var id = d.levelId || levelFromName(d.level, d.template);
    var lv = levelById(id);
    return {
      registered: true,
      level: id,
      bonus: Number(d.bonus) || 0,
      discount: d.discountPercent != null ? Number(d.discountPercent) : lv.discount,
      cashback: d.cashback != null ? Number(d.cashback) : lv.cashback,
      summAll: Number(d.summAll) || 0,
      cardUrl: d.cardUrl || "",
      holder: d.holder || "",
    };
  }

  var API_FALLBACK = "https://www.dubrest.ru";
  function apiBase() {
    var route = window.DUB_API_ROUTE;
    if (route && route.base) return route.base;
    var h = location.hostname;
    if (/(^|\.)dubrest\.ru$/.test(h) || h === "localhost" || h === "127.0.0.1") return "";
    return API_FALLBACK;
  }
  function apiFetch(path, opts) {
    var base = apiBase();
    return fetch(base + path, opts).then(function (res) {
      var ct = String(res.headers.get("content-type") || "").toLowerCase();
      var htmlErr = [403, 404, 502, 503, 504].indexOf(res.status) !== -1 && ct.indexOf("application/json") === -1;
      if (!htmlErr || base || location.origin === API_FALLBACK) return res;
      window.DUB_API_ROUTE = window.DUB_API_ROUTE || { base: "" };
      window.DUB_API_ROUTE.base = API_FALLBACK;
      return fetch(API_FALLBACK + path, opts);
    }, function (err) {
      if (base || location.origin === API_FALLBACK) throw err;
      window.DUB_API_ROUTE = window.DUB_API_ROUTE || { base: "" };
      window.DUB_API_ROUTE.base = API_FALLBACK;
      return fetch(API_FALLBACK + path, opts);
    });
  }
  function currentToken() {
    var a = account();
    if (a && a.token) return a.token;
    try {
      var sess = JSON.parse(localStorage.getItem("dub-guest-session") || "null");
      if (sess && sess.token && (!sess.expiresAt || sess.expiresAt > Date.now())) return sess.token;
    } catch (e) {}
    return "";
  }

  function authHeaders() {
    var h = { "Content-Type": "application/json" };
    var tok = currentToken();
    if (tok) h.Authorization = "OAuth " + tok;
    return h;
  }

  function loadStatus(force) {
    if (!force && (state.status === "loading" || state.status === "ready" || state.status === "error")) return;
    var a = account();
    if (!a || !a.loggedIn) return;
    if (PREVIEW) {
      var mode = params.get("loyalty") || "card";
      if (state.done) mode = "card";
      state.data = mode === "register" ? { registered: false } : demoCard(params.get("level") || "bronze");
      if (state.done) state.data = demoCard("bronze");
      state.status = "ready";
      schedule();
      return;
    }
    state.status = "loading";
    apiFetch("/api/loyalty/status", { headers: authHeaders(), cache: "no-store", credentials: "omit" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (res) {
        if (res.status === 401) {
          // Yandex ID session is not accepted: keep the profile tab intact, offer a retry.
          state.status = "error";
          schedule();
          return;
        }
        if (!res.ok) throw new Error("status " + (res.j && res.j.error));
        state.data = normalizeServer(res.j);
        state.status = "ready";
        schedule();
      })
      .catch(function () {
        state.status = "error";
        schedule();
      });
  }

  /* ---------- Rendering ---------- */
  function cardHtml(d) {
    var lv = levelById(d.level);
    var premium = lv.id === "premium";
    var a = account() || {};
    var holder = personName(d.holder || (a.profile && a.profile.name) || "");
    var main = premium
      ? '<div class="loy-stat"><span>' + esc(t("discount")) + '</span><b>' + esc((d.discount || 10) + "%") + "</b></div>"
      : '<div class="loy-stat"><span>' + esc(t("bonuses")) + "</span><b>" + esc(fmtNum(d.bonus)) + "</b></div>";
    var second = premium
      ? '<div class="loy-stat"><span>' + esc(t("bonuses")) + "</span><b>" + esc(fmtNum(d.bonus)) + "</b></div>"
      : '<div class="loy-stat"><span>' + esc(t("cashback")) + "</span><b>" + esc(t("cashbackValue")(d.cashback != null ? d.cashback : lv.cashback)) + "</b></div>";

    var progress = "";
    if (!premium) {
      var idx = LEVELS.indexOf(lv);
      var next = LEVELS[idx + 1];
      if (next && next.from != null) {
        var span = next.from - lv.from;
        var pct = Math.max(0, Math.min(100, ((d.summAll - lv.from) / span) * 100));
        progress =
          '<div class="loy-progress">' +
          '<div class="loy-progress__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
          '<div class="loy-progress__text">' + esc(t("toNext")(fmtRub(Math.max(0, next.from - d.summAll)), levelName(next.id))) + "</div>" +
          "</div>";
      } else {
        progress = '<div class="loy-progress"><div class="loy-progress__text">' + esc(t("topLevel")) + "</div></div>";
      }
    }

    var link = d.cardUrl
      ? '<a class="acc-btn loy-card__btn" href="' + esc(d.cardUrl) + '" target="_blank" rel="noopener">' + esc(t("openCard")) + "</a>"
      : "";

    return (
      '<div class="loy-card loy-card--' + lv.id + '" style="--loy-bg:' + lv.bg + ";--loy-fg:" + lv.fg + '">' +
      '<div class="loy-card__top">' +
      '<img class="loy-card__mark" src="' + ASSETS + "logo-" + lv.id + '.png" alt="">' +
      '<div class="loy-card__status"><span>' + esc(t("status")) + "</span><b>" + esc(levelName(lv.id)) + "</b></div>" +
      "</div>" +
      '<img class="loy-card__word" src="' + ASSETS + "strip-" + lv.id + '.png" alt="Дубровский">' +
      '<div class="loy-card__stats">' + main + second +
      '<div class="loy-stat loy-stat--holder"><span>' + esc(t("holder")) + "</span><b>" + esc(holder || levelName(lv.id)) + "</b></div>" +
      "</div>" +
      progress +
      (link ? '<div class="loy-card__actions">' + link + "</div>" : "") +
      "</div>" +
      '<p class="loy-rules">' + esc(t("rules")) + "</p>"
    );
  }

  function inviteHtml() {
    var a = account() || {};
    var p = a.profile || {};
    if (!form.phone) {
      var src = p.yandexPhone || p.phone || "";
      form.phone = digits(src).length >= 11 ? formatPhone(src) : "+7 ";
    }
    if (form.prefillLang && form.prefillLang !== lang() && !form.editedName && p.name) { form.firstName = ""; form.lastName = ""; }
    if (!form.firstName && !form.lastName && p.name) {
      form.prefillLang = lang();
      var parts = String(p.name).trim().split(/\s+/);
      if (parts.length >= 2) { form.firstName = parts[0]; form.lastName = parts.slice(1).join(" "); }
      else form.firstName = parts[0] || "";
      form.firstName = personName(form.firstName);
      form.lastName = personName(form.lastName);
    }
    var bronze = levelById("bronze");
    return (
      '<div class="loy-invite">' +
      '<div class="loy-mini loy-card--bronze" style="--loy-bg:' + bronze.bg + ";--loy-fg:" + bronze.fg + '">' +
      '<img class="loy-mini__mark" src="' + ASSETS + 'logo-bronze.png" alt="">' +
      '<div class="loy-mini__text"><span>' + esc(t("status")) + "</span><b>" + esc(levelName("bronze")) + " · +" + fmtNum(WELCOME) + "</b></div>" +
      "</div>" +
      '<div class="loy-invite__copy"><h4 class="loy-invite__title">' + esc(t("inviteTitle")) + "</h4>" +
      '<p class="loy-invite__text">' + esc(t("inviteText")) + "</p></div>" +
      "</div>" +
      '<form class="loy-form" data-loy-form novalidate>' +
      '<div class="acc-field"><label class="acc-label" for="loy-last">' + esc(t("lastName")) + '</label><input id="loy-last" class="acc-input" type="text" autocomplete="family-name" data-loy="lastName" value="' + esc(form.lastName) + '"></div>' +
      '<div class="acc-field"><label class="acc-label" for="loy-first">' + esc(t("firstName")) + '</label><input id="loy-first" class="acc-input" type="text" autocomplete="given-name" data-loy="firstName" value="' + esc(form.firstName) + '"></div>' +
      '<div class="acc-field"><label class="acc-label" for="loy-phone">' + esc(t("phone")) + '</label><input id="loy-phone" class="acc-input" type="tel" inputmode="tel" autocomplete="tel" data-loy="phone" value="' + esc(form.phone || "+7 ") + '"></div>' +
      '<div class="acc-field"><span class="acc-label">' + esc(t("gender")) + '</span><div class="loy-gender" role="radiogroup" aria-label="' + esc(t("gender")) + '">' +
      '<button type="button" class="loy-gender__btn' + (form.gender === "м" ? " is--active" : "") + '" role="radio" aria-checked="' + (form.gender === "м") + '" data-loy-gender="м">' + esc(t("male")) + "</button>" +
      '<button type="button" class="loy-gender__btn' + (form.gender === "ж" ? " is--active" : "") + '" role="radio" aria-checked="' + (form.gender === "ж") + '" data-loy-gender="ж">' + esc(t("female")) + "</button>" +
      "</div></div>" +
      '<div class="acc-field"><label class="acc-label" for="loy-bday">' + esc(t("birthday")) + '</label><input id="loy-bday" class="acc-input loy-date" type="text" inputmode="numeric" placeholder="' + esc(lang() === "en" ? "DD/MM/YYYY" : "дд.мм.гггг") + '" maxlength="10" data-loy="birthday" value="' + esc(form.birthday) + '"></div>' +
      '<div class="loy-consents">' +
      '<label class="acc-check"><input type="checkbox" data-loy="privacy"' + (form.privacy ? " checked" : "") + "><span>" + esc(t("privacy")) + "</span></label>" +
      '<label class="acc-check"><input type="checkbox" data-loy="ads"' + (form.ads ? " checked" : "") + "><span>" + esc(t("ads")) + "</span></label>" +
      "</div>" +
      (state.formError ? '<p class="acc-error loy-error">' + esc(state.formError) + "</p>" : "") +
      '<div class="acc-actions loy-actions"><button type="submit" class="acc-btn" data-loy-submit' + (state.busy ? " disabled" : "") + ">" + esc(state.busy ? t("joining") : t("join")) + "</button></div>" +
      "</form>"
    );
  }

  function sectionHtml() {
    var body;
    if (state.status === "loading" || state.status === "idle") body = '<p class="acc-muted">' + esc(t("loading")) + "</p>";
    else if (state.status === "error") body = '<p class="acc-error">' + esc(t("unavailable")) + '</p><div class="acc-actions"><button type="button" class="acc-btn acc-btn--ghost" data-loy-retry>' + esc(t("retry")) + "</button></div>";
    else if (state.data && state.data.registered) body = cardHtml(state.data);
    else body = inviteHtml();
    return (
      '<section class="acc-sec loy-sec" data-loy-root data-loy-lang="' + lang() + '" data-loy-state="' + esc(state.status + (state.data && state.data.registered ? ":" + state.data.level : "")) + '">' +
      '<div class="acc-sec__head"><h3 class="acc-h">' + esc(t("title")) + "</h3></div>" +
      body +
      "</section>"
    );
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; mount(); });
  }

  function mount() {
    var panel = document.querySelector(".acc-panel");
    if (!panel) return;
    var form0 = panel.querySelector(".acc-profile-form");
    var existing = panel.querySelector("[data-loy-root]");
    if (!form0) { if (existing) existing.remove(); return; }
    var a = account();
    if (!a || !a.loggedIn) return;
    loadStatus(false);
    var html = sectionHtml();
    if (existing) {
      if (existing.outerHTML !== html) {
        var active = document.activeElement;
        var keepId = active && existing.contains(active) ? active.id : "";
        var selStart = keepId && active.setSelectionRange ? active.selectionStart : null;
        existing.outerHTML = html;
        if (keepId) {
          var el = document.getElementById(keepId);
          if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) {} }
        }
      }
      return;
    }
    var sec = form0.closest(".acc-sec");
    if (sec) sec.insertAdjacentHTML("beforebegin", html);
  }

  /* ---------- Events ---------- */
  function readForm(root) {
    root.querySelectorAll("[data-loy]").forEach(function (el) {
      var k = el.dataset.loy;
      if (el.type === "checkbox") form[k] = el.checked;
      else form[k] = el.value;
    });
  }

  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el || !el.dataset || !el.dataset.loy) return;
    if (el.dataset.loy === "firstName" || el.dataset.loy === "lastName") form.editedName = true;
    if (el.dataset.loy === "birthday") {
      var bd = digits(el.value).slice(0, 8);
      var sep = lang() === "en" ? "/" : ".";
      var bv = bd.slice(0, 2);
      if (bd.length > 2) bv += sep + bd.slice(2, 4);
      if (bd.length > 4) bv += sep + bd.slice(4, 8);
      el.value = bv;
    }
    if (el.dataset.loy === "phone") {
      var d = digits(el.value);
      if (d.charAt(0) === "7" || d.charAt(0) === "8") d = d.slice(1);
      d = d.slice(0, 10);
      el.value = d ? formatPhone("7" + d) : "+7 ";
      try { el.setSelectionRange(el.value.length, el.value.length); } catch (x) {}
    }
    form[el.dataset.loy] = el.type === "checkbox" ? el.checked : el.value;
  });

  document.addEventListener("focusin", function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.loy === "phone" && (!el.value || el.value.indexOf("+7") !== 0)) el.value = "+7 ";
  });

  document.addEventListener("keydown", function (e) {
    var el = e.target;
    if (!el || !el.dataset || el.dataset.loy !== "phone") return;
    var s = el.selectionStart, en = el.selectionEnd;
    if (s == null) return;
    if ((e.key === "Backspace" && s <= 3 && en <= 3) || (e.key === "Delete" && s < 3 && en <= 3)) {
      e.preventDefault();
      try { el.setSelectionRange(Math.max(3, s), Math.max(3, en)); } catch (x) {}
    }
  }, true);

  document.addEventListener("click", function (e) {
    var g = e.target.closest && e.target.closest("[data-loy-gender]");
    if (g) {
      e.preventDefault();
      var root = g.closest("[data-loy-root]");
      if (root) readForm(root);
      form.gender = form.gender === g.dataset.loyGender ? "" : g.dataset.loyGender;
      schedule();
      return;
    }
    if (e.target.closest && e.target.closest("[data-loy-retry]")) {
      e.preventDefault();
      loadStatus(true);
    }
  });

  document.addEventListener("submit", function (e) {
    var f = e.target.closest && e.target.closest("[data-loy-form]");
    if (!f) return;
    e.preventDefault();
    readForm(f);
    state.formError = "";
    if (!form.lastName.trim() || !form.firstName.trim()) { state.formError = t("errRequired"); schedule(); return; }
    if (digits(form.phone).length !== 11) { state.formError = t("errPhone"); schedule(); return; }
    if (!form.privacy) { state.formError = t("errPrivacy"); schedule(); return; }
    state.busy = true;
    schedule();
    if (PREVIEW) {
      setTimeout(function () {
        state.busy = false;
        state.done = true;
        state.data = demoCard("bronze");
        state.status = "ready";
        schedule();
      }, 400);
      return;
    }
    apiFetch("/api/loyalty/register", {
      method: "POST",
      headers: authHeaders(),
      credentials: "omit",
      body: JSON.stringify({
        lastName: form.lastName.trim(),
        firstName: form.firstName.trim(),
        phone: "+" + digits(form.phone),
        gender: form.gender,
        birthday: form.birthday,
        privacyAccepted: !!form.privacy,
        advertisingAccepted: !!form.ads,
      }),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        state.busy = false;
        if (!res.ok) throw new Error("register");
        state.data = normalizeServer(res.j);
        state.status = "ready";
        schedule();
      })
      .catch(function () {
        state.busy = false;
        state.formError = t("errServer");
        schedule();
      });
  });

  var mo = new MutationObserver(schedule);
  function start() {
    mo.observe(document.body, { childList: true, subtree: true });
    schedule();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.DUBROVSKY_LOYALTY = {
    reload: function () { state.status = "idle"; loadStatus(true); },
    getState: function () { return JSON.parse(JSON.stringify(state)); },
  };
})();
