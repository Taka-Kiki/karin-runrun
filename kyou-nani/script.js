const STORAGE_KEY = "kondate_menus";
const MENU_LIST_KEY = "kondate_menu_list";
const STOCK_KEY = "kondate_stock";
const MEMO_KEY = "kondate_calendar_memo";
const EVENTS_KEY = "kondate_events";
const SIDES_KEY = "kondate_sides";
const WEEKDAY_TYPES_KEY = "kondate_weekday_types";
const PRESET_TAGS = ["いつもの", "お気に入り"];
const CUSTOM_TAGS_KEY = "kondate_custom_tags";
const TAG_ORDER_KEY = "kondate_tag_order";
const STOCK_CATEGORIES = { fridge: "冷蔵庫", freezer: "冷凍庫", pantry: "常温・調味料" };
const STOCK_SUBCATEGORIES = {
  fridge: { staple: "常備品", vegetable: "野菜" },
  freezer: { meat_fish: "肉・魚", vegetable: "野菜" },
  pantry: { room_temp: "常温", seasoning: "調味料", topping: "トッピング", canned: "缶" },
};
const SUBCAT_ORDER = { fridge: ["staple", "vegetable", ""], freezer: ["meat_fish", "vegetable", ""], pantry: ["room_temp", "seasoning", "topping", "canned", ""] };

// ===== Firebase =====
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBsGx15Iqefe-OksgqXCeB8pLQQSFTAjQw",
  authDomain: "kyou-nani.firebaseapp.com",
  databaseURL: "https://kyou-nani-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "kyou-nani",
  storageBucket: "kyou-nani.firebasestorage.app",
  messagingSenderId: "500768937988",
  appId: "1:500768937988:web:c9eaed25e254baac6afd51"
};

const FIREBASE_PATHS = {
  menus: "menus",
  menuList: "menuList",
  stock: "stock",
  memo: "memo",
  customTags: "customTags",
  events: "events",
  tagOrder: "tagOrder",
  sides: "sides",
  weekdayTypes: "weekdayTypes",
  sheetCurrent: "sheets/current",
  sheetHistory: "sheets/history",
  sheetSettings: "sheets/settings",
};

// Family-local-guide Firebase (買い物リスト連携用)
const FAMILY_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDmrT37_DwQUbYoY9d3jZmVCDahWlsjkU0",
  authDomain: "family-local-guide.firebaseapp.com",
  databaseURL: "https://family-local-guide-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "family-local-guide",
  storageBucket: "family-local-guide.firebasestorage.app",
  messagingSenderId: "903018887987",
  appId: "1:903018887987:web:c6102e017c154753535c46"
};

let familyDb = null;

let kondateDb = null;
let _menusCache = null;
let _menuListCache = null;
let _stockCache = null;
let _memoCache = null;
let _customTagsCache = null;
let _tagOrderCache = null;
let _eventsCache = null;
let _sidesCache = null;
let _weekdayTypesCache = null;
let sidesEditMode = false;
let _localMenusSnapshot = {};

// ===== State =====
let currentYear;
let currentMonth; // 0-indexed
let editingDate = null; // "YYYY-MM-DD"
let activeTab = "calendar";

// Menu list state
let editingMenuId = null; // null = add, string = edit
let menuListFilterTag = null;
let menuListFilterDeck = null; // 2週間シートの手札の種類で絞り込み
let menuListSearchQuery = "";
let modalFilterTag = null;
let menuListPickMode = null; // { entryIdx, editingDate, menuEntries, eventValue, eventValue2 }
let memoPickMode = false; // true when picking menu for memo "作りたい"

// Multi-entry modal state
let menuEntries = []; // [{value: "", mode: "manual"}]

// Stock state
let stockCategory = localStorage.getItem("kondate_stock_cat") || "fridge";
let stockSearchQuery = "";
let editingStockId = null;

// ===== DOM =====
const $ = (id) => document.getElementById(id);
const monthLabel = $("monthLabel");
const calendarGrid = $("calendarGrid");
const prevMonthBtn = $("prevMonth");
const nextMonthBtn = $("nextMonth");
const todayBtn = $("todayBtn");

// Calendar Modal
const menuModal = $("menuModal");
const menuModalTitle = $("menuModalTitle");
const menuEntriesEl = $("menuEntries");
const addEntryBtn = $("addEntryBtn");
const menuSaveBtn = $("menuSaveBtn");
const menuCopyNextBtn = $("menuCopyNextBtn");
const menuDeleteBtn = $("menuDeleteBtn");
const menuCancelBtn = $("menuCancelBtn");
const menuSuggestions = $("menuSuggestions");
const menuSuggestionsList = $("menuSuggestionsList");

// Menu List Tab
const menulistSearch = $("menulistSearch");
const menulistTags = $("menulistTags");
const menulistItems = $("menulistItems");
const menulistEmpty = $("menulistEmpty");
const addMenuBtn = $("addMenuBtn");

// Menu Edit Modal
const menuEditModal = $("menuEditModal");
const menuEditTitle = $("menuEditTitle");
const menuEditName = $("menuEditName");
const menuEditTagsList = $("menuEditTagsList");
const menuEditSaveBtn = $("menuEditSaveBtn");
const menuEditCancelBtn = $("menuEditCancelBtn");

// Stock Tab
const stockSearch = $("stockSearch");
const stockItems = $("stockItems");
const stockEmpty = $("stockEmpty");
const stockAlerts = $("stockAlerts");
const addStockBtn = $("addStockBtn");

// Stock Edit Modal
const stockEditModal = $("stockEditModal");
const stockEditTitle = $("stockEditTitle");
const stockEditName = $("stockEditName");
const stockEditCategory = $("stockEditCategory");
const stockEditExpiry = $("stockEditExpiry");
const stockEditMemo = $("stockEditMemo");
const stockEditQty = $("stockEditQty");
const stockEditSpareQty = $("stockEditSpareQty");
const stockEditSaveBtn = $("stockEditSaveBtn");
const stockEditDeleteBtn = $("stockEditDeleteBtn");
const stockEditCancelBtn = $("stockEditCancelBtn");

// Calendar Memo & Pinned Stock
const calendarMemoBody = $("calendarMemoBody");
const calendarMemoToggle = $("calendarMemoToggle");
const memoToggleArrow = $("memoToggleArrow");
const memoTsukuritai = $("memoTsukuritai");
const memoMen = $("memoMen");
const memoSakana = $("memoSakana");
const memoReitou = $("memoReitou");
const memoShitaji = $("memoShitaji");
const memoSugudeki = $("memoSugudeki");
const memoPickBtn = $("memoPickBtn");
const MEMO_FIELDS = ["tsukuritai", "men", "sakana", "reitou", "shitaji", "sugudeki"];
const MEMO_INPUTS = { tsukuritai: () => memoTsukuritai, men: () => memoMen, sakana: () => memoSakana, reitou: () => memoReitou, shitaji: () => memoShitaji, sugudeki: () => memoSugudeki };
const MEMO_ELS = [memoTsukuritai, memoMen, memoSakana, memoReitou, memoShitaji, memoSugudeki];
const pinnedStockChips = $("pinnedStockChips");
const pinnedStockEmpty = $("pinnedStockEmpty");

// Toast
const toastEl = $("toast");

// ===== Storage: Calendar Menus =====
function getMenus() {
  if (_menusCache !== null) return _menusCache;
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveMenus(menus) {
  _menusCache = menus;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(menus));
  kondateFirebaseSet(FIREBASE_PATHS.menus, menus);
}

// ===== Storage: Custom Tags =====
function getCustomTags() {
  if (_customTagsCache !== null) return _customTagsCache;
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_TAGS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCustomTags(tags) {
  _customTagsCache = tags;
  localStorage.setItem(CUSTOM_TAGS_KEY, JSON.stringify(tags));
  kondateFirebaseSet(FIREBASE_PATHS.customTags, tags);
}

function addCustomTag(name) {
  const tags = getCustomTags();
  if (!tags.includes(name) && !PRESET_TAGS.includes(name)) {
    tags.push(name);
    saveCustomTags(tags);
  }
}

function removeCustomTag(name) {
  const tags = getCustomTags().filter((t) => t !== name);
  saveCustomTags(tags);
  // Also remove from tag order
  const order = getTagOrder();
  if (order) {
    saveTagOrder(order.filter((t) => t !== name));
  }
}

// ===== Storage: Tag Order =====
function getTagOrder() {
  if (_tagOrderCache !== null) return _tagOrderCache;
  try {
    return JSON.parse(localStorage.getItem(TAG_ORDER_KEY)) || null;
  } catch {
    return null;
  }
}

function saveTagOrder(order) {
  _tagOrderCache = order;
  localStorage.setItem(TAG_ORDER_KEY, JSON.stringify(order));
  kondateFirebaseSet(FIREBASE_PATHS.tagOrder, order);
}

function getAllTags() {
  const allDefault = [...PRESET_TAGS, ...getCustomTags()];
  const order = getTagOrder();
  if (!order) return allDefault;
  // Return tags in saved order, appending any new tags not yet in order
  const ordered = order.filter((t) => allDefault.includes(t));
  const missing = allDefault.filter((t) => !order.includes(t));
  return [...ordered, ...missing];
}

// ===== Storage: Events (予定) =====
function getEvents() {
  if (_eventsCache !== null) return _eventsCache;
  try {
    return JSON.parse(localStorage.getItem(EVENTS_KEY)) || {};
  } catch {
    return {};
  }
}

function saveEvents(events) {
  _eventsCache = events;
  localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
  kondateFirebaseSet(FIREBASE_PATHS.events, events);
}

// Normalize stored value (string from old format, or array) into a clean array.
function getEventArray(dateStr) {
  const v = getEvents()[dateStr];
  if (!v) return [];
  if (typeof v === "string") {
    const t = v.trim();
    return t ? [t] : [];
  }
  if (Array.isArray(v)) return v.map((s) => (s || "").trim()).filter(Boolean);
  return [];
}

function setEventArray(dateStr, arr) {
  const events = getEvents();
  const filtered = (arr || []).map((s) => (s || "").trim()).filter(Boolean);
  if (filtered.length > 0) {
    events[dateStr] = filtered;
  } else {
    delete events[dateStr];
  }
  saveEvents(events);
}

function getEventHistory(max = 5) {
  const events = getEvents();
  const freq = {};
  for (const v of Object.values(events)) {
    const arr = typeof v === "string" ? [v] : Array.isArray(v) ? v : [];
    for (const item of arr) {
      const t = (item || "").trim();
      if (t) freq[t] = (freq[t] || 0) + 1;
    }
  }
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([name]) => name);
}

function renderEventHistory() {
  const container = $("eventHistory");
  const history = getEventHistory();
  if (history.length === 0) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  container.innerHTML = history
    .map((name) => `<button type="button" class="event-history-chip">${escapeHtml(name)}</button>`)
    .join("");
  container.querySelectorAll(".event-history-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = window._lastFocusedEventInputId || "menuEventInput";
      const target = $(targetId) || $("menuEventInput");
      target.value = btn.textContent;
    });
  });
}

function getMenuArray(dateStr) {
  const raw = getMenus()[dateStr];
  if (!raw) return [];
  // Backward compat: string → array
  if (typeof raw === "string") return raw.trim() ? [raw.trim()] : [];
  if (Array.isArray(raw)) return raw.filter((s) => s.trim());
  return [];
}

function getMenu(dateStr) {
  return getMenuArray(dateStr).join("、") || "";
}

function setMenuArray(dateStr, arr) {
  const menus = getMenus();
  const filtered = arr.map((s) => s.trim()).filter(Boolean);
  if (filtered.length > 0) {
    menus[dateStr] = filtered;
  } else {
    delete menus[dateStr];
  }
  saveMenus(menus);
}

function setMenu(dateStr, menu) {
  const menus = getMenus();
  if (menu.trim()) {
    menus[dateStr] = [menu.trim()];
  } else {
    delete menus[dateStr];
  }
  saveMenus(menus);
}

// ===== Storage: Menu List =====
function getMenuList() {
  if (_menuListCache !== null) return _menuListCache;
  try {
    return JSON.parse(localStorage.getItem(MENU_LIST_KEY)) || [];
  } catch {
    return [];
  }
}

function saveMenuList(list) {
  _menuListCache = list;
  localStorage.setItem(MENU_LIST_KEY, JSON.stringify(list));
  kondateFirebaseSet(FIREBASE_PATHS.menuList, list);
}

// deckFields: { deck, main, note, twoDay }（2週間シートの手札情報。省略時は変更しない）
function applyDeckFields(item, deckFields) {
  if (!deckFields) return;
  if (deckFields.deck) {
    item.deck = deckFields.deck;
    item.main = deckFields.main || "";
    item.note = deckFields.note || "";
    item.twoDay = !!deckFields.twoDay;
  } else {
    delete item.deck;
    delete item.main;
    delete item.note;
    delete item.twoDay;
  }
}

function addMenuItem(name, tags, deckFields) {
  const list = getMenuList();
  const item = {
    id: "m_" + Date.now(),
    name: name.trim(),
    tags: tags || [],
    usageCount: 0,
  };
  applyDeckFields(item, deckFields);
  list.push(item);
  saveMenuList(list);
}

function updateMenuItem(id, name, tags, deckFields) {
  const list = getMenuList();
  const item = list.find((m) => m.id === id);
  if (item) {
    item.name = name.trim();
    item.tags = tags || [];
    applyDeckFields(item, deckFields);
    saveMenuList(list);
  }
}

function deleteMenuItem(id) {
  const list = getMenuList().filter((m) => m.id !== id);
  saveMenuList(list);
}

// ===== Storage: Stock =====
function getStock() {
  if (_stockCache !== null) return _stockCache;
  try {
    return JSON.parse(localStorage.getItem(STOCK_KEY)) || [];
  } catch {
    return [];
  }
}

function saveStock(list) {
  _stockCache = list;
  localStorage.setItem(STOCK_KEY, JSON.stringify(list));
  kondateFirebaseSet(FIREBASE_PATHS.stock, list);
}

function addStockItem(name, category, expiry, memo, qty, spareQty, subCategory, frozenDate, dateType, pinned) {
  const list = getStock();
  list.push({
    id: "s_" + Date.now(),
    name: name.trim(),
    category: category,
    subCategory: subCategory || "",
    expiry: expiry || "",
    frozenDate: frozenDate || "",
    dateType: dateType || "frozen",
    memo: memo ? memo.trim() : "",
    qty: qty != null ? qty : 1,
    spareQty: spareQty || 0,
    pinned: !!pinned,
  });
  saveStock(list);
}

function updateStockItem(id, name, category, expiry, memo, qty, spareQty, subCategory, frozenDate, dateType, pinned) {
  const list = getStock();
  const item = list.find((s) => s.id === id);
  if (item) {
    item.name = name.trim();
    item.category = category;
    item.subCategory = subCategory || "";
    item.expiry = expiry || "";
    item.frozenDate = frozenDate || "";
    item.dateType = dateType || "frozen";
    item.memo = memo ? memo.trim() : "";
    item.qty = qty != null ? qty : 1;
    item.spareQty = spareQty || 0;
    if (pinned != null) item.pinned = !!pinned;
    saveStock(list);
  }
}

function deleteStockItem(id) {
  const list = getStock().filter((s) => s.id !== id);
  saveStock(list);
}

// ===== Storage: 副菜早見表 (Sides Guide) =====
// data shape: { ingredients: [{emoji, name, options:[..]}], soup: [..], asis: [..] }
// soup は「油揚げ・お豆腐＋α」の α（具の野菜）のリスト。ベースは固定表記。
const SIDES_SOUP_BASE = "油揚げ・お豆腐＋α";

const SIDES_PRESET = {
  ingredients: [
    { emoji: "🥬", name: "小松菜", options: ["おひたし", "ナムル", "卵炒め"] },
    { emoji: "🥬", name: "青梗菜", options: ["おひたし", "中華炒め", "ナムル"] },
    { emoji: "🌱", name: "豆苗", options: ["ナムル", "ツナ和え", "卵炒め"] },
    { emoji: "🌱", name: "もやし", options: ["ナムル", "ポン酢和え", "レンジ蒸し"] },
    { emoji: "🥬", name: "ほうれん草", options: ["おひたし", "胡麻和え", "バターソテー"] },
    { emoji: "🥬", name: "キャベツ", options: ["塩昆布和え", "コールスロー", "蒸し炒め"] },
    { emoji: "🥦", name: "ブロッコリー", options: ["温野菜", "おかか和え", "ソテー"] },
    { emoji: "🥗", name: "レタス", options: ["サラダ", "スープ", "しゃぶしゃぶ"] },
    { emoji: "🥕", name: "にんじん", options: ["しりしり", "グラッセ", "ラペ"] },
    { emoji: "🥔", name: "じゃがいも", options: ["ポテトサラダ", "粉ふき芋", "バター醤油"] },
    { emoji: "🧅", name: "玉ねぎ", options: ["丸ごとスープ", "オニオンサラダ", "炒め物"] },
    { emoji: "🍆", name: "なす", options: ["焼きなす", "煮びたし", "味噌炒め"] },
    { emoji: "🥒", name: "きゅうり", options: ["塩もみ", "たたき", "酢の物"] },
    { emoji: "🍅", name: "トマト", options: ["そのまま", "マリネ", "カプレーゼ"] },
    { emoji: "🫑", name: "ピーマン", options: ["無限ピーマン", "きんぴら", "焼きびたし"] },
    { emoji: "🍄", name: "しめじ", options: ["バター炒め", "ホイル焼き", "和え物"] },
    { emoji: "🥬", name: "大根", options: ["大根サラダ", "煮物", "なます"] },
  ],
  soup: ["小松菜", "青梗菜", "もやし", "しめじ", "玉ねぎ", "大根", "なめこ", "わかめ", "キャベツ", "じゃがいも", "長ねぎ"],
  asis: ["冷奴", "納豆", "トマト", "めかぶ", "キムチ", "もずく", "漬物", "しらす", "枝豆", "きんぴら（作り置き）"],
};

function normalizeSides(raw) {
  const data = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    ingredients: Array.isArray(data.ingredients)
      ? data.ingredients.map((r) => ({
          emoji: (r && r.emoji) || "",
          name: (r && r.name) || "",
          options: Array.isArray(r && r.options) ? r.options.filter((s) => (s || "").trim()) : [],
        }))
      : [],
    soup: Array.isArray(data.soup) ? data.soup.filter((s) => (s || "").trim()) : [],
    asis: Array.isArray(data.asis) ? data.asis.filter((s) => (s || "").trim()) : [],
  };
}

function getSides() {
  if (_sidesCache !== null) return _sidesCache;
  try {
    const raw = JSON.parse(localStorage.getItem(SIDES_KEY));
    if (raw) return normalizeSides(raw);
  } catch {}
  return normalizeSides(null);
}

function saveSides(data) {
  const norm = normalizeSides(data);
  _sidesCache = norm;
  localStorage.setItem(SIDES_KEY, JSON.stringify(norm));
  kondateFirebaseSet(FIREBASE_PATHS.sides, norm);
}

function sidesIsEmpty(data) {
  return data.ingredients.length === 0 && data.soup.length === 0 && data.asis.length === 0;
}

// 初回のみプリセット投入（サーバに一度も保存が無いときだけ／二重投入防止フラグ付き）
function seedSidesPreset() {
  if (localStorage.getItem("kondate_sidesSeeded")) return;
  localStorage.setItem("kondate_sidesSeeded", "1");
  saveSides(SIDES_PRESET);
}

