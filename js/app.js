(function () {
  const { STORE_CONFIG, INDIAN_STATES } = window;
  let PRODUCTS = window.PRODUCTS || [];
  try {
    const overrideRaw = localStorage.getItem("minigifs_products_override_v1");
    if (overrideRaw) {
      const parsed = JSON.parse(overrideRaw);
      if (Array.isArray(parsed) && parsed.length > 0) PRODUCTS = parsed;
    }
  } catch {
    // Use window.PRODUCTS default
  }

  const ACCOUNT_KEY = "minigifs_customer_account_v1";

  function loadCustomerAccount() {
    try {
      const raw = localStorage.getItem(ACCOUNT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function recordStorefrontEvent(kind, payload) {
    const entry = {
      time: new Date().toISOString(),
      ...payload,
    };
    try {
      const key =
        kind === "order"
          ? "minigifs_orders_v1"
          : kind === "subscriber"
          ? "minigifs_subscribers_v1"
          : "minigifs_activity_v1";
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.push(entry);
      localStorage.setItem(key, JSON.stringify(prev.slice(-60)));
    } catch {
      // Ignore storage errors
    }
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
      fetch("/minigifs/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, entry }),
      }).catch(() => {});
    }
  }

  let customerAccount = loadCustomerAccount();

  recordStorefrontEvent("visit", {
    page: "MINIGIFS Storefront",
    authStatus: customerAccount?.email ? `Logged In (${customerAccount.email})` : "Guest (Not Logged In)",
    device: navigator.platform || "Web Browser",
  });

  const state = {
    filter: "all",
    search: "",
    cart: loadCart(),
    activeProduct: null,
    selectedOptions: {},
  };

  function loadCart() {
    try {
      const raw = localStorage.getItem("minigifs_india_cart_v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem("minigifs_india_cart_v1", JSON.stringify(state.cart));
    } catch {
      // Ignore storage errors in restricted modes
    }
  }

  function formatINR(amount) {
    return "₹" + Number(amount).toLocaleString("en-IN");
  }

  function renderPricePairHtml(mrp, offerPrice) {
    const mrpHtml =
      mrp && mrp > offerPrice ? `<del class="price-mrp">${formatINR(mrp)}</del>` : "";
    return `${mrpHtml}<span class="price-offer">${formatINR(offerPrice)}</span>`;
  }

  // Brand config hydration (header brand is rendered in PillNav, footer brand in PerCharacterRise)
  const brandHtml = `<span class="brand-dark">${STORE_CONFIG.brandPrefix}</span><span class="brand-light">${STORE_CONFIG.brandSuffix}</span>`;
  const brandEl = document.getElementById("brandName");
  if (brandEl) brandEl.innerHTML = brandHtml;
  const footerSupportEl = document.getElementById("footerSupport");
  if (footerSupportEl) footerSupportEl.textContent = STORE_CONFIG.supportEmail;

  // Footer info modal
  const FOOTER_PAGES = {
    about: {
      title: "About Us",
      body: "MINIGIFS designs and produces 3D-printed toys, keychains, downloadable STL models, and original pocket inventions in India.",
    },
    contact: {
      title: "Contact Us",
      body: `Reach our studio team anytime at ${STORE_CONFIG.supportEmail} for order updates, bulk gifts, or product inquiries.`,
    },
    careers: {
      title: "Careers",
      body: "We collaborate with CAD designers, 3D print engineers, and makers across India. Send your portfolio to support@minigifs.in.",
    },
    support: {
      title: "Contact Support",
      body: `Need help with an order or STL download? Email ${STORE_CONFIG.supportEmail} with your order ID for quick assistance.`,
    },
    shipping: {
      title: "Shipping Policy",
      body: "Physical 3D-printed orders dispatch within 2–3 business days across India. Free shipping applies on orders above ₹1,499.",
    },
    privacy: {
      title: "Privacy Policy",
      body: "We collect only the contact and delivery details needed to fulfill your orders and deliver digital 3D model links securely.",
    },
  };

  const infoModal = document.getElementById("infoModal");
  const infoModalTitle = document.getElementById("infoModalTitle");
  const infoModalBody = document.getElementById("infoModalBody");

  function closeInfoModal() {
    infoModal?.classList.add("hidden");
  }

  document.querySelectorAll("[data-footer-page]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const page = FOOTER_PAGES[link.getAttribute("data-footer-page")];
      if (!page || !infoModal) return;
      infoModalTitle.textContent = page.title;
      infoModalBody.textContent = page.body;
      infoModal.classList.remove("hidden");
    });
  });

  document.getElementById("closeInfoModal")?.addEventListener("click", closeInfoModal);
  document.getElementById("closeInfoBackdrop")?.addEventListener("click", closeInfoModal);

  // Populate Indian States
  const stateSelect = document.getElementById("chkState");
  INDIAN_STATES.forEach((st) => {
    const opt = document.createElement("option");
    opt.value = st;
    opt.textContent = st;
    stateSelect.appendChild(opt);
  });

  // Catalog rendering
  const productGrid = document.getElementById("productGrid");

  function getFilteredProducts() {
    const q = state.search.trim().toLowerCase();
    return PRODUCTS.filter((p) => {
      const matchType = state.filter === "all" || p.type === state.filter;
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.badgeLabel.toLowerCase().includes(q);
      return matchType && matchQuery;
    });
  }

  function badgeClass(type) {
    if (type === "digital") return "badge badge-digital";
    if (type === "invention") return "badge badge-invention";
    return "badge badge-physical";
  }

  function renderCatalog() {
    const items = getFilteredProducts();
    productGrid.innerHTML = "";

    if (items.length === 0) {
      productGrid.innerHTML =
        '<div class="cart-empty" style="grid-column: 1 / -1;">No matching 3D products or models found. Try clearing your search filter.</div>';
      return;
    }

    items.forEach((product) => {
      const card = document.createElement("article");
      card.className = "product-card";
      card.setAttribute("data-popover", product.id);
      card.setAttribute("tabindex", "0");
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `${product.title}, Offer price ${formatINR(product.price)}`);

      card.innerHTML = `
        <div class="card-preview">
          <img src="${product.image}" alt="${product.title}" class="product-photo" loading="lazy" />
        </div>
        <div class="card-body">
          <h3 class="card-title">${product.title}</h3>
          <div class="card-price-row">
            ${renderPricePairHtml(product.mrp, product.price)}
          </div>
        </div>
      `;

      productGrid.appendChild(card);
    });

    productGrid.querySelectorAll(".product-card[data-popover]").forEach((card) => {
      const openCard = () => {
        const previewEl = card.querySelector(".card-preview") || card;
        openMorphingPopover(card.getAttribute("data-popover"), previewEl);
      };
      card.addEventListener("click", openCard);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openCard();
        }
      });
    });
  }

  // Combined Filter dropdown & nav links
  const catalogFilter = document.getElementById("catalogFilter");
  const filterToggleBtn = document.getElementById("filterToggleBtn");
  const filterMenu = document.getElementById("filterMenu");

  function setFilterMenuOpen(isOpen) {
    if (!filterMenu || !filterToggleBtn) return;
    filterMenu.classList.toggle("hidden", !isOpen);
    filterToggleBtn.setAttribute("aria-expanded", String(isOpen));
  }

  filterToggleBtn?.addEventListener("click", () => {
    const isClosed = filterMenu?.classList.contains("hidden");
    setFilterMenuOpen(Boolean(isClosed));
  });

  function setFilter(nextFilter) {
    if (!nextFilter) return;
    state.filter = nextFilter;
    document.querySelectorAll(".filter-option[data-filter]").forEach((btn) => {
      const active = btn.getAttribute("data-filter") === nextFilter;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    renderCatalog();
    window.dispatchEvent(new CustomEvent("minigifs:filterchange", { detail: { filter: nextFilter } }));
  }

  window.MiniGifsApp = { setFilter };

  document.querySelectorAll(".filter-option[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.getAttribute("data-filter"));
      setFilterMenuOpen(false);
    });
  });

  document.addEventListener("pointerdown", (e) => {
    if (catalogFilter && !catalogFilter.contains(e.target)) {
      setFilterMenuOpen(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && filterMenu && !filterMenu.classList.contains("hidden")) {
      setFilterMenuOpen(false);
      filterToggleBtn?.focus();
    }
  });

  document.querySelectorAll("[data-nav-filter]").forEach((link) => {
    link.addEventListener("click", () => {
      setFilter(link.getAttribute("data-nav-filter"));
    });
  });

  const searchInput = document.getElementById("searchInput");
  const searchToggleBtn = document.getElementById("searchToggleBtn");
  const searchPopover = document.getElementById("searchPopover");
  const glassSearch = document.getElementById("glassSearch");

  function setSearchOpen(isOpen) {
    if (!searchPopover || !searchToggleBtn) return;
    searchPopover.classList.toggle("hidden", !isOpen);
    searchToggleBtn.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      setTimeout(() => searchInput?.focus(), 0);
    }
  }

  searchToggleBtn?.addEventListener("click", () => {
    const isClosed = searchPopover?.classList.contains("hidden");
    setSearchOpen(Boolean(isClosed));
  });

  document.addEventListener("pointerdown", (e) => {
    if (glassSearch && !glassSearch.contains(e.target)) {
      setSearchOpen(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && searchPopover && !searchPopover.classList.contains("hidden")) {
      setSearchOpen(false);
      searchToggleBtn?.focus();
    }
  });

  searchInput?.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderCatalog();
  });

  // MorphingPopover HD Image Box
  const morphPopover = document.getElementById("morphingPopover");
  const morphPopoverCard = document.getElementById("morphPopoverCard");
  let popoverProduct = null;

  function openMorphingPopover(productId, triggerEl) {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product || !morphPopover || !morphPopoverCard) return;
    popoverProduct = product;

    const fromRect = triggerEl?.getBoundingClientRect?.();

    const popBadge = document.getElementById("popoverBadge");
    popBadge.className = badgeClass(product.type);
    popBadge.textContent = product.badgeLabel;
    document.getElementById("popoverTitle").textContent = product.title;
    const popImg = document.getElementById("popoverImage");
    popImg.src = product.image;
    popImg.alt = product.title;
    document.getElementById("popoverPrice").innerHTML = renderPricePairHtml(product.mrp, product.price);
    const firstKey = Object.keys(product.specs)[0];
    document.getElementById("popoverMeta").textContent = `${product.shortDesc} (${firstKey}: ${product.specs[firstKey]})`;

    morphPopover.classList.remove("hidden");

    if (fromRect && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const toRect = morphPopoverCard.getBoundingClientRect();
      const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
      const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
      const sx = Math.max(0.45, fromRect.width / Math.max(toRect.width, 1));
      const sy = Math.max(0.45, fromRect.height / Math.max(toRect.height, 1));
      morphPopoverCard.animate(
        [
          { opacity: 0.6, transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})` },
          { opacity: 1, transform: "translate3d(0, 0, 0) scale(1, 1)" },
        ],
        { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" }
      );
    }
  }

  function closeMorphingPopover() {
    morphPopover?.classList.add("hidden");
    popoverProduct = null;
  }

  document.getElementById("closeMorphPopover")?.addEventListener("click", closeMorphingPopover);
  document.getElementById("closePopoverBackdrop")?.addEventListener("click", closeMorphingPopover);
  document.getElementById("popoverDetailsBtn")?.addEventListener("click", () => {
    const id = popoverProduct?.id;
    closeMorphingPopover();
    if (id) openProductModal(id);
  });
  document.getElementById("popoverAddBtn")?.addEventListener("click", () => {
    const product = popoverProduct;
    if (!product) return;
    const defaults = {};
    Object.entries(product.variants || {}).forEach(([k, vals]) => {
      defaults[k] = vals[0];
    });
    closeMorphingPopover();
    addToCart(product, defaults);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && morphPopover && !morphPopover.classList.contains("hidden")) {
      closeMorphingPopover();
    }
  });

  // Product Detail Modal (Photo + Optional 3D Inspector)
  const productModal = document.getElementById("productModal");
  const modalCanvas = document.getElementById("modalCanvas");
  const modalImage = document.getElementById("modalImage");
  const modalViewerFooter = document.getElementById("modalViewerFooter");
  const modalTabPhoto = document.getElementById("modalTabPhoto");
  const modalTab3D = document.getElementById("modalTab3D");
  let modalViewer = null;

  function setModalMediaMode(mode) {
    const show3D = mode === "3d";
    modalTabPhoto.classList.toggle("active", !show3D);
    modalTab3D.classList.toggle("active", show3D);
    modalImage.classList.toggle("hidden", show3D);
    modalCanvas.classList.toggle("hidden", !show3D);
    modalViewerFooter.classList.toggle("hidden", !show3D);
  }

  modalTabPhoto.addEventListener("click", () => setModalMediaMode("photo"));
  modalTab3D.addEventListener("click", () => {
    setModalMediaMode("3d");
    if (!modalViewer && state.activeProduct) {
      const wire = document.getElementById("modalWireframe").checked;
      modalViewer = window.MeshViewer3D.createViewer(modalCanvas, {
        mesh: state.activeProduct.mesh,
        accent: state.activeProduct.accent,
        wireframe: wire,
      });
    }
  });

  function computeConfiguredPrice(product, chosenOptions) {
    let price = product.price;
    const mod = product.priceModifier || {};
    Object.values(chosenOptions).forEach((val) => {
      if (mod[val]) price += mod[val];
    });
    return price;
  }

  function openProductModal(productId) {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return;
    state.activeProduct = product;
    state.selectedOptions = {};
    Object.entries(product.variants || {}).forEach(([k, vals]) => {
      state.selectedOptions[k] = vals[0];
    });

    document.getElementById("modalBadge").className = badgeClass(product.type);
    document.getElementById("modalBadge").textContent = product.badgeLabel;
    document.getElementById("modalTitle").textContent = product.title;
    document.getElementById("modalDesc").textContent = product.fullDesc;

    const specsEl = document.getElementById("modalSpecs");
    specsEl.innerHTML = Object.entries(product.specs)
      .map(
        ([k, v]) =>
          `<div class="spec-item"><small>${k}</small><strong>${v}</strong></div>`
      )
      .join("");

    renderModalOptions();
    updateModalPrice();

    productModal.classList.remove("hidden");
    if (modalViewer) {
      modalViewer.destroy();
      modalViewer = null;
    }
    modalImage.src = product.image;
    modalImage.alt = product.title;
    setModalMediaMode("photo");
  }

  function renderModalOptions() {
    const container = document.getElementById("modalOptions");
    const product = state.activeProduct;
    container.innerHTML = "";

    Object.entries(product.variants || {}).forEach(([group, values]) => {
      const wrap = document.createElement("div");
      wrap.className = "option-group";
      wrap.innerHTML = `<label>${group}</label><div class="option-pills"></div>`;
      const pills = wrap.querySelector(".option-pills");

      values.forEach((val) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-pill" + (state.selectedOptions[group] === val ? " active" : "");
        btn.textContent = val;
        btn.addEventListener("click", () => {
          state.selectedOptions[group] = val;
          renderModalOptions();
          updateModalPrice();
        });
        pills.appendChild(btn);
      });

      container.appendChild(wrap);
    });
  }

  function updateModalPrice() {
    const product = state.activeProduct;
    const total = computeConfiguredPrice(product, state.selectedOptions);
    const extra = total - product.price;
    const configuredMrp = product.mrp ? product.mrp + extra : null;
    document.getElementById("modalPrice").innerHTML = renderPricePairHtml(configuredMrp, total);
  }

  function closeProductModal() {
    productModal.classList.add("hidden");
    if (modalViewer) {
      modalViewer.destroy();
      modalViewer = null;
    }
  }

  document.getElementById("closeProductModal").addEventListener("click", closeProductModal);
  productModal.querySelector("[data-close-modal]").addEventListener("click", closeProductModal);
  document.getElementById("modalWireframe").addEventListener("change", (e) => {
    if (modalViewer) modalViewer.setWireframe(e.target.checked);
  });

  document.getElementById("modalAddBtn").addEventListener("click", () => {
    if (!state.activeProduct) return;
    addToCart(state.activeProduct, { ...state.selectedOptions });
    closeProductModal();
  });

  // Cart Logic
  function addToCart(product, options) {
    const optionText = Object.entries(options)
      .map(([k, v]) => `${k}: ${v}`)
      .join(" • ");
    const unitPrice = computeConfiguredPrice(product, options);
    const key = product.id + "::" + optionText;

    const existing = state.cart.find((item) => item.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        key,
        id: product.id,
        type: product.type,
        title: product.title,
        optionText,
        unitPrice,
        qty: 1,
        stlName: product.stlName || null,
      });
    }
    saveCart();
    renderCart();
    openCartDrawer();
  }

  function updateCartQty(key, delta) {
    const item = state.cart.find((i) => i.key === key);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      state.cart = state.cart.filter((i) => i.key !== key);
    }
    saveCart();
    renderCart();
  }

  function removeCartItem(key) {
    state.cart = state.cart.filter((i) => i.key !== key);
    saveCart();
    renderCart();
  }

  function cartHasPhysical() {
    return state.cart.some((item) => item.type !== "digital");
  }

  function cartHasDigital() {
    return state.cart.some((item) => item.type === "digital" || (item.optionText && item.optionText.includes("STL")));
  }

  function renderCart() {
    const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
    document.getElementById("cartCount").textContent = count;

    const list = document.getElementById("cartItems");
    const summary = document.getElementById("cartSummary");
    const confirmBox = document.getElementById("orderConfirmation");

    confirmBox.classList.add("hidden");

    if (state.cart.length === 0) {
      list.innerHTML = '<div class="cart-empty">Your cart is empty. Add 3D prints, STL models, or inventions to begin.</div>';
      summary.classList.add("hidden");
      return;
    }

    list.innerHTML = "";
    state.cart.forEach((item) => {
      const row = document.createElement("div");
      row.className = "cart-row";
      row.innerHTML = `
        <div class="cart-row-top">
          <strong>${item.title}</strong>
          <span>${formatINR(item.unitPrice * item.qty)}</span>
        </div>
        <div class="cart-row-meta">${item.optionText || "Standard"}</div>
        <div class="cart-row-bottom">
          <div class="qty-controls">
            <button type="button" class="qty-btn" data-dec="${item.key}">−</button>
            <span>${item.qty}</span>
            <button type="button" class="qty-btn" data-inc="${item.key}">+</button>
          </div>
          <button type="button" class="remove-btn" data-remove="${item.key}">Remove</button>
        </div>
      `;
      list.appendChild(row);
    });

    list.querySelectorAll("[data-dec]").forEach((b) =>
      b.addEventListener("click", () => updateCartQty(b.getAttribute("data-dec"), -1))
    );
    list.querySelectorAll("[data-inc]").forEach((b) =>
      b.addEventListener("click", () => updateCartQty(b.getAttribute("data-inc"), 1))
    );
    list.querySelectorAll("[data-remove]").forEach((b) =>
      b.addEventListener("click", () => removeCartItem(b.getAttribute("data-remove")))
    );

    const subtotal = state.cart.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
    const hasPhysical = cartHasPhysical();
    const shipping =
      !hasPhysical || subtotal >= STORE_CONFIG.freeShippingThresholdINR
        ? 0
        : STORE_CONFIG.standardShippingINR;
    const total = subtotal + shipping;

    document.getElementById("summarySubtotal").textContent = formatINR(subtotal);
    document.getElementById("summaryShipping").textContent =
      shipping === 0 ? "FREE" : formatINR(shipping);
    document.getElementById("summaryTotal").textContent = formatINR(total);

    // Toggle address fields and COD availability
    const physFields = document.getElementById("physicalAddressFields");
    physFields.classList.toggle("hidden", !hasPhysical);
    physFields.querySelectorAll("input, select").forEach((el) => {
      el.required = hasPhysical;
    });

    const hasDigital = cartHasDigital();
    const codOption = document.getElementById("codOption");
    const codRadio = document.getElementById("codRadio");
    const codNote = document.getElementById("codNote");
    if (hasDigital) {
      codOption.classList.add("disabled");
      codRadio.disabled = true;
      if (codRadio.checked) {
        document.querySelector('input[name="payMethod"][value="upi"]').checked = true;
      }
      codNote.textContent = "(Unavailable with digital STL models)";
    } else {
      codOption.classList.remove("disabled");
      codRadio.disabled = false;
      codNote.textContent = "(India physical delivery)";
    }

    summary.classList.remove("hidden");
  }

  // Cart Drawer Open / Close
  const cartDrawer = document.getElementById("cartDrawer");
  function openCartDrawer() {
    cartDrawer.classList.remove("hidden");
  }
  function closeCartDrawer() {
    cartDrawer.classList.add("hidden");
  }
  document.getElementById("openCartBtn").addEventListener("click", openCartDrawer);
  document.getElementById("closeCartBtn").addEventListener("click", closeCartDrawer);
  document.getElementById("closeCartBackdrop").addEventListener("click", closeCartDrawer);

  // Checkout Submission (Demo)
  document.getElementById("checkoutForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (cartHasPhysical()) {
      const pin = document.getElementById("chkPincode").value.trim();
      if (!/^[1-9][0-9]{5}$/.test(pin)) {
        alert("Please enter a valid 6-digit Indian pincode.");
        return;
      }
    }

    const name = document.getElementById("chkName").value.trim();
    const email = document.getElementById("chkEmail").value.trim();
    const payMethod = document.querySelector('input[name="payMethod"]:checked').value.toUpperCase();
    const orderId = "MG-IN-" + Math.floor(100000 + Math.random() * 900000);
    const orderSubtotal = state.cart.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
    const orderShipping =
      !cartHasPhysical() || orderSubtotal >= STORE_CONFIG.freeShippingThresholdINR
        ? 0
        : STORE_CONFIG.standardShippingINR;
    recordStorefrontEvent("order", {
      orderId,
      name,
      email,
      payMethod,
      total: orderSubtotal + orderShipping,
    });

    const digitalItems = state.cart.filter((i) => i.stlName);

    document.getElementById("cartItems").innerHTML = "";
    document.getElementById("cartSummary").classList.add("hidden");

    const confirmBox = document.getElementById("orderConfirmation");
    document.getElementById("orderConfirmText").textContent =
      `Thank you, ${name}! Order ${orderId} (${payMethod}) has been recorded in this demo storefront. Receipt sent to ${email}.`;

    const downloadsBox = document.getElementById("digitalDownloadsBox");
    if (digitalItems.length > 0) {
      downloadsBox.classList.remove("hidden");
      downloadsBox.innerHTML =
        "<strong>Instant 3D Model Downloads (Sample STL):</strong>" +
        digitalItems
          .map(
            (item) =>
              `<a class="download-link" data-dl-stl="${item.stlName}">Download ${item.stlName}</a>`
          )
          .join("");
      downloadsBox.querySelectorAll("[data-dl-stl]").forEach((link) => {
        link.addEventListener("click", () => triggerSampleStlDownload(link.getAttribute("data-dl-stl")));
      });
    } else {
      downloadsBox.classList.add("hidden");
    }

    state.cart = [];
    saveCart();
    document.getElementById("cartCount").textContent = "0";
    confirmBox.classList.remove("hidden");
  });

  function triggerSampleStlDownload(filename) {
    const sampleAsciiStl = [
      "solid minigifs_sample",
      "  facet normal 0 0 1",
      "    outer loop",
      "      vertex 0 0 0",
      "      vertex 20 0 0",
      "      vertex 0 20 0",
      "    endloop",
      "  endfacet",
      "endsolid minigifs_sample",
    ].join("\n");
    const blob = new Blob([sampleAsciiStl], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  document.getElementById("resetAfterOrderBtn").addEventListener("click", () => {
    renderCart();
    closeCartDrawer();
  });

  // Customer Account / Gmail Login Modal
  const openAccountBtn = document.getElementById("openAccountBtn");
  const accountStatusDot = document.getElementById("accountStatusDot");
  const accountModal = document.getElementById("accountModal");
  const accountLoginForm = document.getElementById("accountLoginForm");
  const accountSignedInBox = document.getElementById("accountSignedInBox");
  const accountError = document.getElementById("accountError");

  function syncAccountUi() {
    const signedIn = Boolean(customerAccount?.email);
    accountStatusDot?.classList.toggle("hidden", !signedIn);
    if (signedIn) {
      accountLoginForm?.classList.add("hidden");
      accountSignedInBox?.classList.remove("hidden");
      document.getElementById("accountModalTitle").textContent = "Your Account";
      document.getElementById("accountModalSub").textContent = "Signed in with Gmail for MINIGIFS.";
      const displayName = customerAccount.name || customerAccount.email.split("@")[0];
      document.getElementById("signedInName").textContent = displayName;
      document.getElementById("signedInEmail").textContent = customerAccount.email;
      document.getElementById("accountAvatarLetter").textContent = (displayName[0] || "M").toUpperCase();

      const chkName = document.getElementById("chkName");
      const chkEmail = document.getElementById("chkEmail");
      if (chkName && !chkName.value && customerAccount.name) chkName.value = customerAccount.name;
      if (chkEmail && !chkEmail.value) chkEmail.value = customerAccount.email;
    } else {
      accountLoginForm?.classList.remove("hidden");
      accountSignedInBox?.classList.add("hidden");
      document.getElementById("accountModalTitle").textContent = "Sign in with Gmail";
      document.getElementById("accountModalSub").textContent =
        "Enter your Gmail ID to sign up for MINIGIFS updates, order updates, and faster checkout.";
    }
  }

  function closeAccountModal() {
    accountModal?.classList.add("hidden");
    accountError?.classList.add("hidden");
  }

  openAccountBtn?.addEventListener("click", () => {
    openAccountBtn.classList.remove("is-clicked");
    void openAccountBtn.offsetWidth;
    openAccountBtn.classList.add("is-clicked");
    syncAccountUi();
    accountModal?.classList.remove("hidden");
  });

  document.getElementById("closeAccountModal")?.addEventListener("click", closeAccountModal);
  document.getElementById("closeAccountBackdrop")?.addEventListener("click", closeAccountModal);

  accountLoginForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const rawName = (document.getElementById("accName")?.value || "").trim();
    const rawGmail = (document.getElementById("accGmail")?.value || "").trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(rawGmail)) {
      if (accountError) {
        accountError.textContent = "Please enter a valid @gmail.com address (e.g. name@gmail.com).";
        accountError.classList.remove("hidden");
      }
      return;
    }
    accountError?.classList.add("hidden");
    customerAccount = {
      name: rawName || rawGmail.split("@")[0],
      email: rawGmail,
      signedInAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify(customerAccount));
    } catch {
      // ignore
    }
    recordStorefrontEvent("subscriber", {
      name: customerAccount.name,
      email: customerAccount.email,
      method: "Gmail Sign-Up",
    });
    recordStorefrontEvent("visit", {
      page: "MINIGIFS Storefront (Signed In)",
      authStatus: `Logged In (${customerAccount.email})`,
      device: navigator.platform || "Web Browser",
    });
    syncAccountUi();
  });

  document.getElementById("accountSignOutBtn")?.addEventListener("click", () => {
    customerAccount = null;
    try {
      localStorage.removeItem(ACCOUNT_KEY);
    } catch {
      // ignore
    }
    syncAccountUi();
  });

  // Initialize
  syncAccountUi();
  renderCatalog();
  renderCart();
})();
