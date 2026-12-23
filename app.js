// ==========================================
// 定数・ストレージキー
// ==========================================
const STORAGE_KEYS = {
  ITEMS: "food_expiry_items_v3",
  SETTINGS: "food_expiry_settings_openrouter_v1",
  USERS: "food_expiry_share_users_v1",
  ACTIVE_USER: "food_expiry_active_user_v1",
  NOTIFY_LOG: "food_expiry_notify_log_v1"
};

const SAFETY_MARGIN_DAYS = -1; // 安全マージン -1日固定
const FREEZE_EXTENSION_DAYS = 21; // 凍結スイッチON時の延長日数
const NOTIFY_THRESHOLD_DAYS = 3; // 期限3日前通知
const DEFAULT_OPENROUTER_MODEL = "google/gemini-3.8-flash"; // 料理提案用（テキスト）
const DEFAULT_OPENROUTER_VISION_MODEL = "google/gemini-3.8-flash"; // レシート解析用（画像直接送信）
const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";

const USER_COLORS = [
  "#1f6feb",
  "#18794e",
  "#c76a00",
  "#9b36b5",
  "#d93025",
  "#0b6bcb",
  "#00897b",
  "#6d4c41"
];

const USER_MARKS = ["●", "▲", "■", "◆", "★", "▼", "◈", "❖"];

const DEFAULT_SHELF_RULES = [
  { keywords: ["ひき肉", "ミンチ", "刺身", "生魚", "海鮮"], days: 2 },
  { keywords: ["鶏", "とり", "ﾄﾘ", "豚", "ぶた", "ﾌﾞﾀ", "牛", "ぎゅう", "ｷﾞｭｳ", "肉", "魚", "鮭", "さば", "鯖"], days: 3 },
  { keywords: ["もやし", "カット野菜", "サラダ", "レタス", "ほうれん草", "小松菜", "ｺﾏﾂﾅ", "豆腐", "とうふ"], days: 4 },
  { keywords: ["牛乳", "ﾐﾙｸ", "ｷﾞｭｳﾆｭｳ", "パン", "食パン", "ヨーグルト", "ちくわ", "ハム", "ベーコン"], days: 6 },
  { keywords: ["卵", "たまご", "ﾀﾏｺﾞ", "納豆", "なっとう", "キャベツ", "白菜", "にんじん", "玉ねぎ", "じゃがいも", "りんご", "バナナ"], days: 10 },
  { keywords: ["冷凍", "ﾚｲﾄｳ", "アイス"], days: 30 },
  { keywords: ["缶詰", "レトルト", "パスタ", "乾麺", "米", "調味料", "醤油", "みそ"], days: 180 }
];

const RECIPE_TEMPLATES = [
  {
    name: "具だくさん味噌汁・スープ",
    reason: "野菜・豆腐・肉類をまとめて汁物で消費",
    keys: ["豆腐", "ねぎ", "小松菜", "キャベツ", "白菜", "にんじん", "玉ねぎ", "豚", "鶏", "きのこ"]
  },
  {
    name: "フライパンで炒め合わせ",
    reason: "短時間で複数食材を一気に火入れ",
    keys: ["鶏", "豚", "牛", "キャベツ", "もやし", "ピーマン", "にんじん", "ニラ", "卵"]
  },
  {
    name: "和風あんかけ・煮込み",
    reason: "残りがちな食材をトロみでまとめる",
    keys: ["大根", "にんじん", "鶏", "さば", "豆腐", "しいたけ", "白菜"]
  },
  {
    name: "トースト・オムレツ系",
    reason: "卵・乳製品・パン・野菜を朝昼で消費",
    keys: ["卵", "牛乳", "チーズ", "ハム", "ベーコン", "トマト", "ほうれん草", "パン"]
  }
];

// ==========================================
// 状態管理
// ==========================================
let items = loadItems();
let settings = loadSettings();
let shareUsers = loadShareUsers();
let activeUserId = loadActiveUserId(shareUsers);
let shareViewFilter = "all"; // "all" = 全員（期限順） | ユーザーID = 一人ひとり表示

let currentMode = "personal"; // "personal" | "sharehouse"

let uploadedReceiptBase64 = null;
let uploadedReceiptMime = "image/jpeg";
let draftReviewItems = [];

let currentRecipeCandidates = [];
let selectedRecipeIndex = 0;
let batchSelectedIds = new Set();
let isGeneratingRecipes = false;

// ==========================================
// DOM要素
// ==========================================
const modeBtns = document.querySelectorAll(".mode-btn");

const userBar = document.getElementById("userBar");
const userChips = document.getElementById("userChips");
const newUserNameInput = document.getElementById("newUserNameInput");
const addUserBtn = document.getElementById("addUserBtn");
const editUserBtn = document.getElementById("editUserBtn");
const deleteUserBtn = document.getElementById("deleteUserBtn");

const enableNotifyBtn = document.getElementById("enableNotifyBtn");
const testNotifyBtn = document.getElementById("testNotifyBtn");
const alertBanner = document.getElementById("alertBanner");
const alertTitle = document.getElementById("alertTitle");
const alertBody = document.getElementById("alertBody");

const toggleSettingsBtn = document.getElementById("toggleSettingsBtn");
const settingsPanel = document.getElementById("settingsPanel");
const apiKeyInput = document.getElementById("apiKeyInput");
const modelIdInput = document.getElementById("modelIdInput");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const clearApiKeyBtn = document.getElementById("clearApiKeyBtn");
const engineBadge = document.getElementById("engineBadge");