// ===== 曜日ごとの調理タイプ（カレンダー見出し） =====
const WEEKDAY_TYPES_DEFAULT = ["自由", "温め", "レンジ", "麺", "魚", "冷凍", "自由"];
const WEEKDAY_TYPE_MAXLEN = 5; // index.html の maxlength と合わせる

function normalizeWeekdayTypes(raw) {
  const src = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.values(raw) : null;
  return WEEKDAY_TYPES_DEFAULT.map((_, i) => {
    const v = src && src[i];
    return typeof v === "string" ? v.slice(0, WEEKDAY_TYPE_MAXLEN) : "";
  });
}

function getWeekdayTypes() {
  if (_weekdayTypesCache !== null) return _weekdayTypesCache;
  try {
    const raw = JSON.parse(localStorage.getItem(WEEKDAY_TYPES_KEY));
    if (raw) return normalizeWeekdayTypes(raw);
  } catch {}
  return WEEKDAY_TYPES_DEFAULT.slice();
}

// 画面上の入力欄から現在値を集める（入力途中の値もそのまま拾う）
function collectWeekdayTypes() {
  const types = WEEKDAY_TYPES_DEFAULT.map(() => "");
  document.querySelectorAll(".weekday-type").forEach((el) => {
    const i = Number(el.dataset.weekday);
    if (i >= 0 && i < types.length) types[i] = el.value.trim().slice(0, WEEKDAY_TYPE_MAXLEN);
  });
  return types;
}

function renderWeekdayTypes() {
  const types = getWeekdayTypes();
  document.querySelectorAll(".weekday-type").forEach((el) => {
    if (el === document.activeElement) return; // 入力中の欄は上書きしない
    const i = Number(el.dataset.weekday);
    el.value = types[i] || "";
  });
}

let weekdayTypesSaveTimer = null;
function storeWeekdayTypes(types) {
  _weekdayTypesCache = types;
  localStorage.setItem(WEEKDAY_TYPES_KEY, JSON.stringify(types));
  kondateFirebaseSet(FIREBASE_PATHS.weekdayTypes, types);
}

function saveWeekdayTypes() {
  clearTimeout(weekdayTypesSaveTimer);
  weekdayTypesSaveTimer = setTimeout(() => {
    weekdayTypesSaveTimer = null;
    storeWeekdayTypes(collectWeekdayTypes());
  }, 500);
}

// ===== 2週間シート（日付なしの手札） =====
// 献立を日付に貼らず、2週に1回「手札」を配って紙に印刷する。
// 作らなかったカードは繰り越さない（直近2枚のシートを避けて配るので、また自然に回ってくる）。
// data shape (sheets/current):
//   { start, end, cards:[{name,deck,main,note,twoDay,urgent}], rakuchin:[同上], urgent:"", meatDay:bool, meatList:"", createdAt, by }
//   meatList はその回だけの肉の日の買い物（空なら設定の「肉の日に買うもの」）
// sheets/history/{start}: { cards:[名前], rakuchin:[名前], meatDay }
const SHEET_KEY = "kondate_sheet_current";
const SHEET_HISTORY_KEY = "kondate_sheet_history";
const SHEET_SETTINGS_KEY = "kondate_sheet_settings";
const DECKS = {
  meat: { label: "肉", icon: "🍖" },
  fish: { label: "魚", icon: "🐟" },
  quick: { label: "ぱぱっと", icon: "⚡" },
  rakuchin: { label: "らくちん", icon: "🥫" },
};
const MAIN_DECKS = ["meat", "fish", "quick"]; // 主菜の手札（らくちんは別枠）
const SHEET_SETTINGS_DEFAULT = {
  counts: { meat: 6, fish: 4, quick: 2, rakuchin: 6 }, // 手札（肉・魚）は選べるよう10枚以上
  meatList: "豚こま 1kg・鶏もも 1kg・手羽元 0.8kg（安ければひき肉 300g）",
};
const SHEET_DAYS = 14;
const SHEET_AVOID_RECENT = 2;          // 直近いくつのシートに出たものを避けるか
const MAIN_CAP = 2;                    // 1枚のシートで同じメイン食材は2枚まで
const MAIN_CAP_OVERRIDE = { "ひき肉": 1 }; // ひき肉は「安い時だけ」なので1枚まで
const MEAT_DAY_INTERVAL_DAYS = 21;     // 前回の肉の日から3週間以上空いたら肉の日を入れる（≒月1）
const BLANK_LINES_PER_WEEK = 2;        // 印刷時、週ごとの「＋ もらい物・買った物」空欄（2列の行がそろうよう、カードが奇数なら1つ）
const REDEAL_REPLACE_DAYS = 3;         // 開始から3日以内の配り直しは「置き換え」（前のシートは使わなかった扱い）
const SHEET_HISTORY_KEEP_DAYS = 120;   // これより古い履歴は保存時に削除

let _sheetCache = null;
let _sheetHistoryCache = null;
let _sheetSettingsCache = null;

function readLocalJson(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v == null ? fallback : v;
  } catch {
    return fallback;
  }
}

// Firebase は配列をオブジェクト（{"0":..,"2":..}）で返すことがあるので、どちらでも配列にする
function asList(v) {
  if (Array.isArray(v)) return v.filter((x) => x != null);
  if (v && typeof v === "object") return Object.values(v).filter((x) => x != null);
  return [];
}

function normalizeSheetCard(c) {
  if (!c || typeof c !== "object") return null;
  const name = String(c.name || "").trim();
  if (!name) return null;
  return {
    name,
    deck: c.deck || "",
    main: c.main || "",
    note: c.note || "",
    twoDay: !!c.twoDay,
    urgent: !!c.urgent,
    week: c.week === 1 || c.week === 2 ? c.week : 0, // 0 = 未割り当て（表示時に自動で振り分け）
  };
}

function normalizeSheet(raw) {
  if (!raw || typeof raw !== "object" || !raw.start) return null;
  return {
    start: raw.start,
    end: raw.end || toDateKey(addDays(parseDateKey(raw.start), SHEET_DAYS - 1)),
    cards: asList(raw.cards).map(normalizeSheetCard).filter(Boolean),
    rakuchin: asList(raw.rakuchin).map(normalizeSheetCard).filter(Boolean),
    urgent: raw.urgent || "",
    meatDay: !!raw.meatDay,
    meatList: typeof raw.meatList === "string" ? raw.meatList.trim() : "",
    createdAt: raw.createdAt || 0,
    by: raw.by || "",
  };
}

function getSheet() {
  if (_sheetCache !== null) return _sheetCache || null;
  return normalizeSheet(readLocalJson(SHEET_KEY, null));
}

function getSheetHistory() {
  if (_sheetHistoryCache !== null) return _sheetHistoryCache;
  const v = readLocalJson(SHEET_HISTORY_KEY, {});
  return v && typeof v === "object" ? v : {};
}

function getSheetSettings() {
  const raw = _sheetSettingsCache !== null ? _sheetSettingsCache : readLocalJson(SHEET_SETTINGS_KEY, {});
  const r = raw && typeof raw === "object" ? raw : {};
  const counts = { ...SHEET_SETTINGS_DEFAULT.counts };
  Object.keys(counts).forEach((k) => {
    const n = Number(r.counts && r.counts[k]);
    if (Number.isFinite(n) && n >= 0) counts[k] = Math.min(12, Math.floor(n));
  });
  return {
    counts,
    meatList: typeof r.meatList === "string" && r.meatList.trim() ? r.meatList : SHEET_SETTINGS_DEFAULT.meatList,
  };
}

function sheetHistoryEntry(sheet) {
  return {
    cards: sheet.cards.map((c) => c.name),
    rakuchin: sheet.rakuchin.map((c) => c.name),
    meatDay: !!sheet.meatDay,
  };
}

// replacedStart: 配り直しで置き換えるシートの開始日（その履歴は消す）
function saveSheet(sheet, replacedStart) {
  const norm = normalizeSheet(sheet);
  if (norm) assignWeeks(norm.cards); // 週の振り分けは保存時に確定（入れ替えで他のカードが動かないように）
  if (!norm) return;
  _sheetCache = norm;
  localStorage.setItem(SHEET_KEY, JSON.stringify(norm));
  kondateFirebaseSet(FIREBASE_PATHS.sheetCurrent, norm, { notify: true });
  // 履歴も同じ開始日のキーで更新（入れ替え・同日の配り直しは上書き）
  const hist = { ...getSheetHistory(), [norm.start]: sheetHistoryEntry(norm) };
  const updates = { [norm.start]: hist[norm.start] };
  const removeKeys = Object.keys(hist).filter((k) => daysBetween(k, norm.start) > SHEET_HISTORY_KEEP_DAYS);
  if (replacedStart && replacedStart !== norm.start) removeKeys.push(replacedStart);
  removeKeys.forEach((k) => {
    delete hist[k];
    updates[k] = null;
  });
  _sheetHistoryCache = hist;
  localStorage.setItem(SHEET_HISTORY_KEY, JSON.stringify(hist));
  if (kondateDb) {
    kondateDb.ref(FIREBASE_PATHS.sheetHistory).update(updates).catch((err) => {
      console.error("Firebase write error:", FIREBASE_PATHS.sheetHistory, err.message || err);
    });
  }
  renderSheet();
}

function saveSheetSettings(settings) {
  _sheetSettingsCache = settings;
  localStorage.setItem(SHEET_SETTINGS_KEY, JSON.stringify(settings));
  kondateFirebaseSet(FIREBASE_PATHS.sheetSettings, settings);
}

