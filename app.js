const LEGACY_STORAGE_KEY = "mall-integration-records";

const FEATURES = [
  { key: "productRegister", label: "상품등록" },
  { key: "allSoldOut", label: "전체품절" },
  { key: "optionSoldOut", label: "옵션품절" },
  { key: "priceUpdate", label: "가격수정" },
  { key: "contentUpdate", label: "상품명, 이미지, 상세설명수정" },
  { key: "noticeUpdate", label: "상품정보고시수정" },
  { key: "etcUpdate", label: "기타수정" },
];

const form = document.querySelector("#mallForm");
const recordId = document.querySelector("#recordId");
const formTitle = document.querySelector("#formTitle");
const deleteBtn = document.querySelector("#deleteBtn");
const resetBtn = document.querySelector("#resetBtn");
const newRecordBtn = document.querySelector("#newRecordBtn");
const searchInput = document.querySelector("#searchInput");
const recordList = document.querySelector("#recordList");
const recordCount = document.querySelector("#recordCount");
const featureSections = document.querySelector("#featureSections");
const featureTemplate = document.querySelector("#featureTemplate");

let records = [];

async function loadRecords() {
  try {
    const response = await fetch("/api/records");
    if (!response.ok) throw new Error("목록을 불러오지 못했습니다.");
    records = await response.json();
    if (await migrateLegacyRecords()) {
      const refreshed = await fetch("/api/records");
      records = await refreshed.json();
    }
    renderRecords();
  } catch (error) {
    console.error(error);
    recordList.innerHTML = '<div class="empty-state">데이터베이스에 연결할 수 없습니다.</div>';
  }
}

async function requestApi(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "요청 처리에 실패했습니다.");
  }

  return response.status === 204 ? null : response.json();
}

async function migrateLegacyRecords() {
  let legacyRecords = [];

  try {
    legacyRecords = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY)) || [];
  } catch {
    return false;
  }

  if (!Array.isArray(legacyRecords) || legacyRecords.length === 0) return false;

  const existingIds = new Set(records.map((record) => record.id));
  for (const record of legacyRecords) {
    if (!existingIds.has(record.id)) {
      await requestApi("/api/records", { method: "POST", body: JSON.stringify(record) });
    }
  }
  localStorage.removeItem(LEGACY_STORAGE_KEY);
  return true;
}

function createFeatureSections() {
  featureSections.innerHTML = "";

  FEATURES.forEach((feature) => {
    const node = featureTemplate.content.cloneNode(true);
    const fieldset = node.querySelector("fieldset");
    const legend = node.querySelector("legend");

    fieldset.dataset.feature = feature.key;
    legend.textContent = feature.label;

    node.querySelectorAll("[data-field]").forEach((input) => {
      input.name = `${feature.key}.${input.dataset.field}`;
    });

    featureSections.appendChild(node);
  });

  updateStatusColors();
}

function getStatusClass(value) {
  if (["지원", "가능", "필요"].includes(value)) return "status-positive";
  if (["미지원", "불가", "불필요"].includes(value)) return "status-negative";
  if (value === "확인필요") return "status-check";
  return "";
}

function updateStatusColor(select) {
  const statusClass = getStatusClass(select.value);
  select.classList.remove("status-positive", "status-negative", "status-check");
  select.closest("label")?.classList.remove("has-status");

  if (statusClass) {
    select.classList.add(statusClass);
    select.closest("label")?.classList.add("has-status");
  }
}

function updateStatusColors() {
  document.querySelectorAll("select").forEach(updateStatusColor);
}

function getValue(id) {
  return document.querySelector(`#${id}`).value.trim();
}

function setValue(id, value) {
  document.querySelector(`#${id}`).value = value || "";
}

