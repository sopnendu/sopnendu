const STORAGE_KEY = "home-manager-data";

const defaultState = {
  chores: [],
  shopping: [],
  bills: [],
  inventory: [],
  maintenance: [],
};

let state = loadState();
let choreFilter = "all";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(defaultState), ...parsed };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target - now) / 86400000);
}

function addDays(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function dueBadge(dateStr) {
  const days = daysUntil(dateStr);
  if (days === null) return "";
  if (days < 0) return `<span class="badge overdue">Overdue ${-days}d</span>`;
  if (days === 0) return `<span class="badge soon">Due today</span>`;
  if (days <= 3) return `<span class="badge soon">In ${days}d</span>`;
  return "";
}

// ---------- Tab navigation ----------
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.add("active");
  });
});

// ---------- Chores ----------
document.getElementById("chore-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("chore-title").value.trim();
  if (!title) return;
  state.chores.push({
    id: uid(),
    title,
    assignee: document.getElementById("chore-assignee").value.trim(),
    due: document.getElementById("chore-due").value,
    priority: document.getElementById("chore-priority").value,
    done: false,
    createdAt: Date.now(),
  });
  saveState();
  renderChores();
  renderDashboard();
  e.target.reset();
  document.getElementById("chore-priority").value = "medium";
});

document.querySelectorAll(".filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    choreFilter = btn.dataset.filter;
    renderChores();
  });
});

function renderChores() {
  const list = document.getElementById("chore-list");
  let chores = [...state.chores];
  if (choreFilter === "open") chores = chores.filter((c) => !c.done);
  if (choreFilter === "done") chores = chores.filter((c) => c.done);

  chores.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const ad = a.due || "9999-12-31";
    const bd = b.due || "9999-12-31";
    return ad.localeCompare(bd);
  });

  if (chores.length === 0) {
    list.innerHTML = `<li class="empty">No chores to show.</li>`;
    return;
  }

  list.innerHTML = chores
    .map(
      (c) => `
    <li class="item ${c.done ? "done" : ""}">
      <input type="checkbox" ${c.done ? "checked" : ""} data-id="${c.id}" data-action="toggle-chore" />
      <div class="item-main">
        <div class="item-title">${escapeHtml(c.title)}</div>
        <div class="item-meta">
          <span class="badge ${c.priority}">${c.priority}</span>
          ${c.assignee ? `<span>${escapeHtml(c.assignee)}</span>` : ""}
          ${c.due ? `<span>Due ${formatDate(c.due)}</span>` : ""}
          ${!c.done ? dueBadge(c.due) : ""}
        </div>
      </div>
      <div class="item-actions">
        <button class="icon-btn" data-id="${c.id}" data-action="delete-chore">Delete</button>
      </div>
    </li>`
    )
    .join("");
}

document.getElementById("chore-list").addEventListener("click", (e) => {
  const id = e.target.dataset.id;
  const action = e.target.dataset.action;
  if (!id || !action) return;
  if (action === "toggle-chore") {
    const chore = state.chores.find((c) => c.id === id);
    if (chore) chore.done = e.target.checked;
  } else if (action === "delete-chore") {
    state.chores = state.chores.filter((c) => c.id !== id);
  }
  saveState();
  renderChores();
  renderDashboard();
});

// ---------- Shopping ----------
document.getElementById("shopping-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("shopping-item").value.trim();
  if (!name) return;
  state.shopping.push({
    id: uid(),
    name,
    qty: parseInt(document.getElementById("shopping-qty").value) || 1,
    category: document.getElementById("shopping-category").value,
    purchased: false,
  });
  saveState();
  renderShopping();
  renderDashboard();
  e.target.reset();
  document.getElementById("shopping-qty").value = 1;
});

document.getElementById("clear-purchased").addEventListener("click", () => {
  state.shopping = state.shopping.filter((s) => !s.purchased);
  saveState();
  renderShopping();
  renderDashboard();
});

function renderShopping() {
  const list = document.getElementById("shopping-list");
  if (state.shopping.length === 0) {
    list.innerHTML = `<li class="empty">Your list is empty.</li>`;
    return;
  }
  const sorted = [...state.shopping].sort((a, b) => {
    if (a.purchased !== b.purchased) return a.purchased ? 1 : -1;
    return a.category.localeCompare(b.category);
  });
  list.innerHTML = sorted
    .map(
      (s) => `
    <li class="item ${s.purchased ? "done" : ""}">
      <input type="checkbox" ${s.purchased ? "checked" : ""} data-id="${s.id}" data-action="toggle-shopping" />
      <div class="item-main">
        <div class="item-title">${escapeHtml(s.name)} <span class="item-meta" style="display:inline">×${s.qty}</span></div>
        <div class="item-meta"><span>${escapeHtml(s.category)}</span></div>
      </div>
      <div class="item-actions">
        <button class="icon-btn" data-id="${s.id}" data-action="delete-shopping">Delete</button>
      </div>
    </li>`
    )
    .join("");
}