// --- 日付ユーティリティ（YYYY-MM-DD はローカル日付） ---
function toDateKey(date) {
  return formatDateStr(date.getFullYear(), date.getMonth(), date.getDate());
}
function parseDateKey(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function addDays(date, n) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + n);
  return d;
}
function daysBetween(fromKey, toKey) {
  return Math.round((parseDateKey(toKey) - parseDateKey(fromKey)) / 86400000);
}
function formatMonthDay(key) {
  const d = parseDateKey(key);
  const wd = "日月火水木金土"[d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()}(${wd})`;
}

// --- 配る ---
function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function deckPool(deck) {
  const seen = new Set();
  return getMenuList().filter((m) => {
    const name = (m && m.name ? m.name : "").trim();
    if (!name || m.deck !== deck || seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

function menuToCard(m) {
  return { name: m.name.trim(), deck: m.deck || "", main: m.main || "", note: m.note || "", twoDay: !!m.twoDay, urgent: false, week: 0 };
}

// シートは日曜始まりの2週（カレンダーの行に合わせる）。
// 日〜水に配ったらその週の日曜から、木〜土に配ったら次の日曜から（1週目がほとんど残っていないため）
function sheetStartKeyFor(date) {
  const wd = date.getDay();
  return toDateKey(addDays(date, wd >= 4 ? 7 - wd : -wd));
}

// カレンダーの週の枠に入れる手札＝ぱぱっと・らくちん以外（ぱぱっと・らくちんは献立メモ欄へ）
function isHandCard(c) {
  return c.deck !== "quick" && c.deck !== "rakuchin";
}

// 手札（肉・魚）を1週目/2週目に振り分ける。急ぎは1週目、残りは「日数」（2日もつ料理は2）が少ない週へ
function assignWeeks(cards) {
  const load = { 1: 0, 2: 0 };
  const days = (c) => (c.twoDay ? 2 : 1);
  const hand = cards.filter(isHandCard);
  hand.forEach((c) => { if (c.week) load[c.week] += days(c); });
  hand.filter((c) => !c.week && c.urgent).forEach((c) => { c.week = 1; load[1] += days(c); });
  hand.filter((c) => !c.week).forEach((c) => {
    c.week = load[1] <= load[2] ? 1 : 2;
    load[c.week] += days(c);
  });
  return cards;
}

// 直近のシート（開始日が beforeKey より前のもの）に出た料理名
function recentSheetNames(beforeKey, n = SHEET_AVOID_RECENT) {
  const hist = getSheetHistory();
  const names = new Set();
  Object.keys(hist)
    .filter((k) => k < beforeKey)
    .sort()
    .slice(-n)
    .forEach((k) => {
      const h = hist[k] || {};
      asList(h.cards).concat(asList(h.rakuchin)).forEach((nm) => names.add(nm));
    });
  return names;
}

function mainCap(main) {
  return MAIN_CAP_OVERRIDE[main] != null ? MAIN_CAP_OVERRIDE[main] : MAIN_CAP;
}

// deck から count 枚選ぶ。優先順：最近出ていない＆食材の偏りなし → 最近出たもの → 偏り許容
function pickFromDeck(deck, count, recent, taken) {
  const takenNames = new Set(taken.map((c) => c.name));
  const pool = deckPool(deck).filter((m) => !takenNames.has(m.name.trim()));
  const fresh = shuffled(pool.filter((m) => !recent.has(m.name.trim())));
  const stale = shuffled(pool.filter((m) => recent.has(m.name.trim())));
  const picked = [];
  const mainCount = {};
  taken.forEach((c) => { if (c.main) mainCount[c.main] = (mainCount[c.main] || 0) + 1; });
  const tryPick = (cands, respectCap) => {
    for (const m of cands) {
      if (picked.length >= count) return;
      if (picked.includes(m)) continue;
      const main = m.main || "";
      if (respectCap && main && (mainCount[main] || 0) >= mainCap(main)) continue;
      picked.push(m);
      mainCount[main] = (mainCount[main] || 0) + 1;
    }
  };
  tryPick(fresh, true);
  tryPick(stale, true);
  tryPick(fresh, false);
  tryPick(stale, false);
  return picked.map(menuToCard);
}

function shouldHaveMeatDay(startKey) {
  const hist = getSheetHistory();
  const last = Object.keys(hist)
    .filter((k) => k < startKey && hist[k] && hist[k].meatDay)
    .sort()
    .pop();
  return !last || daysBetween(last, startKey) >= MEAT_DAY_INTERVAL_DAYS;
}

function buildDealtSheet(start) {
  const settings = getSheetSettings();
  const recent = recentSheetNames(start);
  const cards = [];
  MAIN_DECKS.forEach((deck) => {
    cards.push(...pickFromDeck(deck, settings.counts[deck] || 0, recent, cards));
  });
  const rakuchin = pickFromDeck("rakuchin", settings.counts.rakuchin || 0, recent, []);
  assignWeeks(cards);
  return {
    start,
    end: toDateKey(addDays(parseDateKey(start), SHEET_DAYS - 1)),
    cards,
    rakuchin,
    urgent: "",
    meatDay: shouldHaveMeatDay(start),
    createdAt: Date.now(),
    by: "app",
  };
}

function dealSheet() {
  const current = getSheet();
  const today = toDateKey(new Date());
  const elapsed = current ? daysBetween(current.start, today) : Infinity;
  if (elapsed < SHEET_DAYS - 1) {
    if (!confirm(`今のシート（${formatMonthDay(current.start)}〜）を配り直しますか？`)) return;
  }
  // 始めてすぐの配り直しは置き換え扱い：前のシートを履歴から消してから配る
  // （使わなかったシートが「最近出た料理」「前回の肉の日」に数えられないように）
  const newStart = sheetStartKeyFor(new Date());
  const replacedStart =
    current && current.start !== newStart && Math.abs(daysBetween(current.start, newStart)) <= REDEAL_REPLACE_DAYS
      ? current.start
      : null;
  const prevHistory = _sheetHistoryCache;
  if (replacedStart) {
    const hist = { ...getSheetHistory() };
    delete hist[replacedStart];
    _sheetHistoryCache = hist;
  }
  const sheet = buildDealtSheet(newStart);
  if (sheet.cards.length === 0 && sheet.rakuchin.length === 0) {
    _sheetHistoryCache = prevHistory; // 配れなかったので置き換えもしない
    showToast("手札のメニューがありません（メニュータブで登録）");
    return;
  }
  saveSheet(sheet, replacedStart);
  showToast("配りました");
}

// 1枚だけ同じ種類の別メニューに入れ替える
function swapSheetCard(kind, idx) {
  const sheet = getSheet();
  if (!sheet) return;
  const list = sheet[kind];
  const card = list && list[idx];
  if (!card) return;
  const deck = card.deck || (kind === "rakuchin" ? "rakuchin" : "");
  // 週が未確定のシートは、いま表示している振り分けで確定してから入れ替える
  if (kind === "cards") assignWeeks(list);
  if (!DECKS[deck]) {
    showToast("入れ替え候補がありません");
    return;
  }
  const inSheet = new Set([...sheet.cards, ...sheet.rakuchin].map((c) => c.name));
  const pool = deckPool(deck).filter((m) => !inSheet.has(m.name.trim()));
  if (pool.length === 0) {
    showToast("ほかの候補がありません");
    return;
  }
  const recent = recentSheetNames(sheet.start);
  const mainCount = {};
  list.forEach((c, i) => {
    if (i !== idx && c.main) mainCount[c.main] = (mainCount[c.main] || 0) + 1;
  });
  const capOk = (m) => !m.main || (mainCount[m.main] || 0) < mainCap(m.main);
  const tiers = [
    pool.filter((m) => !recent.has(m.name.trim()) && capOk(m)),
    pool.filter(capOk),
    pool,
  ];
  const cands = tiers.find((t) => t.length > 0);
  const next = cands[Math.floor(Math.random() * cands.length)];
  list[idx] = { ...menuToCard(next), week: card.week || 0 };
  saveSheet(sheet);
}

// --- 表示 ---
// hideNote: らくちんは品名だけ（説明は出さない）
function sheetCardHtml(card, kind, idx, withIcon, hideNote) {
  const badges =
    (card.urgent ? `<span class="sheet-badge sheet-badge--urgent">急ぎ</span>` : "") +
    (card.twoDay ? `<span class="sheet-badge">2日</span>` : "");
  const icon = withIcon && DECKS[card.deck] ? `<span class="sheet-deck-icon">${DECKS[card.deck].icon}</span>` : "";
  return `<li class="sheet-card">
    <span class="sheet-check" aria-hidden="true"></span>
    <span class="sheet-card-text">
      ${icon}<span class="sheet-card-name">${escapeHtml(card.name)}</span>${badges}
      ${card.note && !hideNote ? `<span class="sheet-card-note">${escapeHtml(card.note)}</span>` : ""}
    </span>
    <button type="button" class="sheet-swap" data-kind="${kind}" data-idx="${idx}" title="入れ替え" aria-label="${escapeHtml(card.name)}を入れ替え">↻</button>
  </li>`;
}

function blankCardsHtml(n) {
  return Array.from({ length: n })
    .map(() => `<li class="sheet-card sheet-card--blank"><span class="sheet-check" aria-hidden="true"></span><span class="sheet-blank-line">＋</span></li>`)
    .join("");
}

// 手札（肉・魚）を週ごとに。元の並び（sheet.cards の添字）を保ったまま返す
function handCardsByWeek(sheet) {
  const withWeeks = assignWeeks(sheet.cards.map((c) => ({ ...c })));
  const byWeek = { 1: [], 2: [] };
  withWeeks.forEach((c, i) => {
    if (isHandCard(c)) byWeek[c.week === 2 ? 2 : 1].push({ c, i });
  });
  return byWeek;
}

function dayItemsHtml(key) {
  return (
    getEventArray(key).map((e) => `<span class="sheet-month-event">${escapeHtml(e)}</span>`).join("") +
    getMenuArray(key).map((m) => `<span class="sheet-month-menu">${escapeHtml(m)}</span>`).join("")
  );
}

// 印刷用：月のカレンダー。対象の2週は「日付の帯＋週の手札の枠（7日ぶん結合）」、それ以外の週は小さい枠
function sheetMonthHtml(sheet, byWeek) {
  const start = parseDateKey(sheet.start);
  const w1 = addDays(start, -start.getDay());
  const w2 = addDays(w1, 7);
  const w1Key = toDateKey(w1);
  const w2Key = toDateKey(w2);
  const y = start.getFullYear();
  const m = start.getMonth();
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  const weekKeys = new Set([w1Key, w2Key]);
  for (let d = addDays(first, -first.getDay()); d <= last; d = addDays(d, 7)) weekKeys.add(toDateKey(d));
  const endOfW2 = addDays(w2, 6);
  const title =
    `${y}年${m + 1}月` +
    (endOfW2.getMonth() !== m ? `〜${endOfW2.getFullYear() !== y ? endOfW2.getFullYear() + "年" : ""}${endOfW2.getMonth() + 1}月` : "");

  let html = `<div class="sheet-month print-only"><div class="sheet-month-title">${title}</div><div class="sheet-month-grid">`;
  "日月火水木金土".split("").forEach((w, i) => {
    html += `<div class="sheet-month-wd${i === 0 ? " sheet-month-wd--sun" : i === 6 ? " sheet-month-wd--sat" : ""}">${w}</div>`;
  });
  [...weekKeys].sort().forEach((key) => {
    const ws = parseDateKey(key);
    const week = key === w1Key ? 1 : key === w2Key ? 2 : 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      const dk = toDateKey(d);
      const cls = [
        "sheet-month-day",
        week ? "sheet-month-day--target" : "sheet-month-day--small",
        !week && d.getMonth() !== m ? "sheet-month-day--other" : "",
        i === 0 ? "sheet-month-day--sun" : i === 6 ? "sheet-month-day--sat" : "",
      ].filter(Boolean).join(" ");
      const label = d.getDate() === 1 || (week && i === 0) ? `${d.getMonth() + 1}/${d.getDate()}` : String(d.getDate());
      html += `<div class="${cls}"><span class="sheet-month-date">${label}</span>${dayItemsHtml(dk)}</div>`;
    }
    if (week) {
      const label = week === 1 ? "1週目" : "2週目 <small>1週目に作れなかったものもここでOK</small>";
      html += `<div class="sheet-month-hand">
        <div class="sheet-month-hand-label">${label}</div>
        <ul class="sheet-cards">${byWeek[week].map(({ c, i }) => sheetCardHtml(c, "cards", i, true)).join("")}${blankCardsHtml(byWeek[week].length % 2 ? BLANK_LINES_PER_WEEK - 1 : BLANK_LINES_PER_WEEK)}</ul>
      </div>`;
    }
  });
  html += `</div></div>`;
  return html;
}

function renderSheet() {
  const body = $("sheetBody");
  if (!body) return;
  const sheet = getSheet();
  const period = $("sheetPeriod");
  if (period) period.textContent = sheet ? `${formatMonthDay(sheet.start)}〜${formatMonthDay(sheet.end)}` : "";
  renderSheetSettings();
  renderMemoSheetItems(sheet);

  if (!sheet) {
    body.innerHTML = `<p class="sheet-empty">まだシートがありません。「🎲 おまかせで配る」か、PCの Claude Code で「献立の印刷」と打つと作れます。</p>`;
    return;
  }

  const byWeek = handCardsByWeek(sheet);
  let html = "";
  if (sheet.urgent) {
    html += `<div class="sheet-urgent">🔥 急ぎで使う：${escapeHtml(sheet.urgent)}</div>`;
  }

  // 画面：週ごとの手札（肉・魚）
  const w1 = addDays(parseDateKey(sheet.start), -parseDateKey(sheet.start).getDay());
  html += `<div class="sheet-block sheet-block--main">
    <h3 class="sheet-block-title">主菜の手札 <small>作ったら✓・1週目に作れなかったら2週目でOK</small></h3>`;
  [1, 2].forEach((week) => {
    const ws = addDays(w1, (week - 1) * 7);
    const range = `${ws.getMonth() + 1}/${ws.getDate()}〜`;
    html += `<div class="sheet-group">
      <div class="sheet-group-label">${week}週目<small>${range}</small></div>
      <ul class="sheet-cards">${byWeek[week].map(({ c, i }) => sheetCardHtml(c, "cards", i, true)).join("") || `<li class="sheet-none">—</li>`}</ul>
    </div>`;
  });
  html += `</div>`;

  // 印刷：月のカレンダーの中に週ごとの手札
  html += sheetMonthHtml(sheet, byWeek);

  body.innerHTML = html;
  body.querySelectorAll(".sheet-swap").forEach((btn) => {
    btn.addEventListener("click", () => swapSheetCard(btn.dataset.kind, Number(btn.dataset.idx)));
  });
}

// 献立メモ欄の「ぱぱっと」「らくちん」（シートから自動で入る）
function renderMemoSheetItems(sheet) {
  const quickEl = $("memoSheetQuick");
  const rakuEl = $("memoSheetRakuchin");
  if (!quickEl || !rakuEl) return;
  const none = `<li class="sheet-none">—</li>`;
  quickEl.innerHTML = sheet
    ? sheet.cards.map((c, i) => (c.deck === "quick" ? sheetCardHtml(c, "cards", i) : "")).join("") || none
    : none;
  rakuEl.innerHTML = sheet ? sheet.rakuchin.map((c, i) => sheetCardHtml(c, "rakuchin", i, false, true)).join("") || none : none;
  [quickEl, rakuEl].forEach((el) => {
    el.querySelectorAll(".sheet-swap").forEach((btn) => {
      btn.addEventListener("click", () => swapSheetCard(btn.dataset.kind, Number(btn.dataset.idx)));
    });
  });
}

function toggleSheetMeatDay(on) {
  const sheet = getSheet();
  if (!sheet) return;
  sheet.meatDay = !!on;
  saveSheet(sheet);
}

function renderSheetSettings() {
  const wrap = $("sheetSettings");
  if (!wrap) return;
  const s = getSheetSettings();
  // 肉の日（紙には載せない。画面の設定の中だけで確認・切り替え）
  const sheet = getSheet();
  const meatToggle = $("sheetMeatDayToggle");
  const meatRow = $("sheetMeatDayRow");
  if (meatRow) meatRow.hidden = !sheet;
  if (meatToggle && sheet) meatToggle.checked = sheet.meatDay;
  const meatNow = $("sheetMeatDayList");
  if (meatNow) meatNow.textContent = sheet && sheet.meatDay ? `買うもの：${sheet.meatList || s.meatList}` : "";
  wrap.querySelectorAll("input[data-count]").forEach((el) => {
    if (document.activeElement !== el) el.value = s.counts[el.dataset.count];
  });
  const meat = $("sheetMeatList");
  if (meat && document.activeElement !== meat) meat.value = s.meatList;
}

function collectSheetSettings() {
  const s = getSheetSettings();
  $("sheetSettings").querySelectorAll("input[data-count]").forEach((el) => {
    if (el.value.trim() === "") return; // 打ち直し途中の空欄で0にしない
    const n = Math.floor(Number(el.value));
    const max = Number(el.max) || 12;
    if (Number.isFinite(n) && n >= 0) s.counts[el.dataset.count] = Math.min(max, n);
  });
  const meat = $("sheetMeatList").value.trim();
  if (meat) s.meatList = meat;
  return s;
}

function setupSheet() {
  const deckWrap = $("menuEditDeck");
  if (deckWrap) {
    deckWrap.querySelectorAll(".deck-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => setMenuEditDeck(btn.dataset.deck));
    });
  }
  const dealBtn = $("sheetDealBtn");
  if (dealBtn) dealBtn.addEventListener("click", dealSheet);
  const meatToggle = $("sheetMeatDayToggle");
  if (meatToggle) meatToggle.addEventListener("change", () => toggleSheetMeatDay(meatToggle.checked));
  const settings = $("sheetSettings");
  if (settings) {
    settings.querySelectorAll("input[data-count], #sheetMeatList").forEach((el) => {
      el.addEventListener("change", () => {
        saveSheetSettings(collectSheetSettings());
        renderSheet();
      });
    });
  }
  // カレンダー（記録・予定）は開閉できる（既定は開く）。開閉状態は端末ごとに記憶
  const calToggle = $("calendarSectionToggle");
  const calBody = $("calendarSectionBody");
  if (calToggle && calBody) {
    const applyOpen = (open) => {
      calBody.hidden = !open;
      const arrow = $("calendarSectionArrow");
      if (arrow) arrow.classList.toggle("toggle-arrow--open", open);
    };
    applyOpen(localStorage.getItem("kondate_calendar_open") !== "0"); // 既定は開く（メモ用に今まで通り）
    calToggle.addEventListener("click", () => {
      const open = calBody.hidden;
      localStorage.setItem("kondate_calendar_open", open ? "1" : "0");
      applyOpen(open);
    });
  }
  renderSheet();
}

// ===== Calendar Memo =====
function parseMemoData(raw) {
  const obj = { tsukuritai: "", men: "", sakana: "", reitou: "", shitaji: "", sugudeki: "" };
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return { ...obj, ...raw };
  return obj;
}

function loadCalendarMemo() {
  let raw;
  if (_memoCache !== null) {
    raw = _memoCache;
  } else {
    const stored = localStorage.getItem(MEMO_KEY);
    try { raw = JSON.parse(stored); } catch { raw = stored; } // old format was plain string
  }
  const data = parseMemoData(raw);
  memoTsukuritai.value = data.tsukuritai || "";
  memoMen.value = data.men || "";
  memoSakana.value = data.sakana || "";
  memoReitou.value = data.reitou || "";
  memoShitaji.value = data.shitaji || "";
  memoSugudeki.value = data.sugudeki || "";
  updateMemoPrintVisibility();
  autoResizeAllMemoInputs();
}

function collectMemoData() {
  return {
    tsukuritai: memoTsukuritai.value,
    men: memoMen.value,
    sakana: memoSakana.value,
    reitou: memoReitou.value,
    shitaji: memoShitaji.value,
    sugudeki: memoSugudeki.value,
  };
}

let memoSaveTimer;
function saveCalendarMemo() {
  clearTimeout(memoSaveTimer);
  memoSaveTimer = setTimeout(() => {
    const data = collectMemoData();
    localStorage.setItem(MEMO_KEY, JSON.stringify(data));
    kondateFirebaseSet(FIREBASE_PATHS.memo, data);
    updateMemoPrintVisibility();
  }, 500);
}

function toggleCalendarMemo() {
  // Kept as no-op for backward compat
}

function updateMemoPrintVisibility() {
  // Mark empty sections for print hide
  document.querySelectorAll(".memo-section").forEach(sec => {
    const input = sec.querySelector(".memo-input");
    sec.classList.toggle("memo-section--empty", !input || !input.value.trim());
  });
}

function autoResizeMemoInput(el) {
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";
}

function autoResizeAllMemoInputs() {
  MEMO_ELS.forEach(autoResizeMemoInput);
}

// ===== Stock Pin =====
function toggleStockPin(id) {
  const list = getStock();
  const item = list.find((s) => s.id === id);
  if (!item) return;
  item.pinned = !item.pinned;
  saveStock(list);
  renderStock();
  renderPinnedStock();
}

function unpinStock(id) {
  const list = getStock();
  const item = list.find((s) => s.id === id);
  if (!item) return;
  item.pinned = false;
  saveStock(list);
  renderPinnedStock();
  // If stock tab is visible, re-render it too
  if (activeTab === "stock") renderStock();
}

function renderPinnedStock() {
  const pinned = getStock().filter((s) => s.pinned && (s.qty != null ? s.qty : 1) > 0);
  const isEmpty = pinned.length === 0;
  // 枠は常に残す。中身が無いときは案内文を表示。
  pinnedStockEmpty.hidden = !isEmpty;
  pinnedStockChips.hidden = isEmpty;
  if (isEmpty) {
    pinnedStockChips.innerHTML = "";
    return;
  }

  pinnedStockChips.innerHTML = pinned
    .map((s) => {
      const qty = s.qty != null ? s.qty : 1;
      const catLabel = s.category === "freezer" ? "冷凍" : "";
      const label = `${escapeHtml(s.name)}×${qty}${catLabel ? "(" + catLabel + ")" : ""}`;
      return `<span class="pinned-chip pinned-chip--${s.category}">
        ${label}
        <button class="pinned-chip-remove" data-id="${s.id}" type="button" title="非表示">×</button>
      </span>`;
    })
    .join("");

  pinnedStockChips.querySelectorAll(".pinned-chip-remove").forEach((btn) => {
    btn.addEventListener("click", () => unpinStock(btn.dataset.id));
  });
}

function renderCalendarExpiryAlerts() {
  const el = $("calendarExpiryAlerts");
  if (!el) return;
  const list = getStock().filter((item) => (item.qty != null ? item.qty : 1) > 0);
  const expired = [];
  const soon = [];
  const week = [];

  list.forEach((item) => {
    const status = getExpiryStatus(item.expiry);
    if (status === "expired") expired.push(item);
    else if (status === "soon") soon.push(item);
    else if (status === "week") week.push(item);
  });

  if (expired.length === 0 && soon.length === 0 && week.length === 0) {
    el.hidden = true;
    return;
  }

  const renderGroup = (title, items, cls) => {
    let html = `<div class="cal-expiry-group cal-expiry-group--${cls}">`;
    html += `<div class="cal-expiry-label">${title}</div>`;
    html += `<div class="cal-expiry-chips">`;
    items.forEach((item) => {
      html += `<button type="button" class="cal-expiry-chip cal-expiry-chip--${cls}" data-id="${item.id}">${escapeHtml(item.name)} <small>${formatExpiry(item.expiry)}</small></button>`;
    });
    html += `</div></div>`;
    return html;
  };

  let html = "";
  if (expired.length > 0) html += renderGroup(`期限切れ（${expired.length}）`, expired, "expired");
  if (soon.length > 0) html += renderGroup(`期限間近（${soon.length}）`, soon, "soon");
  if (week.length > 0) html += renderGroup(`1週間以内（${week.length}）`, week, "week");

  const content = el.querySelector(".cal-expiry-content");
  content.innerHTML = html;
  content.querySelectorAll(".cal-expiry-chip").forEach((chip) => {
    chip.addEventListener("click", () => focusStockItem(chip.dataset.id));
  });
  el.hidden = false;
}

// ===== 副菜早見表 (Sides Guide) =====
const SIDES_OPT_LABELS = ["A", "B", "C", "D", "E", "F"];

// 読み取り専用のきれいな表示（献立タブ・モーダル参照・印刷で共用）
function sidesReadonlyHtml(data) {
  const d = data || getSides();
  let html = "";

  // 食材 → 副菜
  html += `<div class="sides-block">`;
  if (d.ingredients.length === 0) {
    html += `<p class="sides-empty">食材ごとの副菜がまだありません。「編集」で追加できます。</p>`;
  } else {
    html += `<table class="sides-table"><tbody>`;
    d.ingredients.forEach((row) => {
      const opts = row.options
        .map((o, i) => `<span class="sides-opt"><span class="sides-opt-label">${SIDES_OPT_LABELS[i] || "・"}</span>${escapeHtml(o)}</span>`)
        .join("");
      html += `<tr>
        <th class="sides-ing">${row.emoji ? `<span class="sides-emoji">${escapeHtml(row.emoji)}</span>` : ""}${escapeHtml(row.name)}</th>
        <td class="sides-opts">${opts}</td>
      </tr>`;
    });
    html += `</tbody></table>`;
  }
  html += `</div>`;

  // 味噌汁の具（＋α）
  html += `<div class="sides-block sides-block--soup">
    <div class="sides-sub-title">🍲 味噌汁（${escapeHtml(SIDES_SOUP_BASE)}）</div>
    <div class="sides-flow">${d.soup.map((s) => `<span class="sides-flow-item">${escapeHtml(s)}</span>`).join("") || `<span class="sides-empty">—</span>`}</div>
  </div>`;

  // 出すだけ
  html += `<div class="sides-block sides-block--asis">
    <div class="sides-sub-title">🥢 出すだけ</div>
    <div class="sides-flow">${d.asis.map((s) => `<span class="sides-flow-item">${escapeHtml(s)}</span>`).join("") || `<span class="sides-empty">—</span>`}</div>
  </div>`;

  return html;
}

// 編集フォーム
function sidesEditHtml(data) {
  const d = data || getSides();
  let html = "";

  html += `<div class="sides-edit-block">`;
  html += `<div class="sides-sub-title">🥗 食材 → 副菜（カンマ・読点区切り）</div>`;
  html += `<div class="sides-rows" id="sidesRows">`;
  d.ingredients.forEach((row, idx) => {
    html += sidesRowHtml(row, idx);
  });
  html += `</div>`;
  html += `<button type="button" class="sides-add-row-btn" id="sidesAddRowBtn">＋ 食材を追加</button>`;
  html += `</div>`;

  html += `<div class="sides-edit-block">
    <div class="sides-sub-title">🍲 味噌汁の具（${escapeHtml(SIDES_SOUP_BASE)}）</div>
    <textarea class="sides-edit-textarea" id="sidesSoupInput" rows="2" placeholder="小松菜、しめじ、玉ねぎ…（読点で区切る）">${escapeHtml(d.soup.join("、"))}</textarea>
  </div>`;

  html += `<div class="sides-edit-block">
    <div class="sides-sub-title">🥢 出すだけ</div>
    <textarea class="sides-edit-textarea" id="sidesAsisInput" rows="2" placeholder="冷奴、納豆、トマト…（読点で区切る）">${escapeHtml(d.asis.join("、"))}</textarea>
  </div>`;

  return html;
}

function sidesRowHtml(row, idx) {
  return `<div class="sides-edit-row" data-idx="${idx}">
    <input type="text" class="sides-in sides-in--emoji" data-field="emoji" value="${escapeHtml(row.emoji || "")}" placeholder="🥬" maxlength="4" />
    <input type="text" class="sides-in sides-in--name" data-field="name" value="${escapeHtml(row.name || "")}" placeholder="食材名" maxlength="20" />
    <input type="text" class="sides-in sides-in--opts" data-field="options" value="${escapeHtml((row.options || []).join("、"))}" placeholder="おひたし、ナムル…" maxlength="120" />
    <button type="button" class="sides-row-remove" data-idx="${idx}" title="削除">×</button>
  </div>`;
}

function splitList(str) {
  return (str || "")
    .split(/[、,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// 編集フォームのDOMから現在値を読み取る
function collectSidesFromDOM() {
  const rows = [];
  document.querySelectorAll("#sidesRows .sides-edit-row").forEach((rowEl) => {
    const emoji = rowEl.querySelector('[data-field="emoji"]').value.trim();
    const name = rowEl.querySelector('[data-field="name"]').value.trim();
    const options = splitList(rowEl.querySelector('[data-field="options"]').value);
    if (name || options.length > 0 || emoji) rows.push({ emoji, name, options });
  });
  const soupEl = $("sidesSoupInput");
  const asisEl = $("sidesAsisInput");
  return {
    ingredients: rows,
    soup: soupEl ? splitList(soupEl.value) : getSides().soup,
    asis: asisEl ? splitList(asisEl.value) : getSides().asis,
  };
}

let sidesSaveTimer;
function saveSidesFromDOMDebounced() {
  clearTimeout(sidesSaveTimer);
  sidesSaveTimer = setTimeout(() => {
    saveSides(collectSidesFromDOM());
  }, 500);
}

function renderSidesGuide() {
  const body = $("sidesGuideBody");
  if (!body) return;
  const toggle = $("sidesEditToggle");
  const data = getSides();

  if (sidesEditMode) {
    if (toggle) toggle.textContent = "完了";
    body.classList.add("sides-guide-body--edit");
    body.innerHTML = sidesEditHtml(data);
    wireSidesEditor(body);
  } else {
    if (toggle) toggle.textContent = "編集";
    body.classList.remove("sides-guide-body--edit");
    body.innerHTML = sidesReadonlyHtml(data);
  }
}

function wireSidesEditor(body) {
  // テキスト編集はDOMから読み取ってデバウンス保存（再描画しないのでフォーカス維持）
  body.querySelectorAll(".sides-in, .sides-edit-textarea").forEach((el) => {
    el.addEventListener("input", saveSidesFromDOMDebounced);
  });
  // 行削除
  body.querySelectorAll(".sides-row-remove").forEach((btn) => {
    btn.addEventListener("click", () => {
      const data = collectSidesFromDOM();
      const idx = parseInt(btn.dataset.idx, 10);
      data.ingredients.splice(idx, 1);
      saveSides(data);
      renderSidesGuide();
    });
  });
  // 行追加
  const addBtn = $("sidesAddRowBtn");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      const data = collectSidesFromDOM();
      data.ingredients.push({ emoji: "", name: "", options: [] });
      saveSides(data);
      renderSidesGuide();
      // 追加した行の食材名にフォーカス
      const rows = document.querySelectorAll("#sidesRows .sides-edit-row");
      const last = rows[rows.length - 1];
      if (last) last.querySelector('[data-field="name"]').focus();
    });
  }
}

function toggleSidesEdit() {
  if (sidesEditMode) {
    // 編集終了時に確定保存
    clearTimeout(sidesSaveTimer);
    saveSides(collectSidesFromDOM());
    sidesEditMode = false;
  } else {
    sidesEditMode = true;
  }
  renderSidesGuide();
}

// 献立モーダル内の参照ブロック（読み取り専用）
function renderSidesRef() {
  const body = $("sidesRefBody");
  if (!body) return;
  body.innerHTML = sidesReadonlyHtml(getSides());
}

// ===== Suggestions =====
function getFrequentMenus(limit) {
  const menus = getMenus();
  const counts = {};
  Object.values(menus).forEach((m) => {
    // Handle both string (legacy) and array format
    const items = Array.isArray(m) ? m : [m];
    items.forEach((item) => {
      const key = item.trim();
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name]) => name);
}

// ===== Tab Navigation =====
function switchTab(tabName) {
  document.querySelectorAll(".tab-content").forEach((el) => (el.hidden = true));
  document.querySelectorAll(".tab-btn").forEach((btn) => btn.classList.remove("tab-btn--active"));

  const tabMap = { calendar: "tabCalendar", menulist: "tabMenuList", stock: "tabStock" };
  const tabEl = $(tabMap[tabName]);
  if (tabEl) tabEl.hidden = false;

  const btn = document.querySelector(`[data-tab="${tabName}"]`);
  if (btn) btn.classList.add("tab-btn--active");

  activeTab = tabName;
  localStorage.setItem("kondate_active_tab", tabName);

  // Clear pick mode when leaving menulist
  if (tabName !== "menulist") {
    menuListPickMode = null;
  }

  if (tabName === "calendar") {
    renderSheet();
    renderCalendar();
    renderPinnedStock();
    renderCalendarExpiryAlerts();
    renderSidesGuide();
    autoResizeAllMemoInputs();
  } else if (tabName === "menulist") {
    renderMenuList();
  } else if (tabName === "stock") {
    renderStock();
  }
}

// ===== Calendar Rendering =====
function formatDateStr(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function renderCalendar() {
  const today = new Date();
  const todayStr = formatDateStr(today.getFullYear(), today.getMonth(), today.getDate());

  const monthNames = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
  monthLabel.textContent = `${currentYear}年 ${monthNames[currentMonth]}`;

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const menus = getMenus();
  let filledCount = 0;
  let html = "";

  // 2nd event sits inline with 1st; CSS lets the row wrap when narrow and hides it on mobile.
  const renderEventInHeader = (arr) =>
    arr[0] ? `<span class="day-event">${escapeHtml(arr[0])}</span>` : "";
  const renderSecondEvent = (arr) =>
    arr[1] ? `<span class="day-event day-event--second">${escapeHtml(arr[1])}</span>` : "";

  // Leading days from previous month
  const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
  const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const prevDaysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  for (let i = 0; i < firstDay; i++) {
    const d = prevDaysInMonth - firstDay + 1 + i;
    const dateStr = formatDateStr(prevYear, prevMonth, d);
    const dow = i;
    const menuArr = getMenuArray(dateStr);
    const eventArr = getEventArray(dateStr);
    let classes = "day-cell day-cell--other";
    if (dow === 0) classes += " day-cell--sun";
    if (dow === 6) classes += " day-cell--sat";
    html += `<div class="${classes}" data-date="${dateStr}">`;
    html += `<div class="day-header"><span class="day-number">${d}</span>${renderEventInHeader(eventArr)}${renderSecondEvent(eventArr)}</div>`;
    if (menuArr.length > 0) html += menuArr.map((m, i) => `<span class="day-menu" draggable="true" data-date="${dateStr}" data-menu-idx="${i}">${escapeHtml(m)}</span>`).join("");
    html += "</div>";
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatDateStr(currentYear, currentMonth, d);
    const dow = (firstDay + d - 1) % 7;
    const menuArr = getMenuArray(dateStr);
    const eventArr = getEventArray(dateStr);
    const hasMenu = menuArr.length > 0;
    if (hasMenu) filledCount++;

    let classes = "day-cell";
    if (dow === 0) classes += " day-cell--sun";
    if (dow === 6) classes += " day-cell--sat";
    if (dateStr === todayStr) classes += " day-cell--today";

    html += `<div class="${classes}" data-date="${dateStr}">`;
    html += `<div class="day-header"><span class="day-number">${d}</span>${renderEventInHeader(eventArr)}${renderSecondEvent(eventArr)}</div>`;
    if (hasMenu) {
      html += menuArr.map((m, i) => `<span class="day-menu" draggable="true" data-date="${dateStr}" data-menu-idx="${i}">${escapeHtml(m)}</span>`).join("");
    }
    html += "</div>";
  }

  // Trailing days from next month
  const totalCells = firstDay + daysInMonth;
  const trailing = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
  const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
  for (let i = 0; i < trailing; i++) {
    const d = i + 1;
    const dateStr = formatDateStr(nextYear, nextMonth, d);
    const dow = (totalCells + i) % 7;
    const menuArr = getMenuArray(dateStr);
    const eventArr = getEventArray(dateStr);
    let classes = "day-cell day-cell--other";
    if (dow === 0) classes += " day-cell--sun";
    if (dow === 6) classes += " day-cell--sat";
    html += `<div class="${classes}" data-date="${dateStr}">`;
    html += `<div class="day-header"><span class="day-number">${d}</span>${renderEventInHeader(eventArr)}${renderSecondEvent(eventArr)}</div>`;
    if (menuArr.length > 0) html += menuArr.map((m, i) => `<span class="day-menu" draggable="true" data-date="${dateStr}" data-menu-idx="${i}">${escapeHtml(m)}</span>`).join("");
    html += "</div>";
  }

  const scrollY = window.scrollY;
  calendarGrid.innerHTML = html;
  window.scrollTo(0, scrollY);
  calendarGrid.querySelectorAll(".day-cell:not(.day-cell--empty)").forEach((cell) => {
    cell.addEventListener("click", (e) => {
      if (isDragging) return;
      // Clicking on a menu item or the day cell itself opens the modal for that date
      const menuEl = e.target.closest(".day-menu");
      const date = menuEl ? menuEl.dataset.date : cell.dataset.date;
      openMenuModal(date);
    });
  });
  initDragAndDrop();
}

// ===== Modal Back-Button Support =====
let _modalHistoryPushed = false;
let _closingFromPopstate = false;

function getOpenModal() {
  const ids = ["menuModal", "menuEditModal", "stockEditModal", "tagEditModal", "shoppingAddModal", "printModal"];
  for (const id of ids) {
    const el = $(id);
    if (el && el.classList.contains("is-open")) return el;
  }
  return null;
}

function modalPushState() {
  _modalHistoryPushed = true;
  history.pushState({ modal: true }, "");
}

function modalCloseWithBack() {
  if (_closingFromPopstate) return;
  if (_modalHistoryPushed) {
    _modalHistoryPushed = false;
    history.back();
  }
}

window.addEventListener("popstate", () => {
  if (!_modalHistoryPushed) return;
  _modalHistoryPushed = false;
  _closingFromPopstate = true;
  const modal = getOpenModal();
  if (modal) {
    const id = modal.id;
    if (id === "menuModal") closeMenuModal();
    else if (id === "menuEditModal") closeMenuEditModal();
    else if (id === "stockEditModal") closeStockEditModal();
    else if (id === "tagEditModal") closeTagEditModal();
    else if (id === "shoppingAddModal") modal.classList.remove("is-open");
    else if (id === "printModal") modal.classList.remove("is-open");
  }
  _closingFromPopstate = false;
});

// ===== Calendar Modal =====
function openMenuModal(dateStr) {
  editingDate = dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = ["日", "月", "火", "水", "木", "金", "土"][new Date(y, m - 1, d).getDay()];
  menuModalTitle.textContent = `${m}月${d}日（${dow}）の夕飯`;

  // Load events (up to 2)
  const eventArr = getEventArray(dateStr);
  const eventInput = $("menuEventInput");
  const eventInput2 = $("menuEventInput2");
  eventInput.value = eventArr[0] || "";
  eventInput2.value = eventArr[1] || "";
  // Event history: show on focus of either input, hide on blur. Track which input was focused last.
  const eventHistoryEl = $("eventHistory");
  eventHistoryEl.hidden = true;
  [eventInput, eventInput2].forEach((el) => {
    const onFocus = () => {
      window._lastFocusedEventInputId = el.id;
      renderEventHistory();
    };
    const onBlur = () => { setTimeout(() => { eventHistoryEl.hidden = true; }, 200); };
    el.removeEventListener("focus", el._onFocus);
    el.removeEventListener("blur", el._onBlur);
    el._onFocus = onFocus;
    el._onBlur = onBlur;
    el.addEventListener("focus", onFocus);
    el.addEventListener("blur", onBlur);
  });
  window._lastFocusedEventInputId = "menuEventInput";

  const current = getMenuArray(dateStr);
  menuDeleteBtn.hidden = current.length === 0 && eventArr.length === 0;

  // Init entries
  if (current.length > 0) {
    menuEntries = current.map((v) => ({ value: v, mode: "manual" }));
  } else {
    menuEntries = [{ value: "", mode: "manual" }];
  }
  renderMenuEntries();

  renderModalExpirySuggest();
  renderModalSuggestions();

  // 副菜早見表の参照ブロックを閉じた状態に戻す
  const sidesRefBody = $("sidesRefBody");
  if (sidesRefBody) {
    sidesRefBody.hidden = true;
    const arrow = $("sidesRefToggle")?.querySelector(".toggle-arrow");
    if (arrow) arrow.classList.remove("toggle-arrow--open");
  }

  menuModal.classList.add("is-open");
  modalPushState();
  setTimeout(() => {
    const firstInput = menuEntriesEl.querySelector(".menu-entry-input");
    if (firstInput) firstInput.focus();
  }, 100);
}

function renderMenuEntries() {
  menuEntriesEl.innerHTML = menuEntries
    .map((entry, idx) => {
      const removeBtn = menuEntries.length > 1
        ? `<button type="button" class="entry-remove-btn" data-idx="${idx}" title="削除">×</button>`
        : "";

      const searchBtn = `<button type="button" class="entry-search-btn" title="メニューから探す">さがす</button>`;
      const copyBtn = `<button type="button" class="entry-copy-btn" data-idx="${idx}" title="翌日にコピー">翌日も→</button>`;

      const inputArea = `<input type="text" class="menu-form-input menu-entry-input" data-idx="${idx}" placeholder="例：カレーライス" maxlength="100" value="${escapeHtml(entry.value)}" />`;

      const dragHandle = menuEntries.length > 1
        ? `<span class="entry-drag-handle" data-idx="${idx}" title="ドラッグで並べ替え">☰</span>`
        : "";

      return `
        <div class="menu-entry" data-idx="${idx}" draggable="${menuEntries.length > 1}">
          <div class="menu-entry-header">
            <div class="menu-entry-label-wrap">
              ${dragHandle}
              <span class="menu-entry-label">${menuEntries.length > 1 ? `メニュー${idx + 1}` : "夕飯メニュー"}</span>
            </div>
            <div class="menu-entry-actions">
              ${searchBtn}
              ${copyBtn}
              ${removeBtn}
            </div>
          </div>
          ${inputArea}
        </div>`;
    })
    .join("");

  // Bind events
  menuEntriesEl.querySelectorAll(".menu-entry-input").forEach((input) => {
    input.addEventListener("input", () => {
      menuEntries[Number(input.dataset.idx)].value = input.value;
    });
  });

  menuEntriesEl.querySelectorAll(".entry-remove-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      menuEntries.splice(Number(btn.dataset.idx), 1);
      renderMenuEntries();
    });
  });

  // Search button → go to menu list tab (pick mode)
  menuEntriesEl.querySelectorAll(".entry-search-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.closest('.menu-entry').dataset.idx);
      menuListPickMode = {
        entryIdx: idx,
        editingDate: editingDate,
        menuEntries: menuEntries.map(e => ({...e})),
        eventValue: $("menuEventInput").value,
        eventValue2: $("menuEventInput2").value,
      };
      closeMenuModal();
      switchTab("menulist");
      menulistSearch.value = "";
      menuListSearchQuery = "";
      renderMenuList();
      menulistSearch.focus();
    });
  });

  // Copy single entry to next day
  menuEntriesEl.querySelectorAll(".entry-copy-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx);
      const value = menuEntries[idx].value.trim();
      if (!value) {
        showToast("コピーするメニューがありません");
        return;
      }
      copySingleToNextDay(value);
    });
  });

  // Drag & drop reordering
  setupEntryDragAndDrop();
}

function setupEntryDragAndDrop() {
  const entries = menuEntriesEl.querySelectorAll(".menu-entry");
  if (entries.length < 2) return;

  let dragSrcIdx = null;
  let isDragFromHandle = false;

  // Track mousedown on handle to allow drag only from handle
  entries.forEach((el) => {
    const handle = el.querySelector(".entry-drag-handle");
    if (handle) {
      handle.addEventListener("mousedown", () => { isDragFromHandle = true; });
    }
  });
  document.addEventListener("mouseup", () => { isDragFromHandle = false; });

  // --- PC: HTML5 Drag and Drop ---
  entries.forEach((el) => {
    el.addEventListener("dragstart", (e) => {
      if (!isDragFromHandle) {
        e.preventDefault();
        return;
      }
      isDragFromHandle = false;
      dragSrcIdx = Number(el.dataset.idx);
      el.classList.add("menu-entry--dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", dragSrcIdx);
    });

    el.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      el.classList.add("menu-entry--drag-over");
    });

    el.addEventListener("dragleave", () => {
      el.classList.remove("menu-entry--drag-over");
    });

    el.addEventListener("dragend", () => {
      el.classList.remove("menu-entry--dragging");
      entries.forEach((e) => e.classList.remove("menu-entry--drag-over"));
    });

    el.addEventListener("drop", (e) => {
      e.preventDefault();
      el.classList.remove("menu-entry--drag-over");
      const dropIdx = Number(el.dataset.idx);
      if (dragSrcIdx !== null && dragSrcIdx !== dropIdx) {
        const [moved] = menuEntries.splice(dragSrcIdx, 1);
        menuEntries.splice(dropIdx, 0, moved);
        renderMenuEntries();
      }
      dragSrcIdx = null;
    });
  });

  // --- Mobile: Touch-based drag ---
  const handles = menuEntriesEl.querySelectorAll(".entry-drag-handle");

  handles.forEach((handle) => {
    handle.addEventListener("touchstart", (e) => {
      e.preventDefault();
      const entry = handle.closest(".menu-entry");
      const touchDragIdx = Number(entry.dataset.idx);
      const touchStartY = e.touches[0].clientY;

      entry.classList.add("menu-entry--dragging");

      // Create floating clone
      const touchClone = entry.cloneNode(true);
      touchClone.classList.add("menu-entry-clone");
      const rect = entry.getBoundingClientRect();
      touchClone.style.width = rect.width + "px";
      touchClone.style.left = rect.left + "px";
      touchClone.style.top = rect.top + "px";
      document.body.appendChild(touchClone);

      function onTouchMove(ev) {
        const touch = ev.touches[0];
        const dy = touch.clientY - touchStartY;
        touchClone.style.top = (rect.top + dy) + "px";

        // Highlight drop target
        entries.forEach((el) => el.classList.remove("menu-entry--drag-over"));
        // Temporarily hide clone so elementFromPoint can see through it
        touchClone.style.display = "none";
        const target = document.elementFromPoint(touch.clientX, touch.clientY);
        touchClone.style.display = "";
        if (target) {
          const targetEntry = target.closest(".menu-entry");
          if (targetEntry && targetEntry.parentElement === menuEntriesEl) {
            targetEntry.classList.add("menu-entry--drag-over");
          }
        }
      }

      function onTouchEnd() {
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("touchend", onTouchEnd);

        const overEl = menuEntriesEl.querySelector(".menu-entry--drag-over");
        if (overEl) {
          const dropIdx = Number(overEl.dataset.idx);
          if (touchDragIdx !== dropIdx) {
            const [moved] = menuEntries.splice(touchDragIdx, 1);
            menuEntries.splice(dropIdx, 0, moved);
          }
        }

        touchClone.remove();
        entries.forEach((el) => {
          el.classList.remove("menu-entry--dragging");
          el.classList.remove("menu-entry--drag-over");
        });

        renderMenuEntries();
      }

      document.addEventListener("touchmove", onTouchMove, { passive: true });
      document.addEventListener("touchend", onTouchEnd, { once: true });
    }, { passive: false });
  });
}

function renderMenuListPicker(idx, selectedValue, menuList) {
  const usedTags = [...new Set(menuList.flatMap((m) => m.tags || []))];
  // We'll use a data attribute to track filter state; re-read from DOM if exists
  const existingPicker = menuEntriesEl.querySelector(`.menu-list-picker[data-idx="${idx}"]`);
  const filterTag = existingPicker ? existingPicker.dataset.filterTag || "" : "";

  let filtered = menuList;
  if (filterTag) {
    filtered = menuList.filter((m) => (m.tags || []).includes(filterTag));
  }
  filtered.sort((a, b) => b.usageCount - a.usageCount);

  const tagsHtml = usedTags.length > 0
    ? `<div class="menulist-tags-mini">${usedTags
        .map((t) => `<button type="button" class="tag-filter-btn list-picker-tag${filterTag === t ? " tag-filter-btn--active" : ""}" data-idx="${idx}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`)
        .join("")}</div>`
    : "";

  const itemsHtml = filtered
    .map((m) => `<button type="button" class="menu-suggestion-tag list-picker-item${m.name === selectedValue ? " list-picker-item--selected" : ""}" data-idx="${idx}" data-name="${escapeHtml(m.name)}">${escapeHtml(m.name)}</button>`)
    .join("");

  return `
    <div class="menu-list-picker" data-idx="${idx}" data-filter-tag="${escapeHtml(filterTag)}">
      ${tagsHtml}
      <div class="menu-suggestions-list">${itemsHtml}</div>
    </div>`;
}

function addMenuEntry() {
  menuEntries.push({ value: "", mode: "manual" });
  renderMenuEntries();
  // Focus the new input
  setTimeout(() => {
    const inputs = menuEntriesEl.querySelectorAll(".menu-entry-input");
    if (inputs.length > 0) inputs[inputs.length - 1].focus();
  }, 50);
}

// ===== Modal Suggestions (いつもの優先) =====
function renderModalExpirySuggest() {
  const el = $("modalExpirySuggest");
  if (!el) return;
  const list = getStock().filter((item) => (item.qty != null ? item.qty : 1) > 0);
  const items = [];

  list.forEach((item) => {
    const status = getExpiryStatus(item.expiry);
    if (status === "expired" || status === "soon" || status === "week") {
      items.push({ ...item, status });
    }
  });

  if (items.length === 0) {
    el.hidden = true;
    return;
  }

  // Sort: expired first, then soon, then week
  const order = { expired: 0, soon: 1, week: 2 };
  items.sort((a, b) => order[a.status] - order[b.status]);

  let html = `<div class="modal-expiry-suggest-title">⏰ 期限が近い食材</div>`;
  html += `<div class="modal-expiry-chips">`;
  items.forEach((item) => {
    html += `<button type="button" class="modal-expiry-chip modal-expiry-chip--${item.status}" data-name="${escapeHtml(item.name)}">${escapeHtml(item.name)} <small>${formatExpiry(item.expiry)}</small></button>`;
  });
  html += `</div>`;
  el.innerHTML = html;
  el.hidden = false;

  // Click: put item name into the first empty entry input as search hint
  el.querySelectorAll(".modal-expiry-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const name = chip.dataset.name;
      const emptyIdx = menuEntries.findIndex((e) => !e.value.trim());
      if (emptyIdx !== -1) {
        menuEntries[emptyIdx].value = name;
      } else {
        menuEntries.push({ value: name, mode: "manual" });
      }
      renderMenuEntries();
    });
  });
}

function renderModalSuggestions() {
  const menuList = getMenuList();
  const itsumono = menuList.filter(m => (m.tags || []).includes("いつもの"));

  let suggestions;
  let label;
  if (itsumono.length > 0) {
    suggestions = itsumono.sort((a, b) => a.name.localeCompare(b.name, "ja"));
    label = "いつもの:";
  } else {
    suggestions = [...menuList].sort((a, b) => b.usageCount - a.usageCount).slice(0, 10);
    label = "登録メニュー:";
  }

  if (suggestions.length > 0) {
    menuSuggestions.hidden = false;
    menuSuggestions.querySelector(".menu-suggestions-label").textContent = label;
    menuSuggestionsList.innerHTML = suggestions
      .map((s) => `<button type="button" class="menu-suggestion-tag">${escapeHtml(s.name)}</button>`)
      .join("");
    menuSuggestionsList.querySelectorAll(".menu-suggestion-tag").forEach((btn) => {
      btn.addEventListener("click", () => {
        const emptyIdx = menuEntries.findIndex((e) => !e.value.trim());
        if (emptyIdx !== -1) {
          menuEntries[emptyIdx].value = btn.textContent;
        } else {
          menuEntries.push({ value: btn.textContent, mode: "manual" });
        }
        renderMenuEntries();
      });
    });
  } else {
    menuSuggestions.hidden = true;
  }
}

// ===== Pick Mode (さがす → 選択 → 戻る) =====
function selectFromPickMode(name) {
  const pick = menuListPickMode;
  menuListPickMode = null;
  removPickModeBanner();
  pick.menuEntries[pick.entryIdx].value = name;
  switchTab("calendar");
  reopenMenuModalWithState(pick);
}

function cancelPickMode() {
  const pick = menuListPickMode;
  menuListPickMode = null;
  removPickModeBanner();
  switchTab("calendar");
  reopenMenuModalWithState(pick);
}

function removPickModeBanner() {
  const banner = $("tabMenuList").querySelector('.pick-mode-banner');
  if (banner) banner.remove();
}

// ===== Memo Pick Mode =====
function startMemoPickMode() {
  memoPickMode = true;
  switchTab("menulist");
  renderMenuList();
}

function selectFromMemoPickMode(name) {
  memoPickMode = false;
  removPickModeBanner();
  const cur = memoTsukuritai.value.trim();
  memoTsukuritai.value = cur ? cur + "、" + name : name;
  saveCalendarMemo();
  switchTab("calendar");
}

function cancelMemoPickMode() {
  memoPickMode = false;
  removPickModeBanner();
  switchTab("calendar");
}

function reopenMenuModalWithState(state) {
  editingDate = state.editingDate;
  menuEntries = state.menuEntries;

  const [y, m, d] = editingDate.split("-").map(Number);
  const dow = ["日", "月", "火", "水", "木", "金", "土"][new Date(y, m - 1, d).getDay()];
  menuModalTitle.textContent = `${m}月${d}日（${dow}）の夕飯`;

  $("menuEventInput").value = state.eventValue || "";
  $("menuEventInput2").value = state.eventValue2 || "";

  const current = getMenuArray(editingDate);
  menuDeleteBtn.hidden = current.length === 0 && getEventArray(editingDate).length === 0;

  renderMenuEntries();
  renderModalSuggestions();

  menuModal.classList.add("is-open");
  modalPushState();
}

function closeMenuModal() {
  menuModal.classList.remove("is-open");
  modalCloseWithBack();
  editingDate = null;
  menuEntries = [];
}

function saveMenu() {
  if (!editingDate) return;
  const values = menuEntries.map((e) => e.value.trim()).filter(Boolean);
  setMenuArray(editingDate, values);

  // Save events (up to 2)
  setEventArray(editingDate, [
    $("menuEventInput").value,
    $("menuEventInput2").value,
  ]);

  // Increment usageCount or auto-add to menu list
  if (values.length > 0) {
    const list = getMenuList();
    let changed = false;
    values.forEach((v) => {
      const match = list.find((m) => m.name === v);
      if (match) {
        match.usageCount++;
        changed = true;
      } else {
        // Auto-add new menu to menu list
        list.push({
          id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          name: v,
          tags: [],
          usageCount: 1,
        });
        changed = true;
      }
    });
    if (changed) saveMenuList(list);
  }

  closeMenuModal();
  renderCalendar();
  showToast("保存しました");
}

function copyToNextDay() {
  if (!editingDate) return;
  // First save current entries
  const values = menuEntries.map((e) => e.value.trim()).filter(Boolean);
  if (values.length === 0) {
    showToast("コピーするメニューがありません");
    return;
  }
  setMenuArray(editingDate, values);

  // Calculate next day
  const d = new Date(editingDate + "T00:00:00");
  d.setDate(d.getDate() + 1);
  const nextDateStr = formatDateStr(d.getFullYear(), d.getMonth(), d.getDate());

  // Check if next day already has menus
  const existing = getMenuArray(nextDateStr);
  if (existing.length > 0) {
    if (!confirm(`翌日にはすでにメニューがあります。上書きしますか？`)) return;
  }

  setMenuArray(nextDateStr, values);
  closeMenuModal();
  renderCalendar();
  showToast("翌日にコピーしました");
}

function copySingleToNextDay(menuName) {
  if (!editingDate) return;
  const d = new Date(editingDate + "T00:00:00");
  d.setDate(d.getDate() + 1);
  const nextDateStr = formatDateStr(d.getFullYear(), d.getMonth(), d.getDate());

  const dstArr = getMenuArray(nextDateStr);
  if (dstArr.includes(menuName)) {
    showToast("翌日にすでに同じメニューがあります");
    return;
  }
  dstArr.push(menuName);
  setMenuArray(nextDateStr, dstArr);
  renderCalendar();
  showToast(`「${menuName}」を翌日にコピーしました`);
}

function deleteMenu() {
  if (!editingDate) return;
  setMenuArray(editingDate, []);
  setEventArray(editingDate, []);
  closeMenuModal();
  renderCalendar();
  showToast("削除しました");
}

// ===== Drag & Drop Menu Swap =====
function swapMenuItems(date1, idx1, date2, idx2) {
  if (date1 === date2) {
    const arr = getMenuArray(date1);
    const temp = arr[idx1];
    arr[idx1] = arr[idx2];
    arr[idx2] = temp;
    setMenuArray(date1, arr);
  } else {
    const arr1 = getMenuArray(date1);
    const arr2 = getMenuArray(date2);
    const temp = arr1[idx1];
    arr1[idx1] = arr2[idx2];
    arr2[idx2] = temp;
    setMenuArray(date1, arr1);
    setMenuArray(date2, arr2);
  }
}

function moveMenuItem(srcDate, srcIdx, dstDate) {
  const arr = getMenuArray(srcDate);
  const item = arr.splice(srcIdx, 1)[0];
  setMenuArray(srcDate, arr);
  const dstArr = getMenuArray(dstDate);
  dstArr.push(item);
  setMenuArray(dstDate, dstArr);
}

let isDragging = false;

function initDragAndDrop() {
  const menuEls = calendarGrid.querySelectorAll(".day-menu");
  const dayCells = calendarGrid.querySelectorAll(".day-cell:not(.day-cell--empty)");

  function cleanupDragClasses() {
    calendarGrid.querySelectorAll(".day-menu--drag-over").forEach((o) =>
      o.classList.remove("day-menu--drag-over")
    );
    calendarGrid.querySelectorAll(".day-cell--drag-over").forEach((o) =>
      o.classList.remove("day-cell--drag-over")
    );
  }

  // --- PC: HTML5 Drag & Drop on menu items ---
  menuEls.forEach((el) => {
    el.addEventListener("dragstart", (e) => {
      isDragging = true;
      e.stopPropagation();
      el.classList.add("day-menu--dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", JSON.stringify({
        date: el.dataset.date,
        idx: Number(el.dataset.menuIdx),
      }));
    });

    el.addEventListener("dragend", () => {
      el.classList.remove("day-menu--dragging");
      cleanupDragClasses();
      setTimeout(() => { isDragging = false; }, 0);
    });

    el.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "move";
      if (!el.classList.contains("day-menu--dragging")) {
        el.classList.add("day-menu--drag-over");
      }
    });

    el.addEventListener("dragleave", () => {
      el.classList.remove("day-menu--drag-over");
    });

    el.addEventListener("drop", (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove("day-menu--drag-over");
      let src;
      try { src = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
      const dstDate = el.dataset.date;
      const dstIdx = Number(el.dataset.menuIdx);
      if (src.date === dstDate && src.idx === dstIdx) return;
      swapMenuItems(src.date, src.idx, dstDate, dstIdx);
      renderCalendar();
      showToast("入れ替えました");
    });
  });

  // --- PC: HTML5 Drag & Drop on day cells (move to other day) ---
  dayCells.forEach((cell) => {
    cell.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      cell.classList.add("day-cell--drag-over");
    });

    cell.addEventListener("dragleave", (e) => {
      if (!cell.contains(e.relatedTarget)) {
        cell.classList.remove("day-cell--drag-over");
      }
    });

    cell.addEventListener("drop", (e) => {
      if (e.target.classList.contains("day-menu")) return;
      e.preventDefault();
      cell.classList.remove("day-cell--drag-over");
      let src;
      try { src = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
      const dstDate = cell.dataset.date;
      if (src.date === dstDate) return;
      moveMenuItem(src.date, src.idx, dstDate);
      renderCalendar();
      showToast("移動しました");
    });
  });

  // --- Mobile: Touch long-press drag ---
  let touchState = null;

  function cleanupTouch() {
    if (!touchState) return;
    if (touchState.clone) touchState.clone.remove();
    if (touchState.src) touchState.src.classList.remove("day-menu--dragging");
    cleanupDragClasses();
    clearTimeout(touchState.timer);
    touchState = null;
  }

  function findDropTarget(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    if (el.classList.contains("day-menu") && el !== touchState.src) {
      return { type: "menu", el };
    }
    const cell = el.closest(".day-cell:not(.day-cell--empty)");
    if (cell) {
      return { type: "cell", el: cell };
    }
    return null;
  }

  menuEls.forEach((el) => {
    el.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      const timer = setTimeout(() => {
        if (!touchState) return;
        touchState.dragging = true;
        el.classList.add("day-menu--dragging");
        const clone = document.createElement("div");
        clone.className = "day-menu-clone";
        clone.textContent = el.textContent;
        clone.style.left = touch.clientX + "px";
        clone.style.top = touch.clientY + "px";
        document.body.appendChild(clone);
        touchState.clone = clone;
      }, 300);

      touchState = {
        src: el,
        srcDate: el.dataset.date,
        srcIdx: Number(el.dataset.menuIdx),
        timer,
        dragging: false,
        clone: null,
        lastOver: null,
        lastOverType: null,
      };
    }, { passive: true });

    el.addEventListener("touchmove", (e) => {
      if (!touchState || !touchState.dragging) return;
      e.preventDefault();
      const touch = e.touches[0];
      if (touchState.clone) {
        touchState.clone.style.left = touch.clientX + "px";
        touchState.clone.style.top = touch.clientY + "px";
      }
      if (touchState.clone) touchState.clone.style.display = "none";
      const target = findDropTarget(touch.clientX, touch.clientY);
      if (touchState.clone) touchState.clone.style.display = "";

      if (touchState.lastOver) {
        touchState.lastOver.classList.remove("day-menu--drag-over");
        touchState.lastOver.classList.remove("day-cell--drag-over");
      }
      if (target) {
        if (target.type === "menu") {
          target.el.classList.add("day-menu--drag-over");
        } else {
          target.el.classList.add("day-cell--drag-over");
        }
        touchState.lastOver = target.el;
        touchState.lastOverType = target.type;
      } else {
        touchState.lastOver = null;
        touchState.lastOverType = null;
      }
    }, { passive: false });

    el.addEventListener("touchend", (e) => {
      if (!touchState) return;
      if (!touchState.dragging) {
        clearTimeout(touchState.timer);
        touchState = null;
        openMenuModal(el.dataset.date);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const target = touchState.lastOver;
      const type = touchState.lastOverType;
      if (target && type === "menu") {
        const dstDate = target.dataset.date;
        const dstIdx = Number(target.dataset.menuIdx);
        if (touchState.srcDate !== dstDate || touchState.srcIdx !== dstIdx) {
          swapMenuItems(touchState.srcDate, touchState.srcIdx, dstDate, dstIdx);
          cleanupTouch();
          renderCalendar();
          showToast("入れ替えました");
          return;
        }
      } else if (target && type === "cell") {
        const dstDate = target.dataset.date;
        if (touchState.srcDate !== dstDate) {
          moveMenuItem(touchState.srcDate, touchState.srcIdx, dstDate);
          cleanupTouch();
          renderCalendar();
          showToast("移動しました");
          return;
        }
      }
      cleanupTouch();
    });

    el.addEventListener("touchcancel", () => cleanupTouch());
  });
}

// ===== Stock Tab =====
function getExpiryStatus(expiryStr) {
  if (!expiryStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryStr + "T00:00:00");
  const diff = Math.floor((expiry - today) / (1000 * 60 * 60 * 24));
  if (diff < 0) return "expired";
  if (diff <= 3) return "soon";
  if (diff <= 7) return "week";
  return "ok";
}

function formatExpiry(expiryStr) {
  if (!expiryStr) return "";
  const [y, m, d] = expiryStr.split("-");
  return `${Number(m)}/${Number(d)}`;
}

function switchStockCategory(cat) {
  stockCategory = cat;
  localStorage.setItem("kondate_stock_cat", cat);
  document.querySelectorAll(".stock-cat-btn").forEach((btn) => {
    btn.classList.toggle("stock-cat-btn--active", btn.dataset.cat === cat);
  });
  renderStock();
}

// 期限アラートの項目から在庫タブの該当アイテムへ移動して強調表示する
function focusStockItem(id) {
  const item = getStock().find((s) => s.id === id);
  if (!item) return;
  // 検索中だと隠れてしまうのでクリア
  if (stockSearch) stockSearch.value = "";
  stockSearchQuery = "";
  // 該当カテゴリに切り替え（カテゴリボタンの状態も更新）
  stockCategory = item.category;
  localStorage.setItem("kondate_stock_cat", item.category);
  document.querySelectorAll(".stock-cat-btn").forEach((btn) => {
    btn.classList.toggle("stock-cat-btn--active", btn.dataset.cat === item.category);
  });
  // 在庫タブへ移動（内部でrenderStockが走り一覧が再描画される）
  switchTab("stock");
  // 描画完了後にスクロール＆ハイライト
  requestAnimationFrame(() => {
    const el = stockItems.querySelector(`.stock-item[data-id="${id}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("stock-item--flash");
    setTimeout(() => el.classList.remove("stock-item--flash"), 1800);
  });
}