function collectFormData() {
  const features = {};

  FEATURES.forEach((feature) => {
    const section = document.querySelector(`[data-feature="${feature.key}"]`);
    features[feature.key] = {
      supported: section.querySelector('[data-field="supported"]').value,
      method: section.querySelector('[data-field="method"]').value,
      notes: section.querySelector('[data-field="notes"]').value.trim(),
    };
  });

  return {
    id: recordId.value || crypto.randomUUID(),
    mallName: getValue("mallName"),
    manager: getValue("manager"),
    apiLocation: getValue("apiLocation"),
    adminUrl: getValue("adminUrl"),
    loginAuth: document.querySelector("#loginAuth").value,
    optionDelete: document.querySelector("#optionDelete").value,
    optionAdd: document.querySelector("#optionAdd").value,
    optionExtraPrice: document.querySelector("#optionExtraPrice").value,
    features,
    updatedAt: new Date().toISOString(),
  };
}

function fillForm(record) {
  recordId.value = record.id;
  formTitle.textContent = "정보 수정";
  deleteBtn.classList.remove("hidden");

  setValue("mallName", record.mallName);
  setValue("manager", record.manager);
  setValue("apiLocation", record.apiLocation);
  setValue("adminUrl", record.adminUrl);
  setValue("loginAuth", record.loginAuth);
  setValue("optionDelete", record.optionDelete);
  setValue("optionAdd", record.optionAdd);
  setValue("optionExtraPrice", record.optionExtraPrice);

  FEATURES.forEach((feature) => {
    const values = record.features?.[feature.key] || {};
    const section = document.querySelector(`[data-feature="${feature.key}"]`);
    section.querySelector('[data-field="supported"]').value = values.supported || "";
    section.querySelector('[data-field="method"]').value = values.method || "";
    section.querySelector('[data-field="notes"]').value = values.notes || "";
  });

  updateStatusColors();
  renderRecords();
}

function resetForm() {
  form.reset();
  recordId.value = "";
  formTitle.textContent = "신규 정보 등록";
  deleteBtn.classList.add("hidden");
  updateStatusColors();
  renderRecords();
  document.querySelector("#mallName").focus();
}

function renderRecords() {
  const keyword = searchInput.value.trim().toLowerCase();
  const filtered = records.filter((record) => {
    const searchable = [
      record.mallName,
      record.manager,
      record.adminUrl,
      record.apiLocation,
    ].join(" ").toLowerCase();

    return searchable.includes(keyword);
  });

  recordCount.textContent = `${records.length}건`;
  recordList.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = keyword ? "검색 결과가 없습니다." : "등록된 정보가 없습니다.";
    recordList.appendChild(empty);
    return;
  }

  filtered
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .forEach((record) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "record-item";
      if (record.id === recordId.value) item.classList.add("active");

      item.innerHTML = `
        <strong>${escapeHtml(record.mallName || "이름 없음")}</strong>
        <span>담당자: ${escapeHtml(record.manager || "-")}</span>
        <span>${escapeHtml(record.adminUrl || record.apiLocation || "-")}</span>
      `;

      item.addEventListener("click", () => fillForm(record));
      recordList.appendChild(item);
    });
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const data = collectFormData();
  const isUpdate = records.some((record) => record.id === data.id);

  try {
    const saved = await requestApi(
      isUpdate ? `/api/records/${data.id}` : "/api/records",
      { method: isUpdate ? "PUT" : "POST", body: JSON.stringify(data) },
    );
    const index = records.findIndex((record) => record.id === saved.id);
    if (index >= 0) records[index] = saved;
    else records.push(saved);
    fillForm(saved);
  } catch (error) {
    alert(error.message);
  }
});

deleteBtn.addEventListener("click", async () => {
  if (!recordId.value) return;
  if (!confirm("선택한 쇼핑몰 정보를 삭제할까요?")) return;

  try {
    await requestApi(`/api/records/${recordId.value}`, { method: "DELETE" });
    records = records.filter((record) => record.id !== recordId.value);
    resetForm();
  } catch (error) {
    alert(error.message);
  }
});

resetBtn.addEventListener("click", resetForm);
newRecordBtn.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderRecords);
form.addEventListener("change", (event) => {
  if (event.target.matches("select")) updateStatusColor(event.target);
});

createFeatureSections();
loadRecords();