const receiptFileInput = document.getElementById("receiptFileInput");
const receiptPreview = document.getElementById("receiptPreview");
const analyzeReceiptBtn = document.getElementById("analyzeReceiptBtn");
const openManualBtn = document.getElementById("openManualBtn");
const scanStatus = document.getElementById("scanStatus");

const reviewSection = document.getElementById("reviewSection");
const detectedPurchaseDate = document.getElementById("detectedPurchaseDate");
const reviewList = document.getElementById("reviewList");
const registerAllBtn = document.getElementById("registerAllBtn");

const manualForm = document.getElementById("manualForm");
const manualName = document.getElementById("manualName");
const manualPurchaseDate = document.getElementById("manualPurchaseDate");
const manualShelfDays = document.getElementById("manualShelfDays");
const cancelManualBtn = document.getElementById("cancelManualBtn");

const recipeTitle = document.getElementById("recipeTitle");
const recipeScope = document.getElementById("recipeScope");
const refreshRecipeBtn = document.getElementById("refreshRecipeBtn");
const recipeSuggestions = document.getElementById("recipeSuggestions");
const batchConsumeBox = document.getElementById("batchConsumeBox");
const batchCheckList = document.getElementById("batchCheckList");
const batchConsumeBtn = document.getElementById("batchConsumeBtn");

const inventoryTitle = document.getElementById("inventoryTitle");
const summaryPills = document.getElementById("summaryPills");
const inventoryList = document.getElementById("inventoryList");
const emptyMessage = document.getElementById("emptyMessage");

// ==========================================
// 日付・計算ユーティリティ
// ==========================================
function todayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + Number(days || 0));
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function diffDaysFromToday(targetDateStr) {
  const [ty, tm, td] = todayStr().split("-").map(Number);
  const [ey, em, ed] = targetDateStr.split("-").map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const expUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((expUtc - todayUtc) / 86400000);
}

function computeExpiryDate(purchaseDate, shelfDays, isFrozen = false) {
  const baseDays = Math.max(1, Number(shelfDays) || 3);
  const freezeBonus = isFrozen ? FREEZE_EXTENSION_DAYS : 0;
  const totalOffset = Math.max(0, baseDays + SAFETY_MARGIN_DAYS + freezeBonus);
  return addDays(purchaseDate || todayStr(), totalOffset);
}

function estimateShelfDaysByName(foodName) {
  const normalized = String(foodName || "").trim();
  for (const rule of DEFAULT_SHELF_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.days;
    }
  }
  return 5;
}

// ==========================================
// 永続化・模擬ユーザー管理
// ==========================================
function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ITEMS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(items));
}

function normalizeModelId(rawModel) {
  const trimmed = String(rawModel || "").trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) {
    return DEFAULT_OPENROUTER_MODEL;
  }
  return trimmed;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      apiKey: String(parsed.apiKey || "").trim(),
      modelId: normalizeModelId(parsed.modelId)
    };
  } catch {
    return { apiKey: "", modelId: DEFAULT_OPENROUTER_MODEL };
  }
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
}