function renderStockAlerts() {
  const list = getStock().filter((item) => (item.qty != null ? item.qty : 1) > 0);
  const expired = [];
  const soon = [];

  const week = [];

  list.forEach((item) => {
    const status = getExpiryStatus(item.expiry);
    if (status === "expired") expired.push(item);
    else if (status === "soon") soon.push(item);
    else if (status === "week") week.push(item);
  });

  const totalAlerts = expired.length + soon.length + week.length;
  if (totalAlerts === 0) {
    stockAlerts.hidden = true;
    return;
  }

  const countEl = document.getElementById("stockAlertsCount");
  const bodyEl = document.getElementById("stockAlertsBody");

  countEl.textContent = `(${totalAlerts}件)`;

  const renderRow = (item) =>
    `<li class="stock-alert-item" data-id="${item.id}">${escapeHtml(item.name)}（${formatExpiry(item.expiry)}・${STOCK_CATEGORIES[item.category]}）</li>`;

  let html = "";
  if (expired.length > 0) {
    html += `<div class="stock-alert-title stock-alert-title--expired">期限切れ (${expired.length}件)</div>`;
    html += '<ul class="stock-alert-list">';
    html += expired.map(renderRow).join("");
    html += "</ul>";
  }
  if (soon.length > 0) {
    if (expired.length > 0) html += '<div style="margin-top:6px"></div>';
    html += `<div class="stock-alert-title stock-alert-title--soon">期限間近 (${soon.length}件)</div>`;
    html += '<ul class="stock-alert-list">';
    html += soon.map(renderRow).join("");
    html += "</ul>";
  }
  if (week.length > 0) {
    if (expired.length > 0 || soon.length > 0) html += '<div style="margin-top:6px"></div>';
    html += `<div class="stock-alert-title stock-alert-title--week">1週間以内 (${week.length}件)</div>`;
    html += '<ul class="stock-alert-list">';
    html += week.map(renderRow).join("");
    html += "</ul>";
  }

  bodyEl.innerHTML = html;
  bodyEl.querySelectorAll(".stock-alert-item").forEach((li) => {
    li.addEventListener("click", () => focusStockItem(li.dataset.id));
  });
  stockAlerts.hidden = false;
}