document.getElementById("shopping-list").addEventListener("click", (e) => {
  const id = e.target.dataset.id;
  const action = e.target.dataset.action;
  if (!id || !action) return;
  if (action === "toggle-shopping") {
    const item = state.shopping.find((s) => s.id === id);
    if (item) item.purchased = e.target.checked;
  } else if (action === "delete-shopping") {
    state.shopping = state.shopping.filter((s) => s.id !== id);
  }
  saveState();
  renderShopping();
  renderDashboard();
});

// ---------- Bills ----------
document.getElementById("bill-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("bill-name").value.trim();
  const amount = parseFloat(document.getElementById("bill-amount").value);
  const due = document.getElementById("bill-due").value;
  if (!name || isNaN(amount) || !due) return;
  state.bills.push({
    id: uid(),
    name,
    amount,
    due,
    recurrence: document.getElementById("bill-recurrence").value,
    paid: false,
  });
  saveState();
  renderBills();
  renderDashboard();
  e.target.reset();
});

function renderBills() {
  const list = document.getElementById("bill-list");
  if (state.bills.length === 0) {
    list.innerHTML = `<li class="empty">No bills tracked.</li>`;
    return;
  }
  const sorted = [...state.bills].sort((a, b) => {
    if (a.paid !== b.paid) return a.paid ? 1 : -1;
    return a.due.localeCompare(b.due);
  });
  list.innerHTML = sorted
    .map(
      (b) => `
    <li class="item ${b.paid ? "done" : ""}">
      <input type="checkbox" ${b.paid ? "checked" : ""} data-id="${b.id}" data-action="toggle-bill" />
      <div class="item-main">
        <div class="item-title">${escapeHtml(b.name)} — $${b.amount.toFixed(2)}</div>
        <div class="item-meta">
          <span>Due ${formatDate(b.due)}</span>
          <span>${b.recurrence}</span>
          ${!b.paid ? dueBadge(b.due) : ""}
        </div>
      </div>
      <div class="item-actions">
        <button class="icon-btn" data-id="${b.id}" data-action="delete-bill">Delete</button>
      </div>
    </li>`
    )
    .join("");
}

document.getElementById("bill-list").addEventListener("click", (e) => {
  const id = e.target.dataset.id;
  const action = e.target.dataset.action;
  if (!id || !action) return;
  const bill = state.bills.find((b) => b.id === id);
  if (action === "toggle-bill" && bill) {
    bill.paid = e.target.checked;
    if (bill.paid && bill.recurrence !== "once") {
      const stepDays = { monthly: 30, quarterly: 91, yearly: 365 }[bill.recurrence];
      state.bills.push({
        ...bill,
        id: uid(),
        due: addDays(bill.due, stepDays),
        paid: false,
      });
    }
  } else if (action === "delete-bill") {
    state.bills = state.bills.filter((b) => b.id !== id);
  }
  saveState();
  renderBills();
  renderDashboard();
});

// ---------- Inventory ----------
document.getElementById("inventory-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("inv-name").value.trim();
  if (!name) return;
  state.inventory.push({
    id: uid(),
    name,
    qty: parseInt(document.getElementById("inv-qty").value) || 0,
    threshold: parseInt(document.getElementById("inv-threshold").value) || 1,
    location: document.getElementById("inv-location").value.trim(),
  });
  saveState();
  renderInventory();
  renderDashboard();
  e.target.reset();
  document.getElementById("inv-qty").value = 1;
  document.getElementById("inv-threshold").value = 1;
});