function buildOpenRouterHeaders(apiKey) {
  const referer = typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : "https://localhost";
  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${apiKey}`,
    "HTTP-Referer": referer,
    "X-Title": "Food Expiry PWA"
  };
}

function pickNextUserAppearance(existingUsers) {
  const usedColors = new Set(existingUsers.map((u) => u.color));
  const usedMarks = new Set(existingUsers.map((u) => u.mark));
  const color = USER_COLORS.find((c) => !usedColors.has(c)) || USER_COLORS[existingUsers.length % USER_COLORS.length];
  const mark = USER_MARKS.find((m) => !usedMarks.has(m)) || USER_MARKS[existingUsers.length % USER_MARKS.length];
  return { color, mark };
}

function loadShareUsers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((u, idx) => ({
        id: String(u.id || `u_${idx}`),
        name: String(u.name || `メンバー${idx + 1}`),
        color: u.color || USER_COLORS[idx % USER_COLORS.length],
        mark: u.mark || USER_MARKS[idx % USER_MARKS.length]
      }));
    }
  } catch {
    // ignore
  }
  const defaults = [
    { id: "u_tanaka", name: "田中", color: USER_COLORS[0], mark: USER_MARKS[0] },
    { id: "u_suzuki", name: "鈴木", color: USER_COLORS[1], mark: USER_MARKS[1] }
  ];
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(defaults));
  return defaults;
}

function saveShareUsers() {
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(shareUsers));
}

function loadActiveUserId(users) {
  const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER);
  if (saved && users.some((u) => u.id === saved)) return saved;
  return users[0]?.id || "u_tanaka";
}

function saveActiveUserId() {
  localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, activeUserId);
}

function getActiveUser() {
  return shareUsers.find((u) => u.id === activeUserId) || shareUsers[0] || null;
}

function getUserById(userId) {
  return shareUsers.find((u) => u.id === userId) || null;
}

function getCurrentOwnerId() {
  if (currentMode !== "sharehouse") return "personal";
  if (shareViewFilter !== "all" && getUserById(shareViewFilter)) {
    return shareViewFilter;
  }
  return getActiveUser()?.id || shareUsers[0]?.id || "u_tanaka";
}

function getScopedInventory() {
  if (currentMode === "personal") {
    return items
      .filter((item) => item.mode === "personal" && (item.ownerId || "personal") === "personal")
      .map((item) => {
        const expiryDate = computeExpiryDate(item.purchaseDate, item.shelfDays, item.isFrozen);
        const remainingDays = diffDaysFromToday(expiryDate);
        return { ...item, expiryDate, remainingDays };
      })
      .sort((a, b) => a.remainingDays - b.remainingDays);
  }

  const fallbackOwnerId = shareUsers[0]?.id || "u_tanaka";
  return items
    .filter((item) => {
      if (item.mode !== "sharehouse") return false;
      const normalizedOwner = getUserById(item.ownerId) ? item.ownerId : fallbackOwnerId;
      if (shareViewFilter === "all") return true;
      return normalizedOwner === shareViewFilter;
    })
    .map((item) => {
      const normalizedOwner = getUserById(item.ownerId) ? item.ownerId : fallbackOwnerId;
      const expiryDate = computeExpiryDate(item.purchaseDate, item.shelfDays, item.isFrozen);
      const remainingDays = diffDaysFromToday(expiryDate);
      return { ...item, ownerId: normalizedOwner, expiryDate, remainingDays };
    })
    .sort((a, b) => a.remainingDays - b.remainingDays);
}

// ==========================================
// 通知（3日前アラート＋Web Notifications）
// ==========================================
function updateNotifyButtonLabel() {
  if (!("Notification" in window)) {
    enableNotifyBtn.textContent = "通知非対応";
    return;
  }
  if (Notification.permission === "granted") {
    enableNotifyBtn.textContent = "通知ON";
  } else if (Notification.permission === "denied") {
    enableNotifyBtn.textContent = "通知拒否";
  } else {
    enableNotifyBtn.textContent = "通知許可";
  }
}

function evaluateAndNotifyThreeDaysBefore(scopedItems, forceBrowserNotify = false) {
  const targets = scopedItems.filter((it) => it.remainingDays <= NOTIFY_THRESHOLD_DAYS);

  if (targets.length === 0) {
    alertBanner.classList.add("hidden");
    return;
  }

  const hasExpiredOrToday = targets.some((it) => it.remainingDays <= 0);
  alertBanner.classList.remove("hidden");
  alertBanner.classList.toggle("urgent", hasExpiredOrToday);

  const scopeLabel = currentMode === "sharehouse"
    ? (shareViewFilter === "all"
      ? "シェアハウス全員の在庫"
      : `${getUserById(shareViewFilter)?.name || "ユーザー"}さんの在庫`)
    : "個人の在庫";

  const previewNames = targets
    .slice(0, 3)
    .map((t) => {
      const ownerPrefix = currentMode === "sharehouse" && shareViewFilter === "all"
        ? `[${getUserById(t.ownerId)?.name || "未割当"}] `
        : "";
      return `${ownerPrefix}${t.name}(${t.remainingDays <= 0 ? "本日/超過" : `あと${t.remainingDays}日`})`;
    })
    .join("、");
  alertTitle.textContent = `${scopeLabel}：期限3日以内の食品が${targets.length}件`;
  alertBody.textContent = `${previewNames}${targets.length > 3 ? " ほか" : ""} — まとめて消費レシピを確認しましょう。`;

  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const logKey = `${todayStr()}_${currentMode}_${shareViewFilter}`;
  const lastLog = localStorage.getItem(STORAGE_KEYS.NOTIFY_LOG);
  if (!forceBrowserNotify && lastLog === logKey) return;

  try {
    new Notification("消費期限3日前のお知らせ", {
      body: `${scopeLabel}：${previewNames}`
    });
    localStorage.setItem(STORAGE_KEYS.NOTIFY_LOG, logKey);
  } catch {
    // 端末制限時はバナー表示のみで継続
  }
}

// ==========================================
// 料理提案（OpenRouter 優先＋ローカルフォールバック）＆一括消費
// ==========================================
function buildFallbackRecipeCandidates(scopedItems) {
  if (scopedItems.length === 0) return [];

  const urgentItems = scopedItems.slice(0, 6);
  const scored = RECIPE_TEMPLATES.map((tpl) => {
    const matched = urgentItems.filter((it) =>
      tpl.keys.some((k) => it.name.includes(k))
    );
    return {
      name: tpl.name,
      reason: tpl.reason,
      matchedIds: matched.map((m) => m.id),
      matchedNames: matched.map((m) => m.name),
      score: matched.length,
      source: "ローカル提案"
    };
  }).sort((a, b) => b.score - a.score);

  const top = scored.filter((s) => s.score > 0).slice(0, 3);
  if (top.length === 0) {
    top.push({
      name: "期限優先の使い切り炒め・スープ",
      reason: "期限が近い食材から順に消費",
      matchedIds: urgentItems.slice(0, 2).map((i) => i.id),
      matchedNames: urgentItems.slice(0, 2).map((i) => i.name),
      score: urgentItems.length,
      source: "ローカル提案"
    });
  }
  return top;
}

async function generateRecipesWithOpenRouter(scopedItems) {
  const apiKey = (settings.apiKey || "").trim();
  if (!apiKey) throw new Error("APIキーが未設定です");
  const modelId = normalizeModelId(settings.modelId);

  const urgentItems = scopedItems.slice(0, 8);
  const itemLines = urgentItems
    .map((it) => `- ${it.name}（残り${it.remainingDays}日）`)
    .join("\n");

  const prompt = `
以下の在庫食材（特に残り日数が少ないもの）を組み合わせて、家庭で簡単に作れる料理を3品提案してください。
条件:
・各料理で「使用食材」は下記のリストにある正確な名前をそのまま使い、可能な限り複数食材を一括消費できるようにする。
・reasonは20〜40文字程度で簡潔な作り方やポイントを書く。

在庫リスト:
${itemLines}

JSONのみを返してください:
{"recipes":[{"name":"料理名","ingredients":["食材名1","食材名2"],"reason":"簡単なポイント"}]}
`.trim();

  const response = await fetch(OPENROUTER_CHAT_URL, {
    method: "POST",
    headers: buildOpenRouterHeaders(apiKey),
    body: JSON.stringify({
      model: modelId,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4
    })
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`OpenRouterエラー (${response.status}): ${errBody.slice(0, 120)}`);
  }

  const data = await response.json();
  const rawContent = data.choices?.[0]?.message?.content;
  const rawText = Array.isArray(rawContent)
    ? rawContent.map((part) => part.text || "").join("")
    : String(rawContent || "");

  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("JSONの抽出に失敗しました");

  const parsed = JSON.parse(jsonMatch[0]);
  const list = Array.isArray(parsed.recipes) ? parsed.recipes : [];

  return list
    .filter((r) => r && r.name)
    .slice(0, 3)
    .map((r) => {
      const ingNames = Array.isArray(r.ingredients)
        ? r.ingredients.map((s) => String(s).trim()).filter(Boolean)
        : [];
      const matched = urgentItems.filter((it) =>
        ingNames.some((ing) => it.name.includes(ing) || ing.includes(it.name))
      );
      return {
        name: String(r.name).trim(),
        reason: String(r.reason || "期限が近い食材をまとめて活用").trim(),
        matchedIds: matched.map((m) => m.id),
        matchedNames: matched.length > 0 ? matched.map((m) => m.name) : ingNames,
        source: "AI提案"
      };
    });
}

async function requestAiRecipes(scopedItems) {
  if (scopedItems.length === 0 || isGeneratingRecipes) return;

  const hasApiKey = Boolean((settings.apiKey || "").trim());
  if (!hasApiKey) {
    currentRecipeCandidates = buildFallbackRecipeCandidates(scopedItems);
    selectedRecipeIndex = 0;
    batchSelectedIds = new Set(currentRecipeCandidates[0]?.matchedIds || []);
    renderRecipeSection(scopedItems);
    return;
  }

  isGeneratingRecipes = true;
  refreshRecipeBtn.disabled = true;
  recipeSuggestions.innerHTML = `<p class="recipe-item-meta">AI（OpenRouter）が期限の近い食材から料理を考えています...</p>`;

  try {
    const aiRecipes = await generateRecipesWithOpenRouter(scopedItems);
    if (aiRecipes.length > 0) {
      currentRecipeCandidates = aiRecipes;
      selectedRecipeIndex = 0;
      batchSelectedIds = new Set(aiRecipes[0].matchedIds || []);
    } else {
      currentRecipeCandidates = buildFallbackRecipeCandidates(scopedItems);
    }
  } catch (err) {
    console.warn("OpenRouter料理提案エラー:", err);
    currentRecipeCandidates = buildFallbackRecipeCandidates(scopedItems);
    batchSelectedIds = new Set(currentRecipeCandidates[0]?.matchedIds || []);
  } finally {
    isGeneratingRecipes = false;
    refreshRecipeBtn.disabled = false;
    renderRecipeSection(scopedItems);
  }
}

function renderRecipeSection(scopedItems) {
  const scopeText = currentMode === "sharehouse"
    ? (shareViewFilter === "all"
      ? "シェアハウス全員の在庫から期限が近い食品を選定"
      : `${getUserById(shareViewFilter)?.mark || "●"} ${getUserById(shareViewFilter)?.name || "ユーザー"}さんの在庫から選定`)
    : "個人の在庫から期限が近い食品を選定";
  recipeScope.textContent = scopeText;

  recipeSuggestions.innerHTML = "";

  if (scopedItems.length === 0) {
    recipeSuggestions.innerHTML = `<p class="recipe-item-meta">在庫が増えると、期限が近い食品を使った料理を提案します。</p>`;
    batchConsumeBox.classList.add("hidden");
    return;
  }

  if (currentRecipeCandidates.length === 0) {
    currentRecipeCandidates = buildFallbackRecipeCandidates(scopedItems);
  }

  if (selectedRecipeIndex >= currentRecipeCandidates.length) {
    selectedRecipeIndex = 0;
  }

  currentRecipeCandidates.forEach((cand, idx) => {
    const div = document.createElement("div");
    div.className = `recipe-item ${idx === selectedRecipeIndex ? "selected" : ""}`;
    const usedText = cand.matchedNames && cand.matchedNames.length > 0
      ? cand.matchedNames.join("、")
      : "期限順の食材";
    const sourceTag = cand.source === "AI提案" ? "✨ AI提案" : "ローカル提案";
    div.innerHTML = `
      <div class="recipe-item-title">${escapeHtml(cand.name)} <span style="font-size:0.72rem;font-weight:600;color:#5c6b77;">[${sourceTag}]</span></div>
      <div class="recipe-item-meta">対象: ${escapeHtml(usedText)}（${escapeHtml(cand.reason)}）</div>
    `;
    div.addEventListener("click", () => {
      selectedRecipeIndex = idx;
      batchSelectedIds = new Set(cand.matchedIds || []);
      renderRecipeSection(scopedItems);
    });
    recipeSuggestions.appendChild(div);
  });

  const activeCand = currentRecipeCandidates[selectedRecipeIndex];
  if (batchSelectedIds.size === 0 && activeCand?.matchedIds?.length > 0) {
    batchSelectedIds = new Set(activeCand.matchedIds);
  }

  renderBatchChecklist(scopedItems);
}

function renderBatchChecklist(scopedItems) {
  batchConsumeBox.classList.remove("hidden");
  batchCheckList.innerHTML = "";

  scopedItems.forEach((item) => {
    const label = document.createElement("label");
    label.className = "batch-chip";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = batchSelectedIds.has(item.id);
    cb.addEventListener("change", () => {
      if (cb.checked) batchSelectedIds.add(item.id);
      else batchSelectedIds.delete(item.id);
    });

    const ownerUser = currentMode === "sharehouse" ? getUserById(item.ownerId) : null;
    const ownerPrefix = ownerUser && shareViewFilter === "all" ? `${ownerUser.mark}${ownerUser.name}：` : "";

    const span = document.createElement("span");
    span.textContent = `${ownerPrefix}${item.name}（残${item.remainingDays}日）`;

    label.append(cb, span);
    batchCheckList.appendChild(label);
  });
}

// ==========================================
// 画像前処理・OpenRouter画像直接解析・OCRフォールバック
// ==========================================
function preprocessImageForUpload(dataUrl, maxWidth = 1080, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
      resolve({
        dataUrl: compressedDataUrl,
        base64: compressedDataUrl.split(",")[1] || null,
        mimeType: "image/jpeg"
      });
    };
    img.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
    img.src = dataUrl;
  });
}

async function analyzeReceiptWithOpenRouter(base64Image, mimeType) {
  const apiKey = (settings.apiKey || "").trim();
  if (!apiKey) throw new Error("APIキーが未設定です");
  const modelId = normalizeModelId(settings.modelId) || DEFAULT_OPENROUTER_VISION_MODEL;

  const prompt = `
このレシート画像から購入された「食品」の商品名一覧と、レシート記載の購入日（YYYY-MM-DD形式。不明なら${todayStr()}）を抽出してください。
・略称やカタカナ表記は自然な食品名に変換してください。
・レジ袋、洗剤、ティッシュ、ポイント、合計金額、値引きなどの非食品・明細情報は除外してください。
・各食品の日持ち目安日数（整数・日単位）を推定してください。
JSONのみを返してください:
{"purchaseDate":"YYYY-MM-DD","foods":[{"name":"食品名","shelfDays":3}]}
`.trim();

  const payload = JSON.stringify({
    model: modelId,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64Image}` } }
        ]
      }
    ],
    temperature: 0.2
  });

  let response = await fetch(OPENROUTER_CHAT_URL, {
    method: "POST",
    headers: buildOpenRouterHeaders(apiKey),
    body: payload
  });

  if (response.status === 503 || response.status === 429) {
    await new Promise((r) => setTimeout(r, 800));
    response = await fetch(OPENROUTER_CHAT_URL, {
      method: "POST",
      headers: buildOpenRouterHeaders(apiKey),
      body: payload
    });
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`OpenRouterエラー (${response.status}): ${errBody.slice(0, 120)}`);
  }

  const data = await response.json();
  const rawContent = data.choices?.[0]?.message?.content;
  const rawText = Array.isArray(rawContent)
    ? rawContent.map((part) => part.text || "").join("")
    : String(rawContent || "");

  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("JSONの抽出に失敗しました");

  const parsed = JSON.parse(jsonMatch[0]);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.purchaseDate) ? parsed.purchaseDate : todayStr();
  const foods = Array.isArray(parsed.foods)
    ? parsed.foods
        .filter((f) => f && String(f.name || "").trim())
        .map((f) => ({
          name: String(f.name).trim(),
          shelfDays: Math.max(1, parseInt(f.shelfDays, 10) || estimateShelfDaysByName(f.name))
        }))
    : [];

  return { purchaseDate: validDate, foods };
}

