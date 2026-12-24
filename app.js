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
const exportExcelBtn = document.querySelector("#exportExcelBtn");
const featureSections = document.querySelector("#featureSections");
const featureTemplate = document.querySelector("#featureTemplate");
const productOptionTemplate = document.querySelector("#productOptionTemplate");

const formView = document.querySelector("#formView");
const overviewView = document.querySelector("#overviewView");
const overviewHead = document.querySelector("#overviewHead");
const overviewBody = document.querySelector("#overviewBody");
const overviewCount = document.querySelector("#overviewCount");
const overviewSearch = document.querySelector("#overviewSearch");
const overviewExportBtn = document.querySelector("#overviewExportBtn");
const viewButtons = document.querySelectorAll("[data-view]");
const themeToggle = document.querySelector("#themeToggle");
const systemDark = matchMedia("(prefers-color-scheme: dark)");

let records = [];
let overviewSort = { index: 0, direction: 1 };

function setTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = isDark ? "☀ 다크모드 끄기" : "☾ 다크모드 켜기";
}

function getSavedTheme() {
  try {
    return localStorage.getItem("theme");
  } catch {
    return null;
  }
}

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
    renderOverviewMessage("데이터베이스에 연결할 수 없습니다.");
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
  FEATURES.forEach((feature) => {
    const node = featureTemplate.content.cloneNode(true);
    const fieldset = node.querySelector("fieldset");
    const legend = node.querySelector("legend");

    fieldset.dataset.feature = feature.key;
    legend.textContent = feature.label;

    node.querySelectorAll("[data-field]").forEach((input) => {
      const fieldName = `${feature.key}.${input.dataset.field}`;
      input.name = fieldName;
      input.id = fieldName;
    });

    // 옵션 관련 항목은 상품등록 섹션의 특이사항 위에 둡니다.
    if (feature.key === "productRegister") {
      node.querySelector(".wide").before(productOptionTemplate.content.cloneNode(true));
    }

    featureSections.appendChild(node);
  });

  updateStatusColors();
}

function getStatusClass(value) {
  if (["지원", "가능", "필요"].includes(value)) return "status-positive";
  if (["미지원", "불가", "불필요"].includes(value)) return "status-negative";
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
  // 로그인 인증방법/특이사항은 별도 DB 컬럼 없이 features(JSONB)에 함께 저장합니다.
  const features = {
    login: { method: getValue("loginMethod"), notes: getValue("loginNotes") },
  };

  FEATURES.forEach((feature) => {
    const section = document.querySelector(`[data-feature="${feature.key}"]`);
    features[feature.key] = {
      supported: section.querySelector('[data-field="supported"]').value,
      method: section.querySelector('[data-field="method"]').value,
      notes: section.querySelector('[data-field="notes"]').value.trim(),
    };
  });

  return {
    // New record IDs are generated by the server. `crypto.randomUUID()` is
    // unavailable in some non-HTTPS browser contexts (for example, an HTTP
    // page opened via a local network IP address).
    ...(recordId.value ? { id: recordId.value } : {}),
    mallName: getValue("mallName"),
    mallScript: getValue("mallScript"),
    mallUrl: getValue("mallUrl"),
    manager: getValue("manager"),
    mallManager: getValue("mallManager"),
    apiLocation: getValue("apiLocation"),
    adminUrl: getValue("adminUrl"),
    loginAuth: getValue("loginAuth"),
    optionDelete: getValue("optionDelete"),
    optionAdd: getValue("optionAdd"),
    optionExtraPrice: getValue("optionExtraPrice"),
    features,
    updatedAt: new Date().toISOString(),
  };
}

function fillForm(record) {
  recordId.value = record.id;
  formTitle.textContent = "정보 수정";
  deleteBtn.classList.remove("hidden");

  setValue("mallName", record.mallName);
  setValue("mallScript", record.mallScript);
  setValue("mallUrl", record.mallUrl);
  setValue("manager", record.manager);
  setValue("mallManager", record.mallManager);
  setValue("apiLocation", record.apiLocation);
  setValue("adminUrl", record.adminUrl);
  setValue("loginAuth", record.loginAuth);
  setValue("loginMethod", record.features?.login?.method);
  setValue("loginNotes", record.features?.login?.notes);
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

function getFilteredRecords() {
  const keyword = searchInput.value.trim().toLowerCase();
  return records.filter((record) => {
    const searchable = [
      record.mallName,
      record.mallScript,
      record.mallUrl,
      record.manager,
      record.mallManager,
      record.adminUrl,
      record.apiLocation,
    ].join(" ").toLowerCase();

    return searchable.includes(keyword);
  });
}

function renderRecords() {
  const keyword = searchInput.value.trim().toLowerCase();
  const filtered = getFilteredRecords();
  renderOverview();

  recordCount.textContent = `${filtered.length}건`;
  recordList.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = keyword ? "검색 결과가 없습니다." : "등록된 정보가 없습니다.";
    recordList.appendChild(empty);
    return;
  }

  filtered
    .sort((a, b) => (a.mallName || "").localeCompare(b.mallName || "", "ko"))
    .forEach((record) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "record-item";
      if (record.id === recordId.value) item.classList.add("active");

      item.innerHTML = `
        <strong>${escapeHtml(record.mallName || "이름 없음")}</strong>
        <span>담당자: ${escapeHtml(record.manager || "-")}</span>
      `;

      item.addEventListener("click", () => fillForm(record));
      recordList.appendChild(item);
    });
}

