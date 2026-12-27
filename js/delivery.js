[... earlier output omitted: 564 lines, 19910 characters dropped from the start ...]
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

  function cartStats() {
    const items = cartEntries();
    let count = 0;
    let subtotal = 0;
    for (const it of items) {
      count += it.qty;
      subtotal += it.lineTotal;
    }
    const fee = dlv.draft.deliveryType === "courier" && count > 0 ? dlv.estimate.fee : 0;
    return { items, count, subtotal, fee, total: subtotal + fee };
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

  function cardControlHtml(dishId) {
    const dish = dlv.dishesById.get(dishId);
    if (!dish) return "";
    if (isAlcoholicDish(dish)) {
      return '<span class="dlv-badge-dinein">' + esc(t("dineinOnly")) + "</span>";
    }
    const qty = Number(dlv.cart[dishId] || 0);
    if (qty > 0) {
      return (
        '<div class="dlv-stepper">' +
        '<button type="button" class="dlv-stepper__btn" data-dlv-dec="' + esc(dishId) + '" aria-label="−">−</button>' +
        '<span class="dlv-stepper__num">' + qty + "</span>" +
        '<button type="button" class="dlv-stepper__btn" data-dlv-inc="' + esc(dishId) + '" aria-label="+">+</button>' +
        "</div>"
      );
    }
    return '<button type="button" class="dlv-add" data-dlv-add="' + esc(dishId) + '">' + esc(t("addToCart")) + "</button>";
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
      if (!isDel) {
        if (ctrl) ctrl.remove();
        return;
      }
      if (!ctrl) {
        ctrl = document.createElement("div");
        ctrl.className = "dlv-card-ctrl";
        parent.appendChild(ctrl);
      }
      ctrl.innerHTML = cardControlHtml(dishId);
    });
  }

  /* ---------- Checkout Drawer ---------- */
  function renderDrawer() {
    const ov = document.getElementById("dlv-checkout-overlay");
    if (!ov) return;
    if (!dlv.drawerOpen) {
      ov.hidden = true;
      return;
    }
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
        '<span class="dlv-calc__text">' + esc(t("expressCourier")) + " · ~" + dlv.estimate.etaMin + "–" + dlv.estimate.etaMax + " " + esc(t("minShort")) + "</span>" +
        "</div>" +
        '<div class="dlv-calc__price">' + esc(formatRub(dlv.estimate.fee)) + "</div>" +
        "</div>"
      : '<div class="dlv-calc">' +
        '<div class="dlv-calc__left"><span class="dlv-calc__text">' + esc(t("pickupReady")) + "</span></div>" +
        '<div class="dlv-calc__price">' + esc(t("free")) + "</div>" +
        "</div>";

    const canSubmit = stats.count > 0 && (!isCourier || addrValid);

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
      '<section class="dlv-sec">' +
      '<div class="dlv-sec__head">' +
      '<h3 class="dlv-sec__title">' + esc(t("orderItems")) + "</h3>" +
      '<span class="dlv-sec__hint">' + esc(t("dishesCount")(stats.count)) + "</span>" +
      "</div>" +
      itemsHtml +
      "</section>" +
      (stats.count > 0
        ? '<section class="dlv-sec">' +
          '<div class="dlv-sec__head"><h3 class="dlv-sec__title">' + esc(t("extra")) + "</h3></div>" +
          '<div class="dlv-extra">' +
          '<div class="dlv-extra__cutlery">' +
          '<span class="dlv-label">' + esc(t("cutlery")) + "</span>" +
          '<div class="dlv-stepper dlv-stepper--sm">' +
          '<button type="button" class="dlv-stepper__btn" data-dlv-cutlery="-1" aria-label="−">−</button>' +
          '<span class="dlv-stepper__num">' + dlv.draft.cutlery + "</span>" +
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
          "</section>"
        : "") +
      "</div>" +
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
          '<div class="dlv-sum__line"><span>' + esc(isCourier ? t("deliveryLineCourier") : t("deliveryLinePickup")) + "</span><span>" + esc(formatRub(stats.fee)) + "</span></div>" +
          '<div class="dlv-sum__line dlv-sum__line--total"><span>' + esc(t("total")) + "</span><span>" + esc(formatRub(stats.total)) + "</span></div>" +
          "</div>" +
          (DELIVERY_ORDERING_PAUSED
            ? '<a class="dlv-pay-btn" data-dlv-paused="1" href="https://dubrest.ru/#delivery">' + esc(t("serviceUnavailable")) + "</a>"
            : '<button type="button" class="dlv-pay-btn" data-dlv-submit' + (canSubmit ? "" : " disabled") + ">" +
              esc(t("payBtn")) + " " + esc(formatRub(stats.total)) +
              "</button>") +
          "</div>"
        : "") +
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

    const mapBlock = isCourier
      ? '<button type="button" class="dlv-pay-btn dlv-pay-btn--ghost" data-dlv-toggle-map>' +
        PIN_ICON + " " + esc(dlv.mapOpen ? t("hideMapBtn") : t("trackMapBtn")) +
        "</button>" +
        '<div class="dlv-map"' + (dlv.mapOpen ? "" : " hidden") + ">" +
        '<div class="dlv-map__head">' +
        '<span class="dlv-label">' + esc(t("mapTitle")) + "</span>" +
        '<span class="dlv-sec__hint">' + esc(t("mapLive")) + "</span>" +
        "</div>" +
        '<div class="dlv-map__canvas">' +
        '<svg class="dlv-map__svg" viewBox="0 0 420 120" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M 32 92 C 110 86, 155 44, 230 48 S 335 30, 386 28" fill="none" stroke="rgba(241,233,218,0.18)" stroke-width="3" stroke-dasharray="6 6"/>' +
        '<path d="M 32 92 C 110 86, 155 44, 210 47" fill="none" stroke="#C6A443" stroke-width="3.2" stroke-linecap="round"/>' +
        '<circle cx="32" cy="92" r="6" fill="#F1E9DA"/>' +
        '<circle cx="210" cy="47" r="11" fill="rgba(198,164,67,0.25)"/>' +
        '<circle cx="210" cy="47" r="5.5" fill="#FC3F1D" stroke="#F1E9DA" stroke-width="1.5"/>' +
        '<circle cx="386" cy="28" r="6" fill="#C6A443"/>' +
        "</svg>" +
        "</div>" +
        '<div class="dlv-map__foot">' +
        '<span>' + esc(t("mapFrom")) + "</span>" +
        '<span>' + esc(ord.address) + "</span>" +
        "</div>" +
        "</div>"
      : "";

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
      '<div><span class="dlv-label">' + esc(isCourier ? t("etaLabel") : t("etaPickupLabel")) + '</span><div class="dlv-eta__time">' + esc(formatTimeHHMM(etaStart)) + "–" + esc(formatTimeHHMM(etaEnd)) + "</div></div>" +
      (isCourier
        ? '<div class="dlv-courier-box"><span class="dlv-label">' + esc(t("courierLabel")) + '</span><div class="dlv-courier-box__row"><span class="dlv-ya"><span class="dlv-ya__mark">Я</span><span>' + esc(t("yandexCourier")) + '</span></span><span class="dlv-calc__text">' + esc(t("expressCourier")) + "</span></div></div>"
        : "") +
      "</div>" +
      mapBlock +
      "</div>" +
      '<aside class="dlv-status__side">' +
      '<h3 class="dlv-status__side-title">' + esc(t("yourOrder")) + "</h3>" +
      '<div class="dlv-status__items">' + itemsHtml + "</div>" +
      '<div class="dlv-sum">' +
      '<div class="dlv-sum__line"><span>' + esc(t("dishesLine")) + " · " + ord.count + "</span><span>" + esc(formatRub(ord.subtotal)) + "</span></div>" +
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

  async function submitOrder() {
    if (DELIVERY_ORDERING_PAUSED) {
      dlvToast(t("serviceUnavailable"));
      return;
    }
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
        dlv.draft.cutlery = Math.max(0, Math.min(20, (Number(dlv.draft.cutlery) || 0) + delta));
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

  let addrTimer = null;
  document.addEventListener("input", (e) => {
    const field = e.target.dataset?.dlvField;
    if (!field) return;
    dlv.draft[field] = e.target.value;
    saveDraft();
    if (field === "address") {
      clearTimeout(addrTimer);
      addrTimer = setTimeout(() => {
        refreshEstimate().then(() => {
          const priceEl = document.querySelector(".dlv-calc__price");
          const textEl = document.querySelector(".dlv-calc__text");
          if (priceEl) priceEl.textContent = formatRub(dlv.estimate.fee);
          if (textEl) {
            textEl.textContent =
              t("expressCourier") + " · ~" + dlv.estimate.etaMin + "–" + dlv.estimate.etaMax + " " + t("minShort");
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

  /* ---------- Public Controller ---------- */
  window.DUBROVSKY_DELIVERY = {
    setMode,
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
    });
  } else {
    startObserver();
    loadMenuData();
  }
})();