async function analyzeReceiptWithOcr(imageDataUrl, onProgress) {
  if (typeof Tesseract === "undefined") throw new Error("Tesseract.js が読み込まれていません");
  const worker = await Tesseract.createWorker("jpn+eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number" && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    }
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK });
    const { data } = await worker.recognize(imageDataUrl);
    return parseOcrTextToFoods(data.text || "");
  } finally {
    await worker.terminate();
  }
}

function parseOcrTextToFoods(rawText) {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let purchaseDate = todayStr();
  for (const line of lines) {
    const m = line.match(/(20\d{2})[\/\-年\.](\d{1,2})[\/\-月\.](\d{1,2})/);
    if (m) {
      purchaseDate = `${m[1]}-${String(m[2]).padStart(2, "0")}-${String(m[3]).padStart(2, "0")}`;
      break;
    }
  }
  const excludeWords = [
    "合計", "小計", "お預り", "お釣り", "消費税", "対象", "税率",
    "レジ袋", "ポイント", "クレジット", "電子マネー", "領収", "電話", "TEL", "No."
  ];
  const foods = [];
  for (const line of lines) {
    if (excludeWords.some((w) => line.includes(w))) continue;
    const cleaned = line
      .replace(/[¥￥]\s*[\d,]+/g, "")
      .replace(/[\d,]+\s*円/g, "")
      .replace(/[*※＃#]/g, "")
      .trim();
    if (cleaned.length >= 2 && !/^\d+$/.test(cleaned)) {
      foods.push({ name: cleaned, shelfDays: estimateShelfDaysByName(cleaned) });
    }
  }
  return { purchaseDate, foods };
}

// ==========================================
// 描画系
// ==========================================
function renderUserChips() {
  userChips.innerHTML = "";

  // 全員（期限順）表示チップ
  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = `user-chip ${shareViewFilter === "all" ? "active" : ""}`;
  allBtn.textContent = "全員（期限順）";
  allBtn.addEventListener("click", () => {
    shareViewFilter = "all";
    batchSelectedIds.clear();
    currentRecipeCandidates = [];
    renderAll();
  });
  userChips.appendChild(allBtn);

  // 各ユーザー（一人ひとり表示＋登録先選択）チップ
  shareUsers.forEach((user) => {
    const btn = document.createElement("button");
    const isSelected = shareViewFilter === user.id;
    btn.type = "button";
    btn.className = `user-chip ${isSelected ? "active" : ""}`;
    btn.style.borderColor = user.color;
    btn.innerHTML = `<span class="user-dot" style="background:${user.color}"></span><span style="color:${user.color};font-weight:700;">${escapeHtml(user.mark)}</span> ${escapeHtml(user.name)}`;
    btn.addEventListener("click", () => {
      activeUserId = user.id;
      shareViewFilter = user.id;
      saveActiveUserId();
      batchSelectedIds.clear();
      currentRecipeCandidates = [];
      renderAll();
    });
    userChips.appendChild(btn);
  });
}

function renderReviewList() {
  const pDate = detectedPurchaseDate.value || todayStr();
  reviewList.innerHTML = "";
  if (draftReviewItems.length === 0) {
    reviewSection.classList.add("hidden");
    return;
  }
  reviewSection.classList.remove("hidden");

  draftReviewItems.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "review-item";

    const chk = document.createElement("input");
    chk.type = "checkbox";
    chk.checked = item.selected !== false;
    chk.addEventListener("change", () => { draftReviewItems[index].selected = chk.checked; });

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = item.name;
    nameInput.addEventListener("input", () => { draftReviewItems[index].name = nameInput.value; });

    const daysInput = document.createElement("input");
    daysInput.type = "number";
    daysInput.min = "1";
    daysInput.max = "3650";
    daysInput.value = item.shelfDays;
    daysInput.addEventListener("input", () => {
      draftReviewItems[index].shelfDays = Math.max(1, parseInt(daysInput.value, 10) || 1);
      expSpan.textContent = `期限 ${computeExpiryDate(detectedPurchaseDate.value || todayStr(), draftReviewItems[index].shelfDays, false)}`;
    });

    const expSpan = document.createElement("span");
    expSpan.className = "review-expiry-preview";
    expSpan.textContent = `期限 ${computeExpiryDate(pDate, item.shelfDays, false)}`;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-icon-del";
    delBtn.textContent = "×";
    delBtn.addEventListener("click", () => {
      draftReviewItems.splice(index, 1);
      renderReviewList();
    });

    row.append(chk, nameInput, daysInput, expSpan, delBtn);
    reviewList.appendChild(row);
  });
}