function renderInventory() {
  const list = document.getElementById("inventory-list");
  if (state.inventory.length === 0) {
    list.innerHTML = `<li class="empty">No inventory tracked.</li>`;
    return;
  }
  const sorted = [...state.inventory].sort((a, b) => {
    const aLow = a.qty <= a.threshold;
    const bLow = b.qty <= b.threshold;
    if (aLow !== bLow) return aLow ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  list.innerHTML = sorted
    .map(
      (i) => `
    <li class="item">
      <div class="item-main">
        <div class="item-title">${escapeHtml(i.name)}</div>
        <div class="item-meta">
          ${i.location ? `<span>${escapeHtml(i.location)}</span>` : ""}
          <span>Low at ${i.threshold}</span>
          ${i.qty <= i.threshold ? `<span class="badge lowstock">Low stock</span>` : ""}
        </div>
      </div>
      <div class="qty-control">
        <button data-id="${i.id}" data-action="dec-inv">−</button>
        <span>${i.qty}</span>
        <button data-id="${i.id}" data-action="inc-inv">+</button>
      </div>
      <div class="item-actions">
        <button class="icon-btn" data-id="${i.id}" data-action="delete-inv">Delete</button>
      </div>
    </li>`
    )
    .join("");
}

document.getElementById("inventory-list").addEventListener("click", (e) => {
  const id = e.target.dataset.id;
  const action = e.target.dataset.action;
  if (!id || !action) return;
  const item = state.inventory.find((i) => i.id === id);
  if (action === "inc-inv" && item) item.qty += 1;
  else if (action === "dec-inv" && item) item.qty = Math.max(0, item.qty - 1);
  else if (action === "delete-inv") state.inventory = state.inventory.filter((i) => i.id !== id);
  saveState();
  renderInventory();
  renderDashboard();
});

// ---------- Maintenance ----------
document.getElementById("maintenance-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const task = document.getElementById("maint-task").value.trim();
  const interval = parseInt(document.getElementById("maint-interval").value);
  if (!task || !interval) return;
  const last = document.getElementById("maint-last").value || todayISO();
  state.maintenance.push({
    id: uid(),
    task,
    last,
    interval,
  });
  saveState();
  renderMaintenance();
  renderDashboard();
  e.target.reset();
  document.getElementById("maint-interval").value = 90;
});

function renderMaintenance() {
  const list = document.getElementById("maintenance-list");
  if (state.maintenance.length === 0) {
    list.innerHTML = `<li class="empty">No maintenance schedules.</li>`;
    return;
  }
  const enriched = state.maintenance.map((m) => ({
    ...m,
    next: addDays(m.last, m.interval),
  }));
  enriched.sort((a, b) => a.next.localeCompare(b.next));
  list.innerHTML = enriched
    .map(
      (m) => `
    <li class="item">
      <div class="item-main">
        <div class="item-title">${escapeHtml(m.task)}</div>
        <div class="item-meta">
          <span>Last: ${formatDate(m.last)}</span>
          <span>Next: ${formatDate(m.next)}</span>
          <span>Every ${m.interval}d</span>
          ${dueBadge(m.next)}
        </div>
      </div>
      <div class="item-actions">
        <button class="icon-btn" data-id="${m.id}" data-action="done-maint">Done today</button>
        <button class="icon-btn" data-id="${m.id}" data-action="delete-maint">Delete</button>
      </div>
    </li>`
    )
    .join("");
}

document.getElementById("maintenance-list").addEventListener("click", (e) => {
  const id = e.target.dataset.id;
  const action = e.target.dataset.action;
  if (!id || !action) return;
  const m = state.maintenance.find((x) => x.id === id);
  if (action === "done-maint" && m) m.last = todayISO();
  else if (action === "delete-maint") state.maintenance = state.maintenance.filter((x) => x.id !== id);
  saveState();
  renderMaintenance();
  renderDashboard();
});

// ---------- Dashboard ----------
function renderDashboard() {
  const openChores = state.chores.filter((c) => !c.done);
  document.getElementById("stat-chores").textContent = openChores.length;

  const openShopping = state.shopping.filter((s) => !s.purchased);
  document.getElementById("stat-shopping").textContent = openShopping.length;

  const dueSoon = state.bills.filter((b) => {
    if (b.paid) return false;
    const d = daysUntil(b.due);
    return d !== null && d <= 7;
  });
  document.getElementById("stat-bills").textContent = dueSoon.length;

  const lowInv = state.inventory.filter((i) => i.qty <= i.threshold);
  document.getElementById("stat-inventory").textContent = lowInv.length;

  const upcoming = [];
  openChores.forEach((c) => {
    if (c.due) upcoming.push({ type: "Chore", name: c.title, date: c.due });
  });
  state.bills.filter((b) => !b.paid).forEach((b) => {
    upcoming.push({ type: "Bill", name: `${b.name} ($${b.amount.toFixed(2)})`, date: b.due });
  });
  state.maintenance.forEach((m) => {
    upcoming.push({ type: "Maintenance", name: m.task, date: addDays(m.last, m.interval) });
  });

  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  const top = upcoming.slice(0, 6);
  const ul = document.getElementById("upcoming-list");
  if (top.length === 0) {
    ul.innerHTML = `<li class="empty">Nothing upcoming.</li>`;
  } else {
    ul.innerHTML = top
      .map(
        (u) => `
      <li>
        <span>${u.type}: ${escapeHtml(u.name)}</span>
        <span class="meta">${formatDate(u.date)} ${dueBadge(u.date)}</span>
      </li>`
      )
      .join("");
  }
}

// ---------- Quick add buttons ----------
document.querySelectorAll("[data-quick]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = { chore: "chores", shopping: "shopping", bill: "bills" }[btn.dataset.quick];
    document.querySelector(`.tab[data-tab="${tab}"]`).click();
  });
});

// ---------- Export / Import / Reset ----------
document.getElementById("export-data").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `home-manager-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("import-data").addEventListener("click", () => {
  document.getElementById("import-file").click();
});

document.getElementById("import-file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const imported = JSON.parse(ev.target.result);
      state = { ...structuredClone(defaultState), ...imported };
      saveState();
      renderAll();
    } catch {
      alert("Could not read that file.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

document.getElementById("reset-data").addEventListener("click", () => {
  if (!confirm("Delete all data? This cannot be undone.")) return;
  state = structuredClone(defaultState);
  saveState();
  renderAll();
});

// ---------- Helpers ----------
function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderAll() {
  renderChores();
  renderShopping();
  renderBills();
  renderInventory();
  renderMaintenance();
  renderDashboard();
}

renderAll();
