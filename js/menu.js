[... earlier output omitted: 1345 lines, 53220 characters dropped from the start ...]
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
      ${mobileBrandHeaderHtml()}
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
  $("#cart-link")?.addEventListener("click", openOrder);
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
  }
}

function bindOrderPanel() {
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