function renderInventory(scopedItems) {
  let dangerCount = 0;
  let warnCount = 0;
  let okCount = 0;

  scopedItems.forEach((it) => {
    if (it.remainingDays <= 0) dangerCount++;
    else if (it.remainingDays <= NOTIFY_THRESHOLD_DAYS) warnCount++;
    else okCount++;
  });

  summaryPills.innerHTML = `
    <span class="pill pill-danger">期限切れ/本日 ${dangerCount}</span>
    <span class="pill pill-warn">3日以内 ${warnCount}</span>
    <span class="pill pill-ok">余裕あり ${okCount}</span>
  `;

  inventoryList.innerHTML = "";
  if (scopedItems.length === 0) {
    emptyMessage.classList.remove("hidden");
    return;
  }
  emptyMessage.classList.add("hidden");

  scopedItems.forEach((item) => {
    const card = document.createElement("article");
    const statusClass = item.remainingDays <= 0
      ? "status-danger"
      : item.remainingDays <= NOTIFY_THRESHOLD_DAYS
      ? "status-warn"
      : "status-ok";
    const ownerUser = currentMode === "sharehouse" ? getUserById(item.ownerId) : null;

    card.className = `food-card ${statusClass} ${item.isFrozen ? "is-frozen" : ""}`;
    if (ownerUser) {
      card.style.borderLeftColor = ownerUser.color;
    }

    const badgeClass = item.remainingDays <= 0
      ? "danger"
      : item.remainingDays <= NOTIFY_THRESHOLD_DAYS
      ? "warn"
      : "ok";
    const badgeText = item.remainingDays < 0
      ? `${Math.abs(item.remainingDays)}日超過`
      : item.remainingDays === 0
      ? "本日まで"
      : `あと${item.remainingDays}日`;

    const ownerBadgeHtml = ownerUser
      ? `<span class="owner-badge" style="border:1px solid ${ownerUser.color};color:${ownerUser.color}"><span class="user-dot" style="background:${ownerUser.color}"></span>${escapeHtml(ownerUser.mark)} ${escapeHtml(ownerUser.name)}</span>`
      : "";

    card.innerHTML = `
      <div>
        <div class="food-top">
          <div class="food-title-wrap">
            <h3 class="food-name">${escapeHtml(item.name)}</h3>
            ${ownerBadgeHtml}
          </div>
          <span class="days-badge ${badgeClass}">${badgeText}</span>
        </div>
        <div class="food-dates">
          <span>購入 ${item.purchaseDate}（目安 ${item.shelfDays}日 − 1日）</span>
          <span>期限 <strong>${item.expiryDate}</strong>${item.isFrozen ? "（冷凍中）" : ""}</span>
        </div>
      </div>
      <div class="food-actions">
        <button type="button" class="freeze-btn ${item.isFrozen ? "active" : ""}" data-action="freeze" data-id="${item.id}">
          ${item.isFrozen ? "❄ 冷凍中（+21日）" : "❄ 冷凍する"}
        </button>
        <button type="button" class="consume-btn" data-action="consume" data-id="${item.id}">
          消費完了
        </button>
      </div>
    `;
    inventoryList.appendChild(card);
  });
}