function renderStockItem(s) {
  const status = getExpiryStatus(s.expiry);
  let itemClass = "stock-item";
  if (status === "expired") itemClass += " stock-item--expired";
  else if (status === "soon") itemClass += " stock-item--soon";
  else if (status === "week") itemClass += " stock-item--week";

  let expiryHtml = "";
  if (s.expiry) {
    const badgeClass = status ? `stock-expiry-badge--${status}` : "";
    const labels = { expired: "期限切れ", soon: "期限間近", week: "1週間以内", ok: "" };
    const label = labels[status] || "";
    expiryHtml = `<span class="stock-expiry-badge ${badgeClass}">${label ? label + " " : ""}${formatExpiry(s.expiry)}</span>`;
  }

  let frozenDateHtml = "";
  if (s.category === "freezer" && s.frozenDate) {
    const dateTypeLabels = { frozen: "冷凍", cut: "カット", purchased: "購入" };
    const dtLabel = dateTypeLabels[s.dateType] || "冷凍";
    frozenDateHtml = `<span class="stock-frozen-badge">${dtLabel} ${formatExpiry(s.frozenDate)}</span>`;
  }

  const qty = s.qty != null ? s.qty : 1;
  const spareQty = s.spareQty || 0;
  const isOutOfStock = qty === 0;
  const memoHtml = s.memo ? `<div class="stock-item-memo">${escapeHtml(s.memo)}</div>` : "";
  const pinActive = s.pinned ? " pin-btn--active" : "";

  if (isOutOfStock) itemClass += " stock-item--out-of-stock";

  return `
  <div class="${itemClass}" data-id="${s.id}">
    <div class="stock-item-row">
      <button class="pin-btn${pinActive}" data-pin-id="${s.id}" type="button" title="カレンダーに表示">📌</button>
      <div class="stock-item-name">${escapeHtml(s.name)}</div>
      ${frozenDateHtml}
      ${expiryHtml}
      <div class="stock-inline-qty">
        <div class="stock-inline-label">個数</div>
        <div class="quantity-control quantity-control--inline">
          <button class="qty-btn" data-id="${s.id}" data-field="qty" data-delta="-1" type="button">−</button>
          <span class="qty-display">${qty}</span>
          <button class="qty-btn" data-id="${s.id}" data-field="qty" data-delta="1" type="button">＋</button>
        </div>
      </div>
      <div class="stock-inline-qty">
        <div class="stock-inline-label">予備</div>
        <div class="quantity-control quantity-control--inline">
          <button class="qty-btn" data-id="${s.id}" data-field="spareQty" data-delta="-1" type="button">−</button>
          <span class="qty-display">${spareQty}</span>
          <button class="qty-btn" data-id="${s.id}" data-field="spareQty" data-delta="1" type="button">＋</button>
        </div>
      </div>
    </div>
    ${memoHtml}
  </div>`;
}