// 기능별 연동 방식을 보여주고, 지원하지 않는 기능은 "미지원"으로 구분합니다.
function getFeatureMethod(record, key) {
  const feature = record.features?.[key];
  if (feature?.supported === "미지원") return "미지원";
  return feature?.method || "-";
}

// 인증 여부와 인증방법을 "필요/SMS"처럼 합쳐 보여주고, 둘 다 없으면 미입력(-)으로 둡니다.
function getLoginSummary(record) {
  const method = record.features?.login?.method;
  if (!record.loginAuth && !method) return "-";
  return `${record.loginAuth || "-"}/${method || "-"}`;
}

const OVERVIEW_COLUMNS = [
  { label: "쇼핑몰명", type: "name", value: (record) => record.mallName || "이름 없음" },
  { label: "담당자", value: (record) => record.manager || "-" },
  { label: "로그인 인증", value: getLoginSummary },
  ...FEATURES.map((feature) => ({
    label: feature.label,
    type: "method",
    value: (record) => getFeatureMethod(record, feature.key),
  })),
];

const METHOD_CLASSES = { API: "method-api", 웹: "method-web", 미지원: "method-unsupported" };

function renderOverviewCell(column, record) {
  const value = column.value(record);
  const text = escapeHtml(value);

  if (column.type === "name") return `<td><button type="button" class="overview-name">${text}</button></td>`;
  if (value === "-") return '<td class="overview-none">-</td>';
  if (column.type === "method") {
    return `<td><span class="method-badge ${METHOD_CLASSES[value] || ""}">${text}</span></td>`;
  }
  return `<td>${text}</td>`;
}

function renderOverviewMessage(message) {
  overviewBody.innerHTML =
    `<tr><td colspan="${OVERVIEW_COLUMNS.length}" class="empty-state">${escapeHtml(message)}</td></tr>`;
}

function renderOverviewHead() {
  overviewHead.innerHTML = OVERVIEW_COLUMNS.map((column, index) => {
    const active = index === overviewSort.index;
    const ascending = overviewSort.direction === 1;
    const ariaSort = active ? (ascending ? "ascending" : "descending") : "none";
    const arrow = active ? (ascending ? "▲" : "▼") : "";
    return `<th scope="col" aria-sort="${ariaSort}"><button type="button" data-column="${index}">${column.label}<span aria-hidden="true">${arrow}</span></button></th>`;
  }).join("");
}

function renderOverview() {
  const filtered = getFilteredRecords();
  const { value } = OVERVIEW_COLUMNS[overviewSort.index];

  overviewCount.textContent = `${filtered.length}건`;
  if (filtered.length === 0) {
    renderOverviewMessage(searchInput.value.trim() ? "검색 결과가 없습니다." : "등록된 정보가 없습니다.");
    return;
  }

  overviewBody.innerHTML = "";
  filtered
    .sort((a, b) => {
      const [first, second] = [value(a), value(b)];
      const byName = (a.mallName || "").localeCompare(b.mallName || "", "ko");
      // 미입력(-) 항목은 정렬 방향과 관계없이 항상 뒤에 둡니다.
      if ((first === "-") !== (second === "-")) return first === "-" ? 1 : -1;
      return first.localeCompare(second, "ko") * overviewSort.direction || byName;
    })
    .forEach((record) => {
      const row = document.createElement("tr");
      row.innerHTML = OVERVIEW_COLUMNS.map((column) => renderOverviewCell(column, record)).join("");
      row.addEventListener("click", () => {
        fillForm(record);
        setView("form");
        window.scrollTo(0, 0);
      });
      overviewBody.appendChild(row);
    });
}

function setView(view) {
  const isOverview = view === "overview";
  formView.classList.toggle("hidden", isOverview);
  overviewView.classList.toggle("hidden", !isOverview);
  viewButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  });
  // 새로고침해도 보던 화면이 유지되도록 주소에 표시합니다.
  history.replaceState(null, "", isOverview ? "#overview" : location.pathname + location.search);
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

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>\"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  }[char]));
}