function renderAll() {
  if (currentMode === "personal") {
    userBar.classList.add("hidden");
    inventoryTitle.textContent = "個人在庫（期限順）";
    recipeTitle.textContent = "個人・まとめて消費レシピ提案";
  } else {
    userBar.classList.remove("hidden");
    renderUserChips();
    if (shareViewFilter === "all") {
      inventoryTitle.textContent = `シェアハウス全員の在庫（期限順・全${getScopedInventory().length}件）`;
      recipeTitle.textContent = "シェアハウス全員・まとめて消費レシピ提案";
    } else {
      const u = getUserById(shareViewFilter) || getActiveUser();
      inventoryTitle.textContent = `${u ? `${u.mark} ${u.name}` : "シェアハウス"}の在庫（期限順）`;
      recipeTitle.textContent = `${u ? `${u.name}さん` : "シェアハウス"}の消費レシピ提案`;
    }
  }

  const scopedItems = getScopedInventory();
  evaluateAndNotifyThreeDaysBefore(scopedItems, false);
  renderRecipeSection(scopedItems);
  renderInventory(scopedItems);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateEngineBadge() {
  const hasKey = Boolean((settings.apiKey || "").trim());
  engineBadge.textContent = hasKey ? "OpenRouter AI" : "OCR";
  engineBadge.classList.toggle("ai-active", hasKey);
}

// ==========================================
// イベント登録
// ==========================================
modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentMode = btn.dataset.mode;
    if (currentMode === "sharehouse") {
      shareViewFilter = "all";
    }
    batchSelectedIds.clear();
    selectedRecipeIndex = 0;
    currentRecipeCandidates = [];
    renderAll();
  });
});