function renderStock() {
  renderStockAlerts();

  const isSearching = !!stockSearchQuery;
  let list;
  if (isSearching) {
    const q = stockSearchQuery.toLowerCase();
    list = getStock().filter((s) => s.name.toLowerCase().includes(q));
  } else {
    list = getStock().filter((s) => s.category === stockCategory);
  }

  list.sort((a, b) => a.name.localeCompare(b.name, "ja"));

  const subcatNav = $("stockSubcatNav");

  if (list.length === 0) {
    stockItems.innerHTML = "";
    stockEmpty.hidden = false;
    subcatNav.hidden = true;
    return;
  }

  stockEmpty.hidden = true;

  if (isSearching) {
    // Search mode: group by category
    let html = "";
    ["fridge", "freezer", "pantry"].forEach((cat) => {
      const group = list.filter((s) => s.category === cat);
      if (group.length === 0) return;
      html += `<div class="stock-subcat-header">${escapeHtml(STOCK_CATEGORIES[cat])}</div>`;
      html += group.map(renderStockItem).join("");
    });
    stockItems.innerHTML = html;
    subcatNav.hidden = true;
  } else {
    const subCats = SUBCAT_ORDER[stockCategory];
    if (subCats) {
      // Group by subcategory
      const subDefs = STOCK_SUBCATEGORIES[stockCategory];
      let html = "";
      const visibleSubs = [];
      subCats.forEach((sc) => {
        const group = list.filter((s) => (s.subCategory || "") === sc);
        if (group.length === 0) return;
        const label = sc ? subDefs[sc] : "その他";
        const scId = sc || "other";
        visibleSubs.push({ key: scId, label });
        html += `<div class="stock-subcat-header" id="stock-sc-${scId}">${escapeHtml(label)}</div>`;
        html += group.map(renderStockItem).join("");
      });
      stockItems.innerHTML = html;

      // Render subcategory nav buttons
      if (visibleSubs.length > 1) {
        subcatNav.innerHTML = visibleSubs
          .map((s) => `<button class="stock-subcat-nav-btn" data-sc="${s.key}" type="button">${escapeHtml(s.label)}</button>`)
          .join("");
        subcatNav.hidden = false;
        subcatNav.querySelectorAll(".stock-subcat-nav-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            const target = $("stock-sc-" + btn.dataset.sc);
            if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        });
      } else {
        subcatNav.hidden = true;
      }
    } else {
      stockItems.innerHTML = list.map(renderStockItem).join("");
      subcatNav.hidden = true;
    }
  }

  // Pin buttons
  stockItems.querySelectorAll(".pin-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleStockPin(btn.dataset.pinId);
    });
  });

  // Inline qty buttons
  stockItems.querySelectorAll(".qty-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      changeStockQty(btn.dataset.id, btn.dataset.field, Number(btn.dataset.delta));
    });
  });

  // Open edit modal on item click (outside qty buttons)
  stockItems.querySelectorAll(".stock-item").forEach((el) => {
    el.addEventListener("click", () => openStockEditModal(el.dataset.id));
  });
}

function changeStockQty(id, field, delta) {
  const list = getStock();
  const item = list.find((s) => s.id === id);
  if (!item) return;
  const current = item[field] != null ? item[field] : (field === "qty" ? 1 : 0);
  const newVal = Math.max(0, Math.min(999, current + delta));
  item[field] = newVal;
  saveStock(list);
  renderStock();

  // 個数が0になったら買い物リスト追加を提案
  if (field === "qty" && newVal === 0 && current > 0) {
    promptAddToShoppingList(item.name);
  }

  // 予備が0になったら買い物リスト追加を提案（常温・調味料のみ）
  if (field === "spareQty" && newVal === 0 && current > 0 && item.category === "pantry") {
    promptAddToShoppingList(item.name);
  }
}

// ===== Stock Edit Modal =====
function updateStockSubCatOptions() {
  const cat = stockEditCategory.value;
  const subCatRow = $("stockSubCatRow");
  const subCatSelect = $("stockEditSubCategory");
  const frozenDateRow = $("stockFrozenDateRow");

  // Subcategory
  const subDefs = STOCK_SUBCATEGORIES[cat];
  if (subDefs) {
    subCatRow.hidden = false;
    subCatSelect.innerHTML = '<option value="">その他</option>' +
      Object.entries(subDefs).map(([k, v]) => `<option value="${k}">${escapeHtml(v)}</option>`).join("");
  } else {
    subCatRow.hidden = true;
    subCatSelect.innerHTML = '<option value="">-</option>';
  }

  // Frozen date (only for freezer)
  frozenDateRow.hidden = cat !== "freezer";
}

function openStockEditModal(id) {
  editingStockId = id || null;
  const item = id ? getStock().find((s) => s.id === id) : null;

  stockEditTitle.textContent = item ? "在庫編集" : "在庫追加";
  stockEditName.value = item ? item.name : (stockSearchQuery || "");
  stockEditCategory.value = item ? item.category : stockCategory;
  stockEditQty.value = item ? (item.qty != null ? item.qty : 1) : 1;
  stockEditSpareQty.value = item ? (item.spareQty || 0) : 0;
  stockEditExpiry.value = item ? item.expiry : "";
  $("stockEditFrozenDate").value = item ? (item.frozenDate || "") : "";
  $("stockEditDateType").value = item ? (item.dateType || "frozen") : "frozen";
  stockEditMemo.value = item ? item.memo : "";
  stockEditDeleteBtn.hidden = !item;

  updateStockSubCatOptions();
  if (item && item.subCategory) {
    $("stockEditSubCategory").value = item.subCategory;
  }

  // ピン止め状態
  const pinBtn = $("stockEditPinBtn");
  const pinLabel = $("stockEditPinLabel");
  pinBtn._pinned = item ? !!item.pinned : false;
  if (pinBtn._pinned) {
    pinBtn.classList.add("stock-edit-pin-btn--active");
    pinLabel.textContent = "献立に表示中";
  } else {
    pinBtn.classList.remove("stock-edit-pin-btn--active");
    pinLabel.textContent = "献立に表示する";
  }

  stockEditModal.classList.add("is-open");
  modalPushState();
  setTimeout(() => stockEditName.focus(), 100);
}

function closeStockEditModal() {
  stockEditModal.classList.remove("is-open");
  modalCloseWithBack();
  editingStockId = null;
}

function saveStockEditItem() {
  const name = stockEditName.value.trim();
  if (!name) {
    showToast("品名を入力してください");
    return;
  }

  const category = stockEditCategory.value;
  const expiry = stockEditExpiry.value;
  const memo = stockEditMemo.value;
  const qtyParsed = parseInt(stockEditQty.value);
  const qty = Math.max(0, Math.min(999, isNaN(qtyParsed) ? 1 : qtyParsed));
  const spareQty = Math.max(0, Math.min(999, parseInt(stockEditSpareQty.value) || 0));
  const subCategory = $("stockEditSubCategory").value;
  const frozenDate = $("stockEditFrozenDate").value;
  const dateType = $("stockEditDateType").value;
  const pinned = !!$("stockEditPinBtn")._pinned;

  if (editingStockId) {
    updateStockItem(editingStockId, name, category, expiry, memo, qty, spareQty, subCategory, frozenDate, dateType, pinned);
    showToast("更新しました");
  } else {
    addStockItem(name, category, expiry, memo, qty, spareQty, subCategory, frozenDate, dateType, pinned);
    showToast("追加しました");
  }

  // 検索をクリアしてフィルタリセット
  stockSearch.value = "";
  stockSearchQuery = "";

  closeStockEditModal();
  renderStock();
  renderPinnedStock();
}

function deleteStockEditItem() {
  if (!editingStockId) return;
  const item = getStock().find((s) => s.id === editingStockId);
  if (item && confirm(`「${item.name}」を削除しますか？`)) {
    deleteStockItem(editingStockId);
    // 検索をクリアしてフィルタリセット
    stockSearch.value = "";
    stockSearchQuery = "";
    closeStockEditModal();
    renderStock();
    showToast("削除しました");
  }
}

// ===== Menu List Tab =====
function renderMenuListTags() {
  let html = `<div class="tag-list-header"><span class="tag-list-title">タグリスト</span><button type="button" class="tag-edit-trigger-btn" id="tagEditTriggerBtn" title="タグ編集">🏷️ 編集</button></div>`;

  html += `<div class="tag-list-chips">`;
  html += getAllTags().map(
    (t) =>
      `<button type="button" class="tag-filter-btn${menuListFilterTag === t ? " tag-filter-btn--active" : ""}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`
  ).join("");
  html += `</div>`;

  menulistTags.innerHTML = html;

  menulistTags.querySelectorAll(".tag-filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tag = btn.dataset.tag;
      menuListFilterTag = menuListFilterTag === tag ? null : tag;
      if (menuListFilterTag) menuListFilterDeck = null;
      renderMenuList();
    });
  });

  $("tagEditTriggerBtn").addEventListener("click", openTagEditModal);
}

function renderUntaggedMenus() {
  const section = $("untaggedSection");
  if (!section) return;

  // Hide untagged section during search
  if (menuListSearchQuery) {
    section.hidden = true;
    return;
  }

  // 2週間シートの手札に振り分け済みのものは整理済みとして出さない
  const untagged = getMenuList().filter((m) => (!m.tags || m.tags.length === 0) && !DECKS[m.deck]);
  if (untagged.length === 0) {
    section.hidden = true;
    return;
  }

  untagged.sort((a, b) => a.name.localeCompare(b.name, "ja"));

  section.hidden = false;
  section.innerHTML =
    `<div class="untagged-title">タグ未設定（${untagged.length}）</div>` +
    `<div class="untagged-chips">${untagged
      .map((m) => `<button type="button" class="untagged-chip" data-id="${m.id}">${escapeHtml(m.name)}</button>`)
      .join("")}</div>`;

  section.querySelectorAll(".untagged-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (menuListPickMode) {
        selectFromPickMode(btn.textContent);
      } else {
        openMenuEditModal(btn.dataset.id);
      }
    });
  });
}

function renderMenuListDecks() {
  const wrap = $("menulistDecks");
  if (!wrap) return;
  const all = getMenuList();
  wrap.innerHTML =
    `<span class="menulist-decks-title">手札</span>` +
    Object.entries(DECKS)
      .map(([key, d]) => {
        const n = all.filter((m) => m.deck === key).length;
        return `<button type="button" class="deck-filter-btn${menuListFilterDeck === key ? " deck-filter-btn--active" : ""}" data-deck="${key}">${d.icon} ${d.label} <small>${n}</small></button>`;
      })
      .join("");
  wrap.querySelectorAll(".deck-filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.deck;
      menuListFilterDeck = menuListFilterDeck === key ? null : key;
      if (menuListFilterDeck) menuListFilterTag = null;
      renderMenuList();
    });
  });
}

function renderMenuList() {
  renderMenuListDecks();
  renderMenuListTags();
  renderUntaggedMenus();

  let list = getMenuList();

  // Filter by search (cross-tag) or by deck / tag
  if (menuListSearchQuery) {
    const q = menuListSearchQuery.toLowerCase();
    list = list.filter((m) => m.name.toLowerCase().includes(q));
  } else if (menuListFilterDeck) {
    list = list.filter((m) => m.deck === menuListFilterDeck);
  } else if (menuListFilterTag) {
    list = list.filter((m) => (m.tags || []).includes(menuListFilterTag));
  } else {
    list = [];
  }

  // Sort alphabetically
  list.sort((a, b) => a.name.localeCompare(b.name, "ja"));

  if (list.length === 0) {
    menulistItems.innerHTML = "";
    menulistEmpty.hidden = false;
    handleMenuListPickMode();
    return;
  }

  menulistEmpty.hidden = true;
  menulistItems.innerHTML = list
    .map((m) => {
      const icon = DECKS[m.deck] ? `<span class="menulist-chip-deck">${DECKS[m.deck].icon}</span>` : "";
      return `<button type="button" class="menulist-chip" data-id="${m.id}">${icon}${escapeHtml(m.name)}</button>`;
    })
    .join("");

  const isPickMode = menuListPickMode || memoPickMode;

  if (!isPickMode) {
    // Chip click → open edit modal (only when not in pick mode)
    menulistItems.querySelectorAll(".menulist-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        openMenuEditModal(btn.dataset.id);
      });
    });
  }

  // Pick mode: banner & item selection
  handleMenuListPickMode();
}

function handleMenuListPickMode() {
  const tabEl = $("tabMenuList");
  const existingBanner = tabEl.querySelector('.pick-mode-banner');
  const isPickMode = menuListPickMode || memoPickMode;

  if (!isPickMode) {
    if (existingBanner) existingBanner.remove();
    return;
  }

  // Add pick mode banner
  if (!existingBanner) {
    const banner = document.createElement('div');
    banner.className = 'pick-mode-banner';
    tabEl.insertBefore(banner, tabEl.firstElementChild);
  }
  const banner = tabEl.querySelector('.pick-mode-banner');
  const cancelFn = memoPickMode ? cancelMemoPickMode : cancelPickMode;
  const label = memoPickMode ? "作りたいに追加するメニューを選択" : "メニューをタップして選択";
  banner.innerHTML = `<span>${label}</span><button type="button" class="pick-mode-cancel-btn">戻る</button>`;
  banner.querySelector('.pick-mode-cancel-btn').addEventListener('click', cancelFn);

  // Make items selectable
  menulistItems.querySelectorAll(".menulist-chip").forEach((el) => {
    el.addEventListener("click", (e) => {
      const item = getMenuList().find(m => m.id === el.dataset.id);
      if (!item) return;
      if (memoPickMode) {
        selectFromMemoPickMode(item.name);
      } else {
        selectFromPickMode(item.name);
      }
    });
  });
}

// ===== Menu Edit Modal =====
function renderMenuEditTags(selectedTags) {
  const allTags = getAllTags();

  const tagsHtml = allTags.map((t) => {
    const isActive = selectedTags.includes(t);
    return `<button type="button" class="tag-toggle-btn${isActive ? " tag-toggle-btn--active" : ""}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`;
  }).join("");

  const addBtnHtml = `<button type="button" class="tag-toggle-btn tag-inline-add-btn" id="menuEditTagAddBtn">＋</button>`;
  const addInputHtml = `<span class="tag-inline-add-wrap" id="menuEditTagAddWrap" hidden>` +
    `<input type="text" class="tag-inline-add-input" id="menuEditTagAddInput" placeholder="新しいタグ" maxlength="20" />` +
    `<button type="button" class="tag-inline-add-ok" id="menuEditTagAddOk">追加</button>` +
    `</span>`;

  menuEditTagsList.innerHTML = tagsHtml + addBtnHtml + addInputHtml;

  menuEditTagsList.querySelectorAll(".tag-toggle-btn:not(.tag-inline-add-btn)").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.classList.toggle("tag-toggle-btn--active");
    });
  });

  // + button: show inline input
  $("menuEditTagAddBtn").addEventListener("click", () => {
    $("menuEditTagAddBtn").hidden = true;
    $("menuEditTagAddWrap").hidden = false;
    $("menuEditTagAddInput").focus();
  });

  const doInlineAdd = () => {
    const input = $("menuEditTagAddInput");
    const name = input.value.trim();
    if (!name) return;
    if (getAllTags().includes(name)) {
      showToast("そのタグは既にあります");
      return;
    }
    addCustomTag(name);
    const currentSelected = [];
    menuEditTagsList.querySelectorAll(".tag-toggle-btn--active").forEach((b) => currentSelected.push(b.dataset.tag));
    currentSelected.push(name);
    renderMenuEditTags(currentSelected);
  };
  $("menuEditTagAddOk").addEventListener("click", doInlineAdd);
  $("menuEditTagAddInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); doInlineAdd(); }
  });
}

// ===== Tag Edit Modal =====
function openTagEditModal() {
  const modal = $("tagEditModal");
  renderTagEditList();
  modal.classList.add("is-open");
  modalPushState();
}

function closeTagEditModal() {
  $("tagEditModal").classList.remove("is-open");
  modalCloseWithBack();
}

function renderTagEditList() {
  const container = $("tagEditList");
  const allTags = getAllTags();
  const customTags = getCustomTags();

  let html = allTags.map((t, idx) => {
    const isCustom = customTags.includes(t);
    const dragHandle = allTags.length > 1
      ? `<span class="tag-edit-drag-handle" data-idx="${idx}" title="ドラッグで並べ替え">☰</span>`
      : "";
    return `<div class="tag-edit-row" data-idx="${idx}" draggable="${allTags.length > 1}">` +
      dragHandle +
      `<span class="tag-edit-name">${escapeHtml(t)}</span>` +
      (isCustom
        ? `<button type="button" class="tag-edit-delete-btn" data-tag="${escapeHtml(t)}">削除</button>`
        : `<span class="tag-edit-preset">プリセット</span>`) +
      `</div>`;
  }).join("");

  if (allTags.length === 0) {
    html = `<p style="text-align:center;color:var(--text-light);font-size:0.85rem;padding:12px 0;">タグがありません</p>`;
  }

  container.innerHTML = html;

  container.querySelectorAll(".tag-edit-delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tag = btn.dataset.tag;
      if (confirm(`タグ「${tag}」を削除しますか？\nメニューからもこのタグが外れます。`)) {
        removeCustomTag(tag);
        // Remove tag from all menu items
        const menuList = getMenuList();
        menuList.forEach((m) => {
          if (m.tags && m.tags.includes(tag)) {
            m.tags = m.tags.filter((t) => t !== tag);
          }
        });
        saveMenuList(menuList);
        renderTagEditList();
      }
    });
  });

  setupTagEditDragAndDrop();
}