const EXPORT_COLUMNS = [
  ["쇼핑몰명", (record) => record.mallName],
  ["담당자", (record) => record.manager],
  ["쇼핑몰 스크립트명", (record) => record.mallScript],
  ["쇼핑몰 어드민 URL", (record) => record.adminUrl],
  ["쇼핑몰 URL", (record) => record.mallUrl],
  ["API 자료 위치", (record) => record.apiLocation],
  ["쇼핑몰 담당자 정보", (record) => record.mallManager],
  ["로그인 인증 여부", (record) => record.loginAuth],
  ["로그인 인증방법", (record) => record.features?.login?.method],
  ["로그인 특이사항", (record) => record.features?.login?.notes],
  ...FEATURES.flatMap((feature) => [
    [`${feature.label} - 지원 여부`, (record) => record.features?.[feature.key]?.supported],
    [`${feature.label} - 연동 방식`, (record) => record.features?.[feature.key]?.method],
    ...(feature.key === "productRegister" ? [
      ["옵션 삭제 가능 여부", (record) => record.optionDelete],
      ["옵션 추가 가능 여부", (record) => record.optionAdd],
      ["옵션 추가금액 여부", (record) => record.optionExtraPrice],
    ] : []),
    [`${feature.label} - 특이사항`, (record) => record.features?.[feature.key]?.notes],
  ]),
];

function exportRecordsToExcel() {
  const filtered = getFilteredRecords()
    .sort((a, b) => (a.mallName || "").localeCompare(b.mallName || "", "ko"));

  if (filtered.length === 0) {
    alert("엑셀로 저장할 조회 결과가 없습니다.");
    return;
  }

  const headerRow = EXPORT_COLUMNS.map(([label]) =>
    `<Cell ss:StyleID="header"><Data ss:Type="String">${escapeXml(label)}</Data></Cell>`,
  ).join("");
  const rows = filtered.map((record) => {
    const cells = EXPORT_COLUMNS.map(([, getValue]) =>
      `<Cell ss:StyleID="value"><Data ss:Type="String">${escapeXml(getValue(record))}</Data></Cell>`,
    ).join("");
    return `<Row>${cells}</Row>`;
  }).join("");

  const workbook = `<?xml version="1.0" encoding="UTF-8"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="header"><Font ss:Bold="1"/><Interior ss:Color="#E7F5F3" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:WrapText="1"/></Style>
    <Style ss:ID="value"><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style>
  </Styles>
  <Worksheet ss:Name="등록 목록">
    <Table>
      ${EXPORT_COLUMNS.map(() => '<Column ss:Width="150"/>').join("")}
      <Row ss:Height="32">${headerRow}</Row>${rows}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([workbook], { type: "application/vnd.ms-excel;charset=utf-8" });
  const downloadLink = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);
  downloadLink.href = URL.createObjectURL(blob);
  downloadLink.download = `쇼핑몰_등록목록_${date}.xls`;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  setTimeout(() => URL.revokeObjectURL(downloadLink.href), 0);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const isUpdate = Boolean(recordId.value);
  const data = collectFormData();

  try {
    const saved = await requestApi(
      isUpdate ? `/api/records/${data.id}` : "/api/records",
      { method: isUpdate ? "PUT" : "POST", body: JSON.stringify(data) },
    );
    const index = records.findIndex((record) => record.id === saved.id);
    if (index >= 0) records[index] = saved;
    else records.push(saved);
    fillForm(saved);
    alert(isUpdate ? "수정이 완료되었습니다." : "저장이 완료되었습니다.");
  } catch (error) {
    alert(`저장에 실패했습니다.\n${error.message}`);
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
newRecordBtn.addEventListener("click", () => {
  setView("form");
  resetForm();
});
viewButtons.forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});
overviewHead.addEventListener("click", (event) => {
  const button = event.target.closest("[data-column]");
  if (!button) return;
  const index = Number(button.dataset.column);
  overviewSort = {
    index,
    direction: index === overviewSort.index ? -overviewSort.direction : 1,
  };
  renderOverviewHead();
  renderOverview();
  overviewHead.querySelector(`[data-column="${index}"]`).focus();
});
overviewExportBtn.addEventListener("click", exportRecordsToExcel);
overviewSearch.addEventListener("input", () => {
  searchInput.value = overviewSearch.value;
  renderRecords();
});
exportExcelBtn.addEventListener("click", exportRecordsToExcel);
searchInput.addEventListener("input", () => {
  overviewSearch.value = searchInput.value;
  renderRecords();
});
form.addEventListener("change", (event) => {
  if (event.target.matches("select")) updateStatusColor(event.target);
});

themeToggle.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  setTheme(theme);
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // 저장소를 쓸 수 없으면 현재 화면에만 적용합니다.
  }
});
// 직접 고른 테마가 없을 때만 시스템 설정 변경을 따라갑니다.
systemDark.addEventListener("change", () => {
  if (!getSavedTheme()) setTheme(systemDark.matches ? "dark" : "light");
});

setTheme(document.documentElement.dataset.theme);
createFeatureSections();
renderOverviewHead();
setView(location.hash === "#overview" ? "overview" : "form");
loadRecords();