addUserBtn.addEventListener("click", () => {
  const name = newUserNameInput.value.trim();
  if (!name) return;
  const appearance = pickNextUserAppearance(shareUsers);
  const newUser = {
    id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    name,
    color: appearance.color,
    mark: appearance.mark
  };
  shareUsers.push(newUser);
  activeUserId = newUser.id;
  shareViewFilter = newUser.id;
  saveShareUsers();
  saveActiveUserId();
  newUserNameInput.value = "";
  batchSelectedIds.clear();
  currentRecipeCandidates = [];
  renderAll();
});

editUserBtn.addEventListener("click", () => {
  const targetId = shareViewFilter !== "all" ? shareViewFilter : activeUserId;
  const user = getUserById(targetId) || getActiveUser();
  if (!user) return;
  const nextName = prompt(`「${user.name}」さんの新しい名前を入力してください`, user.name);
  if (nextName === null) return;
  const trimmed = nextName.trim();
  if (!trimmed) {
    alert("名前は空にできません。");
    return;
  }
  user.name = trimmed;
  saveShareUsers();
  renderAll();
});

deleteUserBtn.addEventListener("click", () => {
  if (shareUsers.length <= 1) {
    alert("最後の1人は削除できません。");
    return;
  }
  const targetId = shareViewFilter !== "all" ? shareViewFilter : activeUserId;
  const user = getUserById(targetId) || getActiveUser();
  if (!user) return;

  const ownedCount = items.filter((it) => it.mode === "sharehouse" && it.ownerId === user.id).length;
  const message = ownedCount > 0
    ? `「${user.name}」さんを削除しますか？\nこのユーザーが管理している食品（${ownedCount}件）も同時に削除されます。`
    : `「${user.name}」さんを削除しますか？`;

  if (!confirm(message)) return;

  shareUsers = shareUsers.filter((u) => u.id !== user.id);
  items = items.filter((it) => !(it.mode === "sharehouse" && it.ownerId === user.id));
  activeUserId = shareUsers[0].id;
  shareViewFilter = "all";

  saveShareUsers();
  saveItems();
  saveActiveUserId();
  batchSelectedIds.clear();
  currentRecipeCandidates = [];
  renderAll();
});

enableNotifyBtn.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    alert("このブラウザは通知APIに対応していません。バナー通知をご利用ください。");
    return;
  }
  const perm = await Notification.requestPermission();
  updateNotifyButtonLabel();
  if (perm === "granted") {
    evaluateAndNotifyThreeDaysBefore(getScopedInventory(), true);
  }
});

testNotifyBtn.addEventListener("click", () => {
  evaluateAndNotifyThreeDaysBefore(getScopedInventory(), true);
});

toggleSettingsBtn.addEventListener("click", () => settingsPanel.classList.toggle("hidden"));

saveSettingsBtn.addEventListener("click", () => {
  settings.apiKey = apiKeyInput.value.trim();
  settings.modelId = normalizeModelId(modelIdInput.value);
  modelIdInput.value = settings.modelId;
  saveSettings();
  updateEngineBadge();
  settingsPanel.classList.add("hidden");
  scanStatus.classList.remove("error");
  scanStatus.textContent = "設定を保存しました。";
});

clearApiKeyBtn.addEventListener("click", () => {
  apiKeyInput.value = "";
  settings.apiKey = "";
  saveSettings();
  updateEngineBadge();
  scanStatus.classList.remove("error");
  scanStatus.textContent = "APIキーを消去しました。";
});

receiptFileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  scanStatus.classList.remove("error");
  scanStatus.textContent = "画像を処理中...";
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const processed = await preprocessImageForUpload(String(reader.result));
      receiptPreview.src = processed.dataUrl;
      receiptPreview.classList.remove("hidden");
      uploadedReceiptBase64 = processed.base64;
      uploadedReceiptMime = processed.mimeType;
      scanStatus.textContent = "「期限を自動判定」を押してください。";
    } catch (err) {
      scanStatus.classList.add("error");
      scanStatus.textContent = err.message;
    }
  };
  reader.readAsDataURL(file);
});