function setupTagEditDragAndDrop() {
  const container = $("tagEditList");
  const rows = container.querySelectorAll(".tag-edit-row");
  if (rows.length < 2) return;

  let dragSrcIdx = null;
  let isDragFromHandle = false;

  // Track mousedown on handle
  rows.forEach((row) => {
    const handle = row.querySelector(".tag-edit-drag-handle");
    if (handle) {
      handle.addEventListener("mousedown", () => { isDragFromHandle = true; });
    }
  });
  document.addEventListener("mouseup", () => { isDragFromHandle = false; });

  // --- PC: HTML5 Drag and Drop ---
  rows.forEach((row) => {
    row.addEventListener("dragstart", (e) => {
      if (!isDragFromHandle) { e.preventDefault(); return; }
      isDragFromHandle = false;
      dragSrcIdx = Number(row.dataset.idx);
      row.classList.add("tag-edit-row--dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", dragSrcIdx);
    });

    row.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      row.classList.add("tag-edit-row--drag-over");
    });

    row.addEventListener("dragleave", () => {
      row.classList.remove("tag-edit-row--drag-over");
    });

    row.addEventListener("dragend", () => {
      row.classList.remove("tag-edit-row--dragging");
      rows.forEach((r) => r.classList.remove("tag-edit-row--drag-over"));
    });

    row.addEventListener("drop", (e) => {
      e.preventDefault();
      row.classList.remove("tag-edit-row--drag-over");
      const dropIdx = Number(row.dataset.idx);
      if (dragSrcIdx !== null && dragSrcIdx !== dropIdx) {
        const allTags = getAllTags();
        const [moved] = allTags.splice(dragSrcIdx, 1);
        allTags.splice(dropIdx, 0, moved);
        saveTagOrder(allTags);
        renderTagEditList();
        renderMenuListTags();
      }
      dragSrcIdx = null;
    });
  });

  // --- Mobile: Touch-based drag ---
  const handles = container.querySelectorAll(".tag-edit-drag-handle");

  handles.forEach((handle) => {
    handle.addEventListener("touchstart", (e) => {
      e.preventDefault();
      const row = handle.closest(".tag-edit-row");
      const touchDragIdx = Number(row.dataset.idx);
      const touchStartY = e.touches[0].clientY;

      row.classList.add("tag-edit-row--dragging");

      // Create floating clone
      const touchClone = row.cloneNode(true);
      touchClone.classList.add("tag-edit-row-clone");
      const rect = row.getBoundingClientRect();
      touchClone.style.width = rect.width + "px";
      touchClone.style.left = rect.left + "px";
      touchClone.style.top = rect.top + "px";
      document.body.appendChild(touchClone);

      function onTouchMove(ev) {
        const touch = ev.touches[0];
        const dy = touch.clientY - touchStartY;
        touchClone.style.top = (rect.top + dy) + "px";

        rows.forEach((r) => r.classList.remove("tag-edit-row--drag-over"));
        touchClone.style.display = "none";
        const target = document.elementFromPoint(touch.clientX, touch.clientY);
        touchClone.style.display = "";
        if (target) {
          const targetRow = target.closest(".tag-edit-row");
          if (targetRow && targetRow.parentElement === container) {
            targetRow.classList.add("tag-edit-row--drag-over");
          }
        }
      }

      function onTouchEnd() {
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("touchend", onTouchEnd);

        const overEl = container.querySelector(".tag-edit-row--drag-over");
        if (overEl) {
          const dropIdx = Number(overEl.dataset.idx);
          if (touchDragIdx !== dropIdx) {
            const allTags = getAllTags();
            const [moved] = allTags.splice(touchDragIdx, 1);
            allTags.splice(dropIdx, 0, moved);
            saveTagOrder(allTags);
          }
        }

        touchClone.remove();
        rows.forEach((r) => {
          r.classList.remove("tag-edit-row--dragging");
          r.classList.remove("tag-edit-row--drag-over");
        });

        renderTagEditList();
        renderMenuListTags();
      }

      document.addEventListener("touchmove", onTouchMove, { passive: true });
      document.addEventListener("touchend", onTouchEnd, { once: true });
    }, { passive: false });
  });
}

function addTagFromEditModal() {
  const input = $("tagEditInput");
  const name = input.value.trim();
  if (!name) return;
  if (getAllTags().includes(name)) {
    showToast("そのタグは既にあります");
    return;
  }
  addCustomTag(name);
  input.value = "";
  renderTagEditList();
}

function openMenuEditModal(id) {
  editingMenuId = id || null;
  const item = id ? getMenuList().find((m) => m.id === id) : null;

  menuEditTitle.textContent = item ? "メニュー編集" : "メニュー追加";
  menuEditName.value = item ? item.name : (menuListSearchQuery || "");

  const selectedTags = item ? [...(item.tags || [])] : [];

  renderMenuEditTags(selectedTags);
  setMenuEditDeck(item ? item.deck || "" : "", item);

  // Show delete button only when editing existing item
  $("menuEditDeleteBtn").hidden = !item;

  menuEditModal.classList.add("is-open");
  modalPushState();
  setTimeout(() => menuEditName.focus(), 100);
}

function setMenuEditDeck(deck, item) {
  const wrap = $("menuEditDeck");
  if (!wrap) return;
  wrap.querySelectorAll(".deck-toggle-btn").forEach((btn) => {
    btn.classList.toggle("deck-toggle-btn--active", btn.dataset.deck === deck);
  });
  $("menuEditDeckDetail").hidden = !deck;
  if (item !== undefined) {
    $("menuEditMain").value = (item && item.main) || "";
    $("menuEditNote").value = (item && item.note) || "";
    $("menuEditTwoDay").checked = !!(item && item.twoDay);
  }
}

function collectMenuEditDeck() {
  const active = document.querySelector("#menuEditDeck .deck-toggle-btn--active");
  const deck = active ? active.dataset.deck : "";
  return {
    deck,
    main: $("menuEditMain").value.trim(),
    note: $("menuEditNote").value.trim(),
    twoDay: $("menuEditTwoDay").checked,
  };
}

function closeMenuEditModal() {
  menuEditModal.classList.remove("is-open");
  modalCloseWithBack();
  editingMenuId = null;
}

function saveMenuListItem() {
  const name = menuEditName.value.trim();
  if (!name) {
    showToast("メニュー名を入力してください");
    return;
  }

  const tags = [];
  menuEditTagsList.querySelectorAll(".tag-toggle-btn--active").forEach((btn) => {
    tags.push(btn.dataset.tag);
  });

  const deckFields = collectMenuEditDeck();
  if (editingMenuId) {
    updateMenuItem(editingMenuId, name, tags, deckFields);
    showToast("更新しました");
  } else {
    addMenuItem(name, tags, deckFields);
    showToast("追加しました");
  }

  menulistSearch.value = "";
  menuListSearchQuery = "";

  closeMenuEditModal();
  renderMenuList();
}

// ===== Toast =====
let toastTimer;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
    setTimeout(() => {
      toastEl.hidden = true;
    }, 300);
  }, 1500);
}

// ===== Navigation =====
function goMonth(delta) {
  currentMonth += delta;
  if (currentMonth < 0) {
    currentMonth = 11;
    currentYear--;
  } else if (currentMonth > 11) {
    currentMonth = 0;
    currentYear++;
  }
  renderCalendar();
}

function goToday() {
  const now = new Date();
  currentYear = now.getFullYear();
  currentMonth = now.getMonth();
  renderCalendar();
}

// ===== Util =====
function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

// ===== Swipe Support =====
function setupSwipe() {
  let startX = 0;
  let startY = 0;
  const grid = calendarGrid;

  grid.addEventListener(
    "touchstart",
    (e) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    },
    { passive: true }
  );

  grid.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) goMonth(1);
        else goMonth(-1);
      }
    },
    { passive: true }
  );
}

// ===== Keyboard =====
function isTextEntryTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

function setupKeyboard() {
  document.addEventListener("keydown", (e) => {
    // Stock edit modal
    if (stockEditModal.classList.contains("is-open")) {
      if (e.key === "Escape") closeStockEditModal();
      if (e.key === "Enter" && !e.isComposing) saveStockEditItem();
      return;
    }

    // Menu edit modal
    if (menuEditModal.classList.contains("is-open")) {
      if (e.key === "Escape") closeMenuEditModal();
      if (e.key === "Enter" && !e.isComposing) saveMenuListItem();
      return;
    }

    // Calendar modal
    if (menuModal.classList.contains("is-open")) {
      if (e.key === "Escape") closeMenuModal();
      // Don't auto-save on Enter (multiple entries)
      return;
    }

    // Calendar tab only（入力欄にフォーカス中は矢印キーをカーソル移動に使わせる）
    if (activeTab === "calendar" && !isTextEntryTarget(e.target)) {
      if (e.key === "ArrowLeft") goMonth(-1);
      if (e.key === "ArrowRight") goMonth(1);
    }
  });
}

// ===== 買い物リスト連携 =====
function initFamilyFirebase() {
  if (typeof firebase === "undefined") return null;
  const app = firebase.app().name === "[DEFAULT]"
    ? firebase.initializeApp(FAMILY_FIREBASE_CONFIG, "family")
    : firebase.app("family");
  return app.database();
}

function ensureFamilyDb() {
  if (!familyDb) {
    try { familyDb = initFamilyFirebase(); } catch (e) {
      // App already initialized
      try { familyDb = firebase.app("family").database(); } catch { return null; }
    }
  }
  return familyDb;
}

function promptAddToShoppingList(itemName) {
  if (!confirm(`「${itemName}」を買い物リストに追加しますか？`)) return;

  const db = ensureFamilyDb();
  if (!db) {
    showToast("買い物リスト接続エラー");
    return;
  }

  // カテゴリを取得してモーダル表示
  db.ref("shopping/categories").once("value").then((snap) => {
    const categories = snap.val() || {};
    showShoppingCategoryModal(itemName, categories, db);
  }).catch(() => {
    showToast("カテゴリ取得エラー");
  });
}

function showShoppingCategoryModal(itemName, categories, db) {
  const modal = $("shoppingAddModal");
  const nameEl = $("shoppingAddItemName");
  const catContainer = $("shoppingAddCategories");

  nameEl.textContent = `「${itemName}」`;

  const sorted = Object.entries(categories).sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  if (sorted.length === 0) {
    catContainer.innerHTML = '<p class="shopping-add-loading">買い物リストにカテゴリがありません</p>';
  } else {
    catContainer.innerHTML = sorted.map(([catId, cat]) =>
      `<button class="shopping-add-cat-btn" data-cat-id="${catId}" type="button">${cat.icon ? cat.icon + " " : ""}${escapeHtml(cat.name)}</button>`
    ).join("");

    catContainer.querySelectorAll(".shopping-add-cat-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const catId = btn.dataset.catId;
        const itemId = "item_" + Date.now();
        db.ref("shopping/items/" + catId + "/" + itemId).set({
          name: itemName,
          done: false,
          addedAt: Date.now()
        }).then(() => {
          showToast("買い物リストに追加しました");
        }).catch(() => {
          showToast("追加エラー");
        });
        modal.classList.remove("is-open");
        modalCloseWithBack();
      });
    });
  }

  modal.classList.add("is-open");
  modalPushState();

  $("shoppingAddCancelBtn").onclick = () => { modal.classList.remove("is-open"); modalCloseWithBack(); };
  modal.addEventListener("click", (e) => {
    if (e.target === modal) { modal.classList.remove("is-open"); modalCloseWithBack(); }
  }, { once: true });
}

// ===== Firebase =====
function initKondateFirebase() {
  if (typeof firebase === "undefined") {
    console.warn("Firebase SDK not loaded");
    return null;
  }
  if (!firebase.apps.length) {
    firebase.initializeApp(FIREBASE_CONFIG);
  }
  return firebase.database();
}

function kondateFirebaseSet(path, data, opts) {
  if (!kondateDb) return;
  kondateDb.ref(path).set(data).catch((err) => {
    console.error("Firebase write error:", path, err.message || err);
    if (opts && opts.notify) showToast("クラウドに保存できませんでした（この端末にだけ保存）");
  });
}

function setupKondateSync() {
  kondateDb = initKondateFirebase();
  if (!kondateDb) {
    const status = $("syncStatus");
    if (status) status.textContent = "オフラインモード";
    markSheetDataLoaded("current");
    markSheetDataLoaded("sides");
    return;
  }

  migrateKondateToFirebase();

  // Connection status
  const connRef = kondateDb.ref(".info/connected");
  const statusEl = $("syncStatus");
  connRef.on("value", (snap) => {
    if (statusEl) {
      statusEl.textContent = snap.val() ? "" : "接続中...";
      statusEl.className = "sync-status" + (snap.val() ? "" : " sync-status--offline");
    }
  });

  // Menus listener
  kondateDb.ref(FIREBASE_PATHS.menus).on("value", (snap) => {
    _menusCache = snap.val() || {};
    localStorage.setItem(STORAGE_KEY, JSON.stringify(_menusCache));
    renderCalendar();
  });

  // Menu list listener
  kondateDb.ref(FIREBASE_PATHS.menuList).on("value", (snap) => {
    const val = snap.val();
    _menuListCache = val ? (Array.isArray(val) ? val : Object.values(val)) : [];
    localStorage.setItem(MENU_LIST_KEY, JSON.stringify(_menuListCache));
    if (_menuListCache.length === 0) migrateCalendarToMenuList();
    if (activeTab === "menulist") renderMenuList();
  });

  // Stock listener
  kondateDb.ref(FIREBASE_PATHS.stock).on("value", (snap) => {
    const val = snap.val();
    _stockCache = val ? (Array.isArray(val) ? val : Object.values(val)) : [];
    localStorage.setItem(STOCK_KEY, JSON.stringify(_stockCache));
    if (activeTab === "stock") renderStock();
    if (activeTab === "calendar") { renderPinnedStock(); renderCalendarExpiryAlerts(); }
  });

  // Memo listener
  kondateDb.ref(FIREBASE_PATHS.memo).on("value", (snap) => {
    const raw = snap.val();
    _memoCache = parseMemoData(raw);
    localStorage.setItem(MEMO_KEY, JSON.stringify(_memoCache));
    // Only update if user is not currently editing any memo field
    const active = document.activeElement;
    const isEditingMemo = MEMO_ELS.includes(active);
    if (!isEditingMemo) {
      loadCalendarMemo();
    }
  });

  // Events listener
  kondateDb.ref(FIREBASE_PATHS.events).on("value", (snap) => {
    _eventsCache = snap.val() || {};
    localStorage.setItem(EVENTS_KEY, JSON.stringify(_eventsCache));
    renderCalendar();
  });

  // Custom tags listener
  kondateDb.ref(FIREBASE_PATHS.customTags).on("value", (snap) => {
    const val = snap.val();
    _customTagsCache = val ? (Array.isArray(val) ? val : Object.values(val)) : [];
    localStorage.setItem(CUSTOM_TAGS_KEY, JSON.stringify(_customTagsCache));
    if (activeTab === "menulist") renderMenuList();
  });

  // Tag order listener
  kondateDb.ref(FIREBASE_PATHS.tagOrder).on("value", (snap) => {
    const val = snap.val();
    if (val == null && !localStorage.getItem("kondate_tagOrderCloudSeen")) {
      // クラウドに一度も無い（ルール未反映で保存できていなかった）ときだけ、この端末の並び順を初期投入
      localStorage.setItem("kondate_tagOrderCloudSeen", "1");
      const local = readLocalJson(TAG_ORDER_KEY, null);
      if (Array.isArray(local) && local.length > 0) {
        saveTagOrder(local);
        return;
      }
    }
    if (val != null) localStorage.setItem("kondate_tagOrderCloudSeen", "1");
    _tagOrderCache = val ? (Array.isArray(val) ? val : Object.values(val)) : null;
    localStorage.setItem(TAG_ORDER_KEY, JSON.stringify(_tagOrderCache));
    if (activeTab === "menulist") renderMenuList();
  });

  // 曜日ごとの調理タイプ listener
  kondateDb.ref(FIREBASE_PATHS.weekdayTypes).on("value", (snap) => {
    const raw = snap.val();
    if (raw == null) {
      // サーバに一度も無ければ現在の内容を初期投入（保存待ちの入力があればそれを優先）
      const pending = weekdayTypesSaveTimer !== null;
      if (pending) { clearTimeout(weekdayTypesSaveTimer); weekdayTypesSaveTimer = null; }
      storeWeekdayTypes(pending ? collectWeekdayTypes() : getWeekdayTypes());
    } else {
      _weekdayTypesCache = normalizeWeekdayTypes(raw);
      localStorage.setItem(WEEKDAY_TYPES_KEY, JSON.stringify(_weekdayTypesCache));
    }
    // renderWeekdayTypes() は入力中の欄だけ避けて残りを更新する
    renderWeekdayTypes();
  });

  // Sides (副菜早見表) listener
  kondateDb.ref(FIREBASE_PATHS.sides).on("value", (snap) => {
    const raw = snap.val();
    if (raw == null && !localStorage.getItem("kondate_sidesCloudSeen")) {
      // クラウドに一度も無い（ルール未反映で保存できていなかった）ときだけ、
      // この端末の内容（空ならプリセット）を初期投入。一度クラウドを見た端末は、空＝他端末で全削除として受け入れる
      localStorage.setItem("kondate_sidesCloudSeen", "1");
      const local = getSides();
      if (!sidesIsEmpty(local)) saveSides(local);
      else seedSidesPreset();
    } else {
      localStorage.setItem("kondate_sidesCloudSeen", "1");
      _sidesCache = normalizeSides(raw);
      localStorage.setItem(SIDES_KEY, JSON.stringify(_sidesCache));
    }
    // 編集中は上書きしない（フォーカス・入力途中を守る）
    if (activeTab === "calendar" && !sidesEditMode) renderSidesGuide();
    markSheetDataLoaded("sides");
  }, () => markSheetDataLoaded("sides"));

  // 2週間シート listeners（Claude Code のスキルからも書き込まれる）
  kondateDb.ref(FIREBASE_PATHS.sheetCurrent).on("value", (snap) => {
    _sheetCache = normalizeSheet(snap.val()) || false;
    localStorage.setItem(SHEET_KEY, JSON.stringify(_sheetCache || null));
    renderSheet();
    markSheetDataLoaded("current");
  }, () => markSheetDataLoaded("current"));
  kondateDb.ref(FIREBASE_PATHS.sheetHistory).on("value", (snap) => {
    const val = snap.val();
    _sheetHistoryCache = val && typeof val === "object" ? val : {};
    localStorage.setItem(SHEET_HISTORY_KEY, JSON.stringify(_sheetHistoryCache));
  });
  kondateDb.ref(FIREBASE_PATHS.sheetSettings).on("value", (snap) => {
    const val = snap.val();
    _sheetSettingsCache = val && typeof val === "object" ? val : {};
    localStorage.setItem(SHEET_SETTINGS_KEY, JSON.stringify(_sheetSettingsCache));
    renderSheet();
  });
}

