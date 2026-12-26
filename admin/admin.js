(function () {
  const PRODUCTS_OVERRIDE_KEY = "minigifs_products_override_v1";
  const ACTIVITY_KEY = "minigifs_activity_v1";
  const SUBSCRIBERS_KEY = "minigifs_subscribers_v1";
  const ORDERS_KEY = "minigifs_orders_v1";
  const ADMIN_PASS_KEY = "minigifs_admin_pass_hash_v1";
  const ADMIN_SESSION_KEY = "minigifs_admin_unlocked_v1";
  const DEFAULT_ADMIN_EMAIL = "admin@minigifts.in";
  // Default password: minigifs@2026
  const DEFAULT_ADMIN_PASS_PLAIN = "minigifs@2026";

  const TYPE_BADGE_MAP = {
    physical: "3D Print",
    digital: "3D Model",
    invention: "Invention",
  };

  let products = loadInitialProducts();
  let localServerConnected = false;

  const authGateEl = document.getElementById("adminAuthGate");
  const adminShellEl = document.getElementById("adminShell");
  const authErrorEl = document.getElementById("adminAuthError");
  const listEl = document.getElementById("adminProductList");
  const serverBadge = document.getElementById("serverModeBadge");
  const toastEl = document.getElementById("adminToast");
  let toastTimer = null;

  async function sha256Hex(text) {
    if (window.crypto?.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    return "plain:" + text;
  }

  async function verifyAdminCredentials(email, password) {
    if (email.trim().toLowerCase() !== DEFAULT_ADMIN_EMAIL) return false;
    let savedHash = null;
    try {
      savedHash = localStorage.getItem(ADMIN_PASS_KEY);
    } catch {
      // ignore
    }
    if (!savedHash) {
      return password === DEFAULT_ADMIN_PASS_PLAIN;
    }
    const enteredHash = await sha256Hex(password);
    return enteredHash === savedHash;
  }

  function setUnlocked(unlocked) {
    authGateEl?.classList.toggle("hidden", unlocked);
    adminShellEl?.classList.toggle("hidden", !unlocked);
    try {
      if (unlocked) {
        sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
      } else {
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
      }
    } catch {
      // ignore
    }
    if (unlocked) {
      renderProducts();
      void checkLocalServer();
    }
  }

  document.getElementById("adminLoginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("adminLoginEmail")?.value || "";
    const pass = document.getElementById("adminLoginPassword")?.value || "";
    const ok = await verifyAdminCredentials(email, pass);
    if (!ok) {
      if (authErrorEl) {
        authErrorEl.textContent = "Invalid Admin ID or password.";
        authErrorEl.classList.remove("hidden");
      }
      return;
    }
    authErrorEl?.classList.add("hidden");
    setUnlocked(true);
  });

  document.getElementById("lockAdminBtn")?.addEventListener("click", () => {
    setUnlocked(false);
    const passInput = document.getElementById("adminLoginPassword");
    if (passInput) passInput.value = "";
  });

  document.getElementById("changePasswordForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nextPass = document.getElementById("newAdminPass")?.value || "";
    if (nextPass.length < 6) return;
    const hash = await sha256Hex(nextPass);
    try {
      localStorage.setItem(ADMIN_PASS_KEY, hash);
    } catch {
      // ignore
    }
    const input = document.getElementById("newAdminPass");
    if (input) input.value = "";
    showToast("Admin password updated cleanly.");
  });

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.add("hidden"), 3200);
  }

  function loadInitialProducts() {
    try {
      const raw = localStorage.getItem(PRODUCTS_OVERRIDE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return JSON.parse(JSON.stringify(window.PRODUCTS || []));
  }

  function resolveAdminImage(src) {
    if (!src) return "../images/batman-figure.jpg";
    if (
      src.startsWith("data:") ||
      src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("../") ||
      src.startsWith("/")
    ) {
      return src;
    }
    return "../" + src;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateStats(activityData) {
    document.getElementById("statTotalProducts").textContent = String(products.length);
    if (activityData) {
      document.getElementById("statVisits").textContent = String((activityData.visits || []).length);
      document.getElementById("statSubscribers").textContent = String((activityData.subscribers || []).length);
      document.getElementById("statOrders").textContent = String((activityData.orders || []).length);
    }
  }

  async function checkLocalServer() {
    try {
      const res = await fetch("/minigifs/api/activity", { cache: "no-store" });
      if (res.ok) {
        localServerConnected = true;
        serverBadge.textContent = "Local Server Connected (Auto-Saves to Disk)";
        serverBadge.className = "mode-badge mode-local";
        const data = await res.json();
        renderActivityData(data);
        return;
      }
    } catch {
      // Static fallback below
    }
    localServerConnected = false;
    serverBadge.textContent = "Browser Preview Mode (Use Export data.js)";
    serverBadge.className = "mode-badge mode-browser";
    renderActivityFromStorage();
  }

  async function saveProducts({ quiet = false } = {}) {
    products.forEach((p) => {
      p.badgeLabel = TYPE_BADGE_MAP[p.type] || "3D Print";
      p.mrp = Number(p.mrp) || 0;
      p.price = Number(p.price) || 0;
    });

    updateStats();

    if (localServerConnected) {
      try {
        const res = await fetch("/minigifs/api/save-products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ products }),
        });
        if (res.ok) {
          try {
            localStorage.removeItem(PRODUCTS_OVERRIDE_KEY);
          } catch {
            // ignore
          }
          if (!quiet) showToast("Saved products & real photos directly to MINIGIFS website!");
          return true;
        }
      } catch {
        // Fallback to localStorage
      }
    }

    try {
      localStorage.setItem(PRODUCTS_OVERRIDE_KEY, JSON.stringify(products));
      if (!quiet) showToast("Saved in browser preview! Click 'Export data.js' to download code.");
    } catch {
      showToast("Unable to save large images in localStorage; use local server.");
    }
    return false;
  }

  function sanitizeFilename(name) {
    return (name || "product-photo.jpg")
      .toLowerCase()
      .replace(/[^a-z0-9.\-_]/g, "-")
      .replace(/-+/g, "-");
  }

  async function handlePhotoUpload(index, file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") return;

      const product = products[index];
      if (!product) return;

      const cleanBase = sanitizeFilename(file.name);
      const uniqueName = `${product.id || "item"}-${Date.now()}-${cleanBase}`;

      if (localServerConnected) {
        try {
          const res = await fetch("/minigifs/api/upload-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ filename: uniqueName, dataUrl }),
          });
          if (res.ok) {
            const payload = await res.json();
            if (payload && payload.path) {
              product.image = payload.path;
              renderProducts();
              await saveProducts({ quiet: true });
              showToast(`Real photo uploaded to ${payload.path} & saved!`);
              return;
            }
          }
        } catch {
          // Fallback below
        }
      }

      product.image = dataUrl;
      renderProducts();
      await saveProducts();
    };
    reader.readAsDataURL(file);
  }

  function renderProducts() {
    if (!listEl) return;
    listEl.innerHTML = "";
    updateStats();

    products.forEach((product, idx) => {
      const card = document.createElement("article");
      card.className = "admin-item-card";
      card.innerHTML = `
        <div class="admin-photo-col">
          <div class="admin-thumb-box">
            <img src="${escapeHtml(resolveAdminImage(product.image))}" alt="${escapeHtml(product.title)}" />
          </div>
          <label class="upload-photo-label">
            <span>Upload Real Photo</span>
            <input type="file" accept="image/*" class="upload-photo-input" data-upload-idx="${idx}" />
          </label>
          <div class="admin-photo-path">${escapeHtml(
            product.image && product.image.startsWith("data:") ? "Uploaded image (embedded)" : product.image
          )}</div>
        </div>

        <div class="admin-fields-col">
          <div class="field-row">
            <label>Product Name</label>
            <input type="text" data-field="title" data-idx="${idx}" value="${escapeHtml(product.title)}" />
          </div>

          <div class="field-row-3">
            <div class="field-row">
              <label>Category</label>
              <select data-field="type" data-idx="${idx}">
                <option value="physical" ${product.type === "physical" ? "selected" : ""}>3D Print</option>
                <option value="digital" ${product.type === "digital" ? "selected" : ""}>3D Model</option>
                <option value="invention" ${product.type === "invention" ? "selected" : ""}>Invention</option>
              </select>
            </div>
            <div class="field-row">
              <label>MRP (₹)</label>
              <input type="number" min="0" data-field="mrp" data-idx="${idx}" value="${Number(product.mrp || 0)}" />
            </div>
            <div class="field-row">
              <label>Offer Price (₹)</label>
              <input type="number" min="0" data-field="price" data-idx="${idx}" value="${Number(product.price || 0)}" />
            </div>
          </div>

          <div class="field-row">
            <label>Short Description</label>
            <input type="text" data-field="shortDesc" data-idx="${idx}" value="${escapeHtml(product.shortDesc)}" />
          </div>

          <div class="field-row">
            <label>Full Description (shown when clicked)</label>
            <textarea data-field="fullDesc" data-idx="${idx}">${escapeHtml(product.fullDesc)}</textarea>
          </div>

          <div class="admin-card-actions">
            <button type="button" class="btn-danger-ghost" data-delete-idx="${idx}">Delete</button>
            <button type="button" class="btn btn-primary btn-sm" data-save-idx="${idx}">Save Item</button>
          </div>
        </div>
      `;

      listEl.appendChild(card);
    });

    listEl.querySelectorAll("[data-field]").forEach((input) => {
      input.addEventListener("input", () => {
        const idx = Number(input.getAttribute("data-idx"));
        const field = input.getAttribute("data-field");
        if (!products[idx]) return;
        if (field === "mrp" || field === "price") {
          products[idx][field] = Number(input.value || 0);
        } else {
          products[idx][field] = input.value;
        }
      });
    });

    listEl.querySelectorAll("[data-upload-idx]").forEach((fileInput) => {
      fileInput.addEventListener("change", () => {
        const idx = Number(fileInput.getAttribute("data-upload-idx"));
        const file = fileInput.files?.[0];
        if (file) void handlePhotoUpload(idx, file);
      });
    });

    listEl.querySelectorAll("[data-save-idx]").forEach((btn) => {
      btn.addEventListener("click", () => void saveProducts());
    });

    listEl.querySelectorAll("[data-delete-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-delete-idx"));
        if (!products[idx]) return;
        products.splice(idx, 1);
        renderProducts();
        void saveProducts();
      });
    });
  }

  document.getElementById("addProductBtn")?.addEventListener("click", () => {
    const newId = "item-" + Date.now().toString(36);
    products.unshift({
      id: newId,
      type: "physical",
      badgeLabel: "3D Print",
      title: "New 3D Printed Product",
      mrp: 499,
      price: 299,
      image: "images/batman-figure.jpg",
      mesh: "clip",
      accent: "#52525b",
      shortDesc: "Custom 3D-printed product from MINIGIFS.",
      fullDesc: "High-precision 3D-printed item produced in India on Bambu Lab A1 Combo.",
      specs: {
        Material: "PLA+",
        Dispatch: "2 Business Days",
      },
      variants: {
        Edition: ["Standard"],
      },
      priceModifier: {},
    });
    renderProducts();
    showToast("New product slot added! Upload your real photo and click Save.");
  });

  document.getElementById("saveAllBtn")?.addEventListener("click", () => void saveProducts());

  document.getElementById("exportDataBtn")?.addEventListener("click", () => {
    products.forEach((p) => {
      p.badgeLabel = TYPE_BADGE_MAP[p.type] || "3D Print";
    });
    const content = [
      `window.STORE_CONFIG = ${JSON.stringify(window.STORE_CONFIG, null, 2)};\n`,
      `window.INDIAN_STATES = ${JSON.stringify(window.INDIAN_STATES, null, 2)};\n`,
      `window.PRODUCTS = ${JSON.stringify(products, null, 2)};\n`,
    ].join("\n");
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "data.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Downloaded updated js/data.js file.");
  });

  function renderActivityData(data) {
    const visits = data?.visits || [];
    const subscribers = data?.subscribers || [];
    const orders = data?.orders || [];
    updateStats({ visits, subscribers, orders });

    const visitEl = document.getElementById("visitLogList");
    const subEl = document.getElementById("subscriberLogList");
    const orderEl = document.getElementById("orderLogList");

    if (visitEl) {
      if (visits.length === 0) {
        visitEl.innerHTML = '<div class="log-empty">No visits recorded yet. Open the Storefront to see visit status.</div>';
      } else {
        visitEl.innerHTML = visits
          .slice()
          .reverse()
          .slice(0, 40)
          .map(
            (v) => `
            <div class="log-entry">
              <div class="log-entry-head">
                <span>${escapeHtml(v.page || "Storefront Visit")}</span>
                <span>${escapeHtml(v.authStatus || "Guest (Not Logged In)")}</span>
              </div>
              <div class="log-entry-meta">${escapeHtml(new Date(v.time).toLocaleString())} • ${escapeHtml(v.device || "")}</div>
            </div>
          `
          )
          .join("");
      }
    }

    if (subEl) {
      if (subscribers.length === 0) {
        subEl.innerHTML = '<div class="log-empty">No Gmail sign-ins recorded yet.</div>';
      } else {
        subEl.innerHTML = subscribers
          .slice()
          .reverse()
          .slice(0, 40)
          .map(
            (s) => `
            <div class="log-entry">
              <div class="log-entry-head">
                <span>${escapeHtml(s.name || "Visitor")}</span>
                <span>${escapeHtml(s.email || "")}</span>
              </div>
              <div class="log-entry-meta">${escapeHtml(s.method || "Gmail Sign-Up")} • ${escapeHtml(new Date(s.time).toLocaleString())}</div>
            </div>
          `
          )
          .join("");
      }
    }

    if (orderEl) {
      if (orders.length === 0) {
        orderEl.innerHTML = '<div class="log-empty">No checkout orders recorded yet.</div>';
      } else {
        orderEl.innerHTML = orders
          .slice()
          .reverse()
          .slice(0, 40)
          .map(
            (o) => `
            <div class="log-entry">
              <div class="log-entry-head">
                <span>${escapeHtml(o.orderId || "Order")} — ${escapeHtml(o.name || "Customer")}</span>
                <span>₹${Number(o.total || 0).toLocaleString("en-IN")} (${escapeHtml(o.payMethod || "UPI")})</span>
              </div>
              <div class="log-entry-meta">${escapeHtml(o.email || "")} • ${escapeHtml(new Date(o.time).toLocaleString())}</div>
            </div>
          `
          )
          .join("");
      }
    }
  }

  function renderActivityFromStorage() {
    let visits = [];
    let subscribers = [];
    let orders = [];
    try {
      visits = JSON.parse(localStorage.getItem(ACTIVITY_KEY) || "[]");
      subscribers = JSON.parse(localStorage.getItem(SUBSCRIBERS_KEY) || "[]");
      orders = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    } catch {
      // ignore
    }
    renderActivityData({ visits, subscribers, orders });
  }

  document.getElementById("refreshActivityBtn")?.addEventListener("click", () => {
    void checkLocalServer();
    showToast("Refreshed activity log.");
  });

  document.getElementById("clearActivityBtn")?.addEventListener("click", async () => {
    try {
      localStorage.removeItem(ACTIVITY_KEY);
      localStorage.removeItem(SUBSCRIBERS_KEY);
      localStorage.removeItem(ORDERS_KEY);
    } catch {
      // ignore
    }
    if (localServerConnected) {
      try {
        await fetch("/minigifs/api/clear-activity", { method: "POST" });
      } catch {
        // ignore
      }
    }
    renderActivityData({ visits: [], subscribers: [], orders: [] });
    showToast("Activity log cleared.");
  });

  document.querySelectorAll("[data-admin-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-admin-tab");
      document.querySelectorAll("[data-admin-tab]").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      document.getElementById("panelProducts")?.classList.toggle("hidden", target !== "products");
      document.getElementById("panelActivity")?.classList.toggle("hidden", target !== "activity");
      document.getElementById("panelSecurity")?.classList.toggle("hidden", target !== "security");
      if (target === "activity") void checkLocalServer();
    });
  });

  // Check if already unlocked in this tab session
  let unlocked = false;
  try {
    unlocked = sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
  } catch {
    unlocked = false;
  }
  setUnlocked(unlocked);
})();