analyzeReceiptBtn.addEventListener("click", async () => {
  if (!uploadedReceiptBase64) {
    scanStatus.classList.add("error");
    scanStatus.textContent = "先にレシートを撮影・選択してください。";
    return;
  }
  analyzeReceiptBtn.disabled = true;
  scanStatus.classList.remove("error");
  const hasApiKey = Boolean((settings.apiKey || "").trim());

  try {
    let result = null;
    if (hasApiKey) {
      scanStatus.textContent = "AI（OpenRouter）で画像を解析中...";
      try {
        result = await analyzeReceiptWithOpenRouter(uploadedReceiptBase64, uploadedReceiptMime);
      } catch (aiErr) {
        console.warn("OpenRouter画像解析エラー:", aiErr);
        scanStatus.textContent = `${aiErr.message} → OCRに切り替えます...`;
        result = await analyzeReceiptWithOcr(receiptPreview.src, (pct) => {
          scanStatus.textContent = `OCR解析中... (${pct}%)`;
        });
      }
    } else {
      result = await analyzeReceiptWithOcr(receiptPreview.src, (pct) => {
        scanStatus.textContent = `OCR解析中... (${pct}%)`;
      });
    }

    detectedPurchaseDate.value = result.purchaseDate || todayStr();
    draftReviewItems = (result.foods || []).map((f) => ({
      name: f.name,
      shelfDays: f.shelfDays,
      selected: true
    }));
    if (draftReviewItems.length === 0) {
      scanStatus.classList.add("error");
      scanStatus.textContent = "食品を抽出できませんでした。手動追加をお使いください。";
      reviewSection.classList.add("hidden");
    } else {
      scanStatus.textContent = `${draftReviewItems.length}件を抽出しました。`;
      renderReviewList();
    }
  } catch (err) {
    scanStatus.classList.add("error");
    scanStatus.textContent = `読み取りエラー: ${err.message}`;
  } finally {
    analyzeReceiptBtn.disabled = false;
  }
});

detectedPurchaseDate.addEventListener("change", renderReviewList);

registerAllBtn.addEventListener("click", () => {
  const pDate = detectedPurchaseDate.value || todayStr();
  const ownerId = getCurrentOwnerId();

  const selected = draftReviewItems.filter((item) => item.selected !== false && item.name.trim());
  if (selected.length === 0) {
    scanStatus.classList.add("error");
    scanStatus.textContent = "登録する食品を選択してください。";
    return;
  }

  selected.forEach((item) => {
    items.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: item.name.trim(),
      purchaseDate: pDate,
      shelfDays: Math.max(1, Number(item.shelfDays) || 3),
      isFrozen: item.name.includes("冷凍"),
      mode: currentMode,
      ownerId
    });
  });

  saveItems();
  draftReviewItems = [];
  currentRecipeCandidates = [];
  renderReviewList();
  renderAll();
  scanStatus.classList.remove("error");
  scanStatus.textContent = `${selected.length}件を登録しました。`;
});

openManualBtn.addEventListener("click", () => {
  manualPurchaseDate.value = todayStr();
  manualForm.classList.remove("hidden");
  manualName.focus();
});

cancelManualBtn.addEventListener("click", () => {
  manualForm.classList.add("hidden");
  manualForm.reset();
});

manualName.addEventListener("input", () => {
  if (manualName.value.trim()) {
    manualShelfDays.value = estimateShelfDaysByName(manualName.value);
  }
});

manualForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = manualName.value.trim();
  if (!name) return;

  items.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    purchaseDate: manualPurchaseDate.value || todayStr(),
    shelfDays: Math.max(1, parseInt(manualShelfDays.value, 10) || 3),
    isFrozen: name.includes("冷凍"),
    mode: currentMode,
    ownerId: getCurrentOwnerId()
  });

  saveItems();
  currentRecipeCandidates = [];
  renderAll();
  manualForm.reset();
  manualForm.classList.add("hidden");
});

refreshRecipeBtn.addEventListener("click", () => {
  requestAiRecipes(getScopedInventory());
});

batchConsumeBtn.addEventListener("click", () => {
  if (batchSelectedIds.size === 0) {
    alert("消費する食品を1つ以上選択してください。");
    return;
  }
  const count = batchSelectedIds.size;
  items = items.filter((it) => !batchSelectedIds.has(it.id));
  batchSelectedIds.clear();
  currentRecipeCandidates = [];
  saveItems();
  renderAll();
  scanStatus.classList.remove("error");
  scanStatus.textContent = `${count}件の食品を一括消費しました。`;
});

inventoryList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = btn.dataset.id;
  const action = btn.dataset.action;
  const idx = items.findIndex((it) => it.id === id);
  if (idx === -1) return;

  if (action === "freeze") {
    items[idx].isFrozen = !items[idx].isFrozen;
    saveItems();
    renderAll();
  } else if (action === "consume") {
    items.splice(idx, 1);
    batchSelectedIds.delete(id);
    currentRecipeCandidates = [];
    saveItems();
    renderAll();
  }
});

// ==========================================
// 初期化
// ==========================================
function init() {
  apiKeyInput.value = settings.apiKey || "";
  modelIdInput.value = settings.modelId || DEFAULT_OPENROUTER_MODEL;
  updateEngineBadge();
  updateNotifyButtonLabel();
  renderAll();
}

init();