function migrateKondateToFirebase() {
  if (!kondateDb) return;
  if (localStorage.getItem("kondate_firebaseMigrated")) return;

  const migrations = [
    { key: STORAGE_KEY, path: FIREBASE_PATHS.menus },
    { key: MENU_LIST_KEY, path: FIREBASE_PATHS.menuList },
    { key: STOCK_KEY, path: FIREBASE_PATHS.stock },
    { key: MEMO_KEY, path: FIREBASE_PATHS.memo },
    { key: CUSTOM_TAGS_KEY, path: FIREBASE_PATHS.customTags },
    { key: EVENTS_KEY, path: FIREBASE_PATHS.events },
    { key: TAG_ORDER_KEY, path: FIREBASE_PATHS.tagOrder },
    { key: WEEKDAY_TYPES_KEY, path: FIREBASE_PATHS.weekdayTypes },
  ];

  const promises = [];

  migrations.forEach(({ key, path, isString }) => {
    try {
      const raw = isString ? localStorage.getItem(key) : JSON.parse(localStorage.getItem(key));
      const hasData = isString
        ? (raw && raw.trim().length > 0)
        : (raw && (Array.isArray(raw) ? raw.length > 0 : Object.keys(raw).length > 0));

      if (hasData) {
        const p = kondateDb.ref(path).once("value").then((snap) => {
          if (!snap.exists()) {
            return kondateDb.ref(path).set(raw);
          }
        });
        promises.push(p);
      }
    } catch (e) { /* skip */ }
  });

  if (promises.length > 0) {
    Promise.all(promises).then(() => {
      localStorage.setItem("kondate_firebaseMigrated", "1");
    }).catch((err) => {
      console.error("Kondate migration failed:", err.message || err);
    });
  } else {
    localStorage.setItem("kondate_firebaseMigrated", "1");
  }
}

function migrateTagRename() {
  if (localStorage.getItem("kondate_tagMigrated_v1")) return;
  const list = getMenuList();
  let changed = false;
  list.forEach((m) => {
    if (m.tags) {
      const idx = m.tags.indexOf("いつものメニュー");
      if (idx !== -1) {
        m.tags[idx] = "いつもの";
        changed = true;
      }
    }
  });
  if (changed) {
    saveMenuList(list);
  }
  localStorage.setItem("kondate_tagMigrated_v1", "1");
}

// ===== Init =====
function init() {
  // Firebase上書き前にlocalStorageのカレンダーデータを保存（マイグレーション用）
  try { _localMenusSnapshot = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { _localMenusSnapshot = {}; }

  const now = new Date();
  currentYear = now.getFullYear();
  currentMonth = now.getMonth();

  renderCalendar();
  loadCalendarMemo();
  renderPinnedStock();
  renderCalendarExpiryAlerts();
  renderSidesGuide();
  renderWeekdayTypes();
  setupSwipe();
  setupKeyboard();
  setupServiceWorker();

  // 副菜早見表
  const sidesEditToggle = $("sidesEditToggle");
  if (sidesEditToggle) sidesEditToggle.addEventListener("click", toggleSidesEdit);
  const sidesRefToggle = $("sidesRefToggle");
  if (sidesRefToggle) {
    sidesRefToggle.addEventListener("click", () => {
      const refBody = $("sidesRefBody");
      const arrow = sidesRefToggle.querySelector(".toggle-arrow");
      const willOpen = refBody.hidden;
      if (willOpen) renderSidesRef();
      refBody.hidden = !willOpen;
      if (arrow) arrow.classList.toggle("toggle-arrow--open", willOpen);
    });
  }

  // Calendar memo
  calendarMemoToggle.addEventListener("click", toggleCalendarMemo);
  MEMO_ELS.forEach(el => {
    el.addEventListener("input", () => { saveCalendarMemo(); autoResizeMemoInput(el); });
  });
  memoPickBtn.addEventListener("click", startMemoPickMode);

  // 曜日ごとの調理タイプ
  document.querySelectorAll(".weekday-type").forEach((el) => {
    el.addEventListener("input", saveWeekdayTypes);
    el.addEventListener("blur", () => { el.value = el.value.trim(); saveWeekdayTypes(); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) el.blur(); });
  });

  // Calendar navigation
  prevMonthBtn.addEventListener("click", () => goMonth(-1));
  nextMonthBtn.addEventListener("click", () => goMonth(1));
  todayBtn.addEventListener("click", goToday);
  $("printBtn").addEventListener("click", openPrintModal);
  $("printRunBtn").addEventListener("click", runPrint);
  $("printCancelBtn").addEventListener("click", closePrintModal);
  $("printModal").addEventListener("click", (e) => {
    if (e.target === $("printModal")) closePrintModal();
  });
  // Calendar modal
  menuSaveBtn.addEventListener("click", saveMenu);
  menuCopyNextBtn.addEventListener("click", copyToNextDay);
  menuDeleteBtn.addEventListener("click", deleteMenu);
  menuCancelBtn.addEventListener("click", closeMenuModal);
  addEntryBtn.addEventListener("click", addMenuEntry);
  menuModal.addEventListener("click", (e) => {
    if (e.target === menuModal) document.activeElement?.blur();
  });

  // Tab navigation
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  const savedTab = localStorage.getItem("kondate_active_tab");
  if (savedTab && ["calendar", "menulist", "stock"].includes(savedTab)) {
    switchTab(savedTab);
  }

  // Menu list tab
  addMenuBtn.addEventListener("click", () => openMenuEditModal());
  menulistSearch.addEventListener("input", () => {
    menuListSearchQuery = menulistSearch.value;
    renderMenuList();
  });
  menulistSearch.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      menuListSearchQuery = menulistSearch.value;
      renderMenuList();
    }
  });
  $("menulistSearchBtn").addEventListener("click", () => {
    menuListSearchQuery = menulistSearch.value;
    renderMenuList();
  });

  // Menu edit modal
  menuEditSaveBtn.addEventListener("click", saveMenuListItem);
  menuEditCancelBtn.addEventListener("click", closeMenuEditModal);
  $("menuEditDeleteBtn").addEventListener("click", () => {
    if (!editingMenuId) return;
    const item = getMenuList().find((m) => m.id === editingMenuId);
    if (item && confirm(`「${item.name}」を削除しますか？`)) {
      deleteMenuItem(editingMenuId);
      closeMenuEditModal();
      renderMenuList();
      showToast("削除しました");
    }
  });
  menuEditModal.addEventListener("click", (e) => {
    if (e.target === menuEditModal) document.activeElement?.blur();
  });

  // Tag edit modal
  $("tagEditCloseBtn").addEventListener("click", () => {
    closeTagEditModal();
    renderMenuList();
  });
  $("tagEditAddBtn").addEventListener("click", addTagFromEditModal);
  $("tagEditInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addTagFromEditModal(); }
  });
  $("tagEditModal").addEventListener("click", (e) => {
    if (e.target === $("tagEditModal")) {
      closeTagEditModal();
      renderMenuList();
    }
  });

  // Stock tab - alerts toggle
  $("stockAlertsToggle").addEventListener("click", () => {
    const body = $("stockAlertsBody");
    const arrow = $("stockAlertsArrow");
    const isOpen = !body.hidden;
    body.hidden = isOpen;
    arrow.textContent = isOpen ? "▶" : "▼";
    arrow.classList.toggle("stock-alerts-arrow--open", !isOpen);
  });

  addStockBtn.addEventListener("click", () => openStockEditModal());
  stockSearch.addEventListener("input", () => {
    stockSearchQuery = stockSearch.value;
    renderStock();
  });
  const commitStockSearch = () => {
    stockSearchQuery = stockSearch.value;
    renderStock();
    stockSearch.blur();
  };
  stockSearch.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      commitStockSearch();
    }
  });
  $("stockSearchBtn").addEventListener("click", commitStockSearch);
  document.querySelectorAll(".stock-cat-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchStockCategory(btn.dataset.cat));
    btn.classList.toggle("stock-cat-btn--active", btn.dataset.cat === stockCategory);
  });

  // Stock edit modal
  stockEditSaveBtn.addEventListener("click", saveStockEditItem);
  stockEditDeleteBtn.addEventListener("click", deleteStockEditItem);
  stockEditCancelBtn.addEventListener("click", closeStockEditModal);
  stockEditCategory.addEventListener("change", updateStockSubCatOptions);

  // ピン止めトグル
  $("stockEditPinBtn").addEventListener("click", function () {
    this._pinned = !this._pinned;
    if (this._pinned) {
      this.classList.add("stock-edit-pin-btn--active");
      $("stockEditPinLabel").textContent = "献立に表示中";
    } else {
      this.classList.remove("stock-edit-pin-btn--active");
      $("stockEditPinLabel").textContent = "献立に表示する";
    }
  });

  // Qty +/- buttons
  $("stockQtyMinus").addEventListener("click", () => {
    const cur = parseInt(stockEditQty.value); stockEditQty.value = Math.max(0, (isNaN(cur) ? 1 : cur) - 1);
  });
  $("stockQtyPlus").addEventListener("click", () => {
    stockEditQty.value = Math.min(999, (parseInt(stockEditQty.value) || 0) + 1);
  });
  $("stockSpareQtyMinus").addEventListener("click", () => {
    stockEditSpareQty.value = Math.max(0, (parseInt(stockEditSpareQty.value) || 0) - 1);
  });
  $("stockSpareQtyPlus").addEventListener("click", () => {
    stockEditSpareQty.value = Math.min(999, (parseInt(stockEditSpareQty.value) || 0) + 1);
  });

  // Migrate tag rename: いつものメニュー → いつもの
  migrateTagRename();

  // Stock swipe navigation
  setupStockSwipe();

  // Scroll-to-top button
  setupScrollTopBtn();

  // 2週間シート
  setupSheet();

  // Firebase sync
  setupKondateSync();

  maybeAutoPrint();
}

// ===== 印刷オプション =====
// v3: ぱぱっと・らくちんを献立メモ欄に移したので、既定を「シート＋献立メモ＋副菜早見表」に
const PRINT_OPTS_KEY = "kondate_print_opts_v3";
const PRINT_OPT_DEFAULTS = { sheet: true, calendar: false, memo: true, pinned: false, expiry: false, sides: true };

function getPrintOpts() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRINT_OPTS_KEY));
    if (raw && typeof raw === "object") return { ...PRINT_OPT_DEFAULTS, ...raw };
  } catch {}
  return { ...PRINT_OPT_DEFAULTS };
}

function openPrintModal() {
  const opts = getPrintOpts();
  document.querySelectorAll('#printModal input[data-print]').forEach((cb) => {
    cb.checked = !!opts[cb.dataset.print];
  });
  $("printModal").classList.add("is-open");
  modalPushState();
}

function closePrintModal() {
  $("printModal").classList.remove("is-open");
  modalCloseWithBack();
}

function applyPrintOptClasses(opts) {
  const body = document.body;
  // opts が false のものは印刷から除外（body クラスで @media print が消す）
  body.classList.toggle("print-no-sheet", !opts.sheet);
  body.classList.toggle("print-no-calendar", !opts.calendar);
  body.classList.toggle("print-no-memo", !opts.memo);
  body.classList.toggle("print-no-pinned", !opts.pinned);
  body.classList.toggle("print-no-expiry", !opts.expiry);
  body.classList.toggle("print-no-sides", !opts.sides);
}

// style.css 内の @media print { ... } の中身だけを取り出す（波括弧の対応で切り出し）
function extractPrintCss(css) {
  const idx = css.indexOf("@media print");
  if (idx === -1) return null;
  const open = css.indexOf("{", idx);
  if (open === -1) return null;
  let depth = 1;
  let i = open + 1;
  for (; i < css.length && depth > 0; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") depth--;
  }
  return css.slice(open + 1, i - 1);
}

// iframe 内の画像読み込み完了を待つ（タイムアウト付き）
function waitIframeReady(iframe, timeoutMs) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    const doc = iframe.contentDocument;
    const imgs = Array.from((doc && doc.images) || []);
    const waits = imgs.map((img) =>
      img.complete ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = r; })
    );
    // Webフォント適用後に測る（フォント差で高さがずれるのを防ぐ）
    if (doc && doc.fonts && doc.fonts.ready) waits.push(doc.fonts.ready.catch(() => {}));
    Promise.all(waits).then(() => {
      clearTimeout(timer);
      requestAnimationFrame(() => requestAnimationFrame(finish));
    });
  });
}

// 印刷内容が1ページに収まるよう、はみ出す月だけ --print-zoom を下げる。
// 通常（内容が少ない月）は等倍のまま＝読みやすさ優先。測定に失敗したら等倍。
async function fitPrintToOnePage() {
  const root = document.documentElement;
  root.style.setProperty("--print-zoom", "1");
  try {
    const PX_PER_MM = 96 / 25.4;
    // @page size: A4 portrait; margin: 8mm 6mm → 印刷可能領域
    const pageH = (297 - 16) * PX_PER_MM; // ≈ 1062px
    const pageW = (210 - 12) * PX_PER_MM; // ≈ 748px

    const link = document.querySelector('link[rel="stylesheet"]');
    if (!link) return;
    const cssText = await fetch(link.href).then((r) => r.text());
    const printCss = extractPrintCss(cssText);
    if (!printCss) return;

    // 印刷対象（ヘッダー＋カレンダータブ）だけを複製して、印刷CSSを等倍で適用し実寸を測る
    const header = document.querySelector(".site-header");
    const tab = document.getElementById("tabCalendar");
    const printableHtml = (header ? header.outerHTML : "") + (tab ? tab.outerHTML : "");

    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText =
      `position:fixed;left:-10000px;top:0;width:${pageW}px;height:${Math.ceil(pageH)}px;border:0;visibility:hidden;`;
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    // 実際の印刷レイアウト＝「基本CSS＋レスポンシブ＋@media print の上書き」。
    // iframe は screen メディアなので、フルCSS（基本・レスポンシブが効く）に加えて
    // @media print の中身を通常ルールとして後ろに足し、印刷時の上書きを再現する。
    doc.open();
    doc.write(
      `<!doctype html><html><head><base href="${location.href}">` +
        `<style>${cssText}\n${printCss}\nhtml,body{zoom:1 !important}body{margin:0;width:${pageW}px}</style>` +
        `</head><body class="${document.body.className}">${printableHtml}</body></html>`
    );
    doc.close();

    await waitIframeReady(iframe, 600);
    const contentH = doc.body ? doc.body.scrollHeight : 0;
    document.body.removeChild(iframe);

    // iframe の高さ（ceil(pageH)）未満の内容でも scrollHeight はその高さになるので、それを超えたときだけ縮小
    if (contentH > Math.ceil(pageH) + 1) {
      // 実印刷とiframe測定の誤差を吸収する3%の安全マージン付きで縮小率を決定（下限 0.6）
      const zoom = Math.max(0.6, Math.floor((pageH / contentH) * 0.97 * 1000) / 1000);
      root.style.setProperty("--print-zoom", String(zoom));
    }
  } catch (e) {
    root.style.setProperty("--print-zoom", "1"); // 失敗時は等倍（読みやすさ優先）
  }
}

async function runPrint() {
  const opts = {};
  document.querySelectorAll('#printModal input[data-print]').forEach((cb) => {
    opts[cb.dataset.print] = cb.checked;
  });
  localStorage.setItem(PRINT_OPTS_KEY, JSON.stringify(opts));
  closePrintModal();
  await printWithOpts(opts);
}

async function printWithOpts(opts) {
  applyPrintOptClasses(opts);
  if (opts.sheet) renderSheet();

  // 印刷時は最新の副菜早見表（読み取り表示）を描画しておく
  if (opts.sides) {
    sidesEditMode = false;
    renderSidesGuide();
  }

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const h = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  $("printFooter").textContent = `印刷日: ${y}/${m}/${d} ${h}:${mi}`;

  // 内容量に応じて縮小率を決めてから印刷ダイアログを開く
  await fitPrintToOnePage();
  setTimeout(() => window.print(), 150);
}

// ===== ?print=sheet で開いたら自動で印刷（Claude Code の「献立の印刷」から使う） =====
const _sheetDataLoaded = { current: false, sides: false };
let _autoPrintResolve = null;

function markSheetDataLoaded(key) {
  _sheetDataLoaded[key] = true;
  if (_autoPrintResolve && _sheetDataLoaded.current && _sheetDataLoaded.sides) {
    const resolve = _autoPrintResolve;
    _autoPrintResolve = null;
    resolve();
  }
}

async function maybeAutoPrint() {
  const params = new URLSearchParams(location.search);
  if (params.get("print") !== "sheet") return;
  // 再読み込みで再印刷しないよう、URL から印刷用パラメータだけ外す
  const rest = new URLSearchParams(location.search);
  rest.delete("print");
  rest.delete("sides");
  const qs = rest.toString();
  history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
  switchTab("calendar");
  // クラウドの最新シート・副菜早見表が届くのを待つ（最大6秒）
  await new Promise((resolve) => {
    if (_sheetDataLoaded.current && _sheetDataLoaded.sides) return resolve();
    _autoPrintResolve = resolve;
    setTimeout(resolve, 6000);
  });
  if (!getSheet()) {
    showToast("印刷するシートがまだありません");
    return;
  }
  await printWithOpts({ ...PRINT_OPT_DEFAULTS, sides: params.get("sides") !== "0" });
}

function migrateCalendarToMenuList() {
  const list = getMenuList();
  if (list.length > 0) return;

  // Firebase上書き前のスナップショット優先、なければ現在のキャッシュ/localStorage
  const menus = Object.keys(_localMenusSnapshot || {}).length > 0
    ? _localMenusSnapshot
    : getMenus();
  const counts = {};
  Object.values(menus).forEach((m) => {
    const items = Array.isArray(m) ? m : [m];
    items.forEach((item) => {
      const key = item.trim();
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
  });

  if (Object.keys(counts).length === 0) return;

  const newList = Object.entries(counts).map(([name, count]) => ({
    id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    name,
    tags: [],
    usageCount: count,
  }));
  saveMenuList(newList);
}

// ===== Stock Swipe Navigation =====
function setupStockSwipe() {
  const area = $("stockSwipeArea");
  if (!area) return;
  const catOrder = ["fridge", "freezer", "pantry"];
  let startX = 0;
  let startY = 0;
  let tracking = false;

  area.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;
    tracking = true;
  }, { passive: true });

  area.addEventListener("touchmove", (e) => {
    // let browser handle vertical scroll
  }, { passive: true });

  area.addEventListener("touchend", (e) => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    // Only trigger if horizontal swipe is dominant and > 50px
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    const idx = catOrder.indexOf(stockCategory);
    if (dx < 0 && idx < catOrder.length - 1) {
      switchStockCategory(catOrder[idx + 1]);
    } else if (dx > 0 && idx > 0) {
      switchStockCategory(catOrder[idx - 1]);
    }
  }, { passive: true });
}

// ===== Service Worker（オフライン起動） =====
async function setupServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./sw.js");
  } catch (e) {
    console.warn("SW registration failed:", e);
  }
}

// ===== Scroll to Top Button =====
function setupScrollTopBtn() {
  const btn = $("scrollTopBtn");
  if (!btn) return;
  window.addEventListener("scroll", () => {
    btn.classList.toggle("scroll-top-btn--visible", window.scrollY > 300);
  }, { passive: true });
  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

document.addEventListener("DOMContentLoaded", init);
