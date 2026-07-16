(function () {
  const menu = window.LABAREDA_MENU;
  const cartKey = "labareda-cart-v3";
  let cart = normalizeCart(loadCart());
  let currentProduct = null;
  let modalQty = 1;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  setupNavigation();
  setupCartControls();
  persistCart();

  if (menu) {
    renderCatalog();
    setupProductDialog();
    setupCheckout();
  }

  updateCartUI();

  function setupNavigation() {
    const toggle = $("[data-nav-toggle]");
    const nav = $("[data-site-nav]");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", () => {
      nav.classList.toggle("is-open");
    });

    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) nav.classList.remove("is-open");
    });
  }

  function renderCatalog() {
    renderProducts("savory");
    renderProducts("sweet");
    renderEdges();
    renderDrinks();
    setupFilters();
  }

  function renderProducts(category) {
    const list = $(`[data-product-list="${category}"]`);
    if (!list) return;

    const products = menu.products.filter((product) => product.category === category);
    list.innerHTML = products
      .map(
        (product) => `
          <button class="product-card" type="button" data-product-id="${product.id}">
            <img src="${product.image}" alt="${escapeHtml(product.name)}" width="1024" height="1024" loading="lazy" />
            <span class="product-card__body">
              <span class="price-tag">${formatMoney(product.basePriceCents)}</span>
              <strong>${escapeHtml(product.name)}</strong>
              <span class="product-tags">
                <span>${product.slices} fatias</span>
                <span>${product.minFlavors} a ${product.maxFlavors} sabores</span>
              </span>
              <p>${escapeHtml(product.description)}</p>
            </span>
          </button>
        `
      )
      .join("");

    $$("[data-product-id]", list).forEach((button) => {
      button.addEventListener("click", () => openProduct(button.dataset.productId));
    });
  }

  function renderEdges() {
    const list = $("[data-edge-list]");
    if (!list) return;

    list.innerHTML = menu.edges
      .map(
        (edge) => `
          <article class="edge-card">
            <strong>${escapeHtml(edge.name)}</strong>
            <span>${formatMoney(edge.priceCents)}</span>
          </article>
        `
      )
      .join("");
  }

  function renderDrinks() {
    const list = $("[data-drink-list]");
    if (!list) return;

    list.innerHTML = menu.drinks
      .map(
        (drink) => `
          <article class="drink-card">
            <div class="drink-card__top">
              <strong>${escapeHtml(drink.name)}</strong>
              <span class="price-tag">${drink.pricePending ? "A confirmar" : formatMoney(drink.priceCents)}</span>
            </div>
            <p>Refrigerante de 2 litros para acompanhar seu pedido.</p>
            <button class="button button--ghost" type="button" data-drink-id="${drink.id}">Adicionar</button>
          </article>
        `
      )
      .join("");

    $$("[data-drink-id]", list).forEach((button) => {
      button.addEventListener("click", () => addDrink(button.dataset.drinkId));
    });
  }

  function setupFilters() {
    const chips = $$("[data-filter]");
    const sections = $$("[data-section]");
    if (!chips.length || !sections.length) return;

    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const filter = chip.dataset.filter;
        chips.forEach((item) => item.classList.toggle("is-active", item === chip));
        sections.forEach((section) => {
          section.hidden = filter !== "all" && section.dataset.section !== filter;
        });
      });
    });
  }

  function setupProductDialog() {
    const dialog = $("[data-product-dialog]");
    const closeButton = $("[data-dialog-close]");
    const addButton = $("[data-add-pizza]");
    const minus = $("[data-modal-qty-minus]");
    const plus = $("[data-modal-qty-plus]");
    if (!dialog) return;

    closeButton?.addEventListener("click", () => closeDialog(dialog));
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });

    minus?.addEventListener("click", () => {
      modalQty = Math.max(1, modalQty - 1);
      updateModalTotal();
    });

    plus?.addEventListener("click", () => {
      modalQty += 1;
      updateModalTotal();
    });

    addButton?.addEventListener("click", addCurrentPizza);
  }

  function openProduct(productId) {
    currentProduct = menu.products.find((product) => product.id === productId);
    if (!currentProduct) return;

    modalQty = 1;
    const dialog = $("[data-product-dialog]");
    const flavors = getFlavorsForProduct(currentProduct);
    const image = $("[data-modal-image]");
    const flavorList = $("[data-flavor-list]");
    const edgeList = $("[data-modal-edge-options]");
    const drinkList = $("[data-modal-drink-options]");

    if (image) {
      image.src = currentProduct.image;
      image.alt = currentProduct.name;
    }

    setText("[data-modal-kicker]", `Pizza ${currentProduct.type}`);
    setText("[data-modal-title]", currentProduct.name);
    setText("[data-modal-description]", currentProduct.description);
    setText("[data-modal-size]", `Tamanho ${currentProduct.size}`);
    setText("[data-modal-slices]", `${currentProduct.slices} fatias`);
    setText("[data-modal-price]", formatMoney(currentProduct.basePriceCents));
    setText("[data-flavor-rule]", `Escolha de ${currentProduct.minFlavors} a ${currentProduct.maxFlavors}`);
    setText("[data-flavor-feedback]", "");

    if (flavorList) {
      flavorList.innerHTML = flavors
        .map((flavor) => {
          const extra = flavor.additionalPriceCents ? ` + ${formatMoney(flavor.additionalPriceCents)}` : "";
          return `
            <label class="flavor-option">
              <input type="checkbox" value="${flavor.id}" data-flavor-checkbox />
              <span>
                <strong>${escapeHtml(flavor.name)}${extra}</strong>
                <span>${escapeHtml(flavor.description)}</span>
              </span>
            </label>
          `;
        })
        .join("");

      $$("[data-flavor-checkbox]", flavorList).forEach((checkbox) => {
        checkbox.addEventListener("change", () => handleFlavorChange(checkbox));
      });
    }

    if (edgeList) {
      edgeList.innerHTML = menu.edges
        .map(
          (edge, index) => `
            <label class="edge-option">
              <input type="radio" name="pizza-edge" value="${edge.id}" ${index === 0 ? "checked" : ""} />
              <span>
                <strong>${escapeHtml(edge.name)}</strong>
                <span>${formatMoney(edge.priceCents)}</span>
              </span>
            </label>
          `
        )
        .join("");
      $$('input[name="pizza-edge"]', edgeList).forEach((input) => {
        input.addEventListener("change", updateModalTotal);
      });
    }

    if (drinkList) {
      drinkList.innerHTML = menu.drinks
        .map(
          (drink) => `
            <label class="modal-drink-option">
              <input type="checkbox" value="${drink.id}" data-modal-drink-checkbox>
              <span>
                <strong>${escapeHtml(drink.name)}</strong>
                <span>${drink.pricePending ? "Preço a confirmar" : formatMoney(drink.priceCents)} - opcional</span>
              </span>
            </label>
          `
        )
        .join("");

      $$("[data-modal-drink-checkbox]", drinkList).forEach((checkbox) => {
        checkbox.addEventListener("change", updateModalTotal);
      });
    }

    const notes = $("[data-modal-notes]");
    if (notes) notes.value = "";

    updateModalTotal();
    openDialog(dialog);
  }

  function handleFlavorChange(checkbox) {
    const selected = getSelectedFlavorIds();
    if (selected.length > currentProduct.maxFlavors) {
      checkbox.checked = false;
      setText("[data-flavor-feedback]", `Essa pizza permite no máximo ${currentProduct.maxFlavors} sabores.`);
      return;
    }

    const count = getSelectedFlavorIds().length;
    const remaining = currentProduct.maxFlavors - count;
    const message =
      count < currentProduct.minFlavors
        ? `Escolha pelo menos ${currentProduct.minFlavors} sabor.`
        : remaining > 0
          ? `Você ainda pode escolher ${remaining} sabor${remaining > 1 ? "es" : ""}.`
          : "Limite de sabores atingido.";
    setText("[data-flavor-feedback]", message);
    updateModalTotal();
  }

  function addCurrentPizza() {
    if (!currentProduct) return;
    const selectedFlavors = getSelectedFlavors();

    if (selectedFlavors.length < currentProduct.minFlavors) {
      setText("[data-flavor-feedback]", `Escolha pelo menos ${currentProduct.minFlavors} sabor.`);
      return;
    }

    const edge = getSelectedEdge();
    const notes = $("[data-modal-notes]")?.value.trim() || "";

    addOrMergeCartItem({
      id: createId(),
      kind: "pizza",
      productId: currentProduct.id,
      name: currentProduct.name,
      type: currentProduct.type,
      size: currentProduct.size,
      slices: currentProduct.slices,
      basePriceCents: currentProduct.basePriceCents,
      flavors: selectedFlavors,
      edge,
      quantity: modalQty,
      notes
    });

    getSelectedModalDrinks().forEach((drink) => {
      addOrMergeCartItem(createDrinkCartItem(drink, 1));
    });

    persistCart();
    updateCartUI();
    closeDialog($("[data-product-dialog]"));
    openCart();
  }

  function addDrink(drinkId) {
    const drink = menu.drinks.find((item) => item.id === drinkId);
    if (!drink) return;

    addOrMergeCartItem(createDrinkCartItem(drink, 1));
    persistCart();
    updateCartUI();
    openCart();
  }

  function createDrinkCartItem(drink, quantity = 1) {
    return {
      id: createId(),
      kind: "drink",
      drinkId: drink.id,
      name: drink.name,
      unitPriceCents: drink.priceCents,
      pricePending: Boolean(drink.pricePending),
      quantity
    };
  }

  function addOrMergeCartItem(newItem) {
    deduplicateCart();

    const key = getCartItemKey(newItem);
    const existing = cart.find((item) => getCartItemKey(item) === key);

    if (existing) {
      existing.quantity += newItem.quantity;
      return;
    }

    cart.push(newItem);
  }

  function deduplicateCart() {
    const seen = new Map();
    cart = cart.filter((item) => {
      const key = getCartItemKey(item);
      if (seen.has(key)) {
        seen.get(key).quantity += item.quantity;
        return false;
      }
      seen.set(key, item);
      return true;
    });
  }

  function setupCartControls() {
    $$("[data-cart-open]").forEach((button) => button.addEventListener("click", openCart));
    $$("[data-cart-close]").forEach((button) => button.addEventListener("click", closeCart));

    const drawer = $("[data-cart-drawer]");
    drawer?.addEventListener("click", (event) => {
      if (event.target === drawer) closeCart();
    });

    const items = $("[data-cart-items]");
    items?.addEventListener("click", (event) => {
      const action = event.target.closest("[data-cart-action]");
      if (!action) return;
      updateCartItem(action.dataset.cartId, action.dataset.cartAction);
    });

    $("[data-checkout-open]")?.addEventListener("click", () => {
      if (!cart.length) return;
      closeCart();
      openDialog($("[data-checkout-dialog]"));
    });

    $("[data-clear-cart]")?.addEventListener("click", () => {
      cart = [];
      persistCart();
      updateCartUI();
    });
  }

  function openCart() {
    const drawer = $("[data-cart-drawer]");
    if (!drawer) return;
    drawer.classList.add("is-open");
    drawer.inert = false;
  }

  function closeCart() {
    const drawer = $("[data-cart-drawer]");
    if (!drawer) return;
    drawer.classList.remove("is-open");
    drawer.inert = true;
  }

  function updateCartItem(id, action) {
    const item = cart.find((entry) => entry.id === id);
    if (!item) return;

    if (action === "increase") item.quantity += 1;
    if (action === "decrease") item.quantity -= 1;
    if (action === "remove" || item.quantity <= 0) {
      cart = cart.filter((entry) => entry.id !== id);
    }

    persistCart();
    updateCartUI();
  }

  function updateCartUI() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const total = getCartTotal();
    const pending = cart.some((item) => item.pricePending);

    $$("[data-cart-count]").forEach((node) => {
      node.textContent = String(count);
    });

    $$("[data-cart-total], [data-cart-total-short]").forEach((node) => {
      node.textContent = pending ? `${formatMoney(total)} + confirmar` : formatMoney(total);
    });

    $$(".mobile-cart-button").forEach((button) => {
      button.hidden = count === 0;
    });

    const note = $("[data-cart-pending-note]");
    if (note) note.hidden = !pending;

    const checkoutButton = $("[data-checkout-open]");
    if (checkoutButton) checkoutButton.disabled = cart.length === 0;

    const clearButton = $("[data-clear-cart]");
    if (clearButton) clearButton.hidden = cart.length === 0;

    renderCartItems();
  }

  function renderCartItems() {
    const list = $("[data-cart-items]");
    if (!list) return;

    if (!cart.length) {
      list.innerHTML = `<p class="empty-cart">Seu carrinho está vazio.</p>`;
      return;
    }

    list.innerHTML = cart.map((item) => renderCartItem(item)).join("");
  }

  function renderCartItem(item) {
    const subtotal = getItemSubtotal(item);
    const subtotalLabel = item.pricePending ? "Preço a confirmar" : formatMoney(subtotal);
    const details =
      item.kind === "pizza"
        ? `
          <p><strong>Sabores:</strong> ${item.flavors.map((flavor) => escapeHtml(flavor.name)).join(", ")}</p>
          <p><strong>Borda:</strong> ${escapeHtml(item.edge.name)}</p>
          ${getPremiumText(item) ? `<p><strong>Adicionais:</strong> ${getPremiumText(item)}</p>` : ""}
          ${item.notes ? `<p><strong>Observações:</strong> ${escapeHtml(item.notes)}</p>` : ""}
        `
        : `<p>Bebida adicionada ao pedido.</p>`;

    return `
      <article class="cart-item">
        <div class="cart-item__top">
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <small>${item.kind === "pizza" ? `${escapeHtml(item.size)} - ${escapeHtml(item.type)}` : "Bebida"}</small>
          </div>
          <strong>${subtotalLabel}</strong>
        </div>
        ${details}
        <div class="cart-item__actions">
          <div class="stepper">
            <button type="button" data-cart-action="decrease" data-cart-id="${item.id}">-</button>
            <strong>${item.quantity}</strong>
            <button type="button" data-cart-action="increase" data-cart-id="${item.id}">+</button>
          </div>
          <button class="text-button" type="button" data-cart-action="remove" data-cart-id="${item.id}">Remover</button>
        </div>
      </article>
    `;
  }

  function setupCheckout() {
    const dialog = $("[data-checkout-dialog]");
    const form = $("[data-checkout-form]");
    const closeButton = $("[data-checkout-close]");
    const addressField = $("[data-address-field]");
    const changeField = $("[data-change-field]");
    if (!dialog || !form) return;

    closeButton?.addEventListener("click", () => closeDialog(dialog));
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });

    form.addEventListener("change", () => {
      const data = new FormData(form);
      const isDelivery = data.get("fulfillment") === "Entrega";
      const isMoney = data.get("payment") === "Dinheiro";
      if (addressField) addressField.hidden = !isDelivery;
      if (changeField) changeField.hidden = !isMoney;
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!cart.length) return;

      const data = new FormData(form);
      const customer = {
        name: String(data.get("customerName") || "").trim(),
        fulfillment: String(data.get("fulfillment") || "Retirada"),
        address: String(data.get("address") || "").trim(),
        payment: String(data.get("payment") || ""),
        changeFor: String(data.get("changeFor") || "").trim(),
        generalNotes: String(data.get("generalNotes") || "").trim()
      };

      if (!customer.name) {
        form.reportValidity();
        return;
      }

      if (customer.fulfillment === "Entrega" && !customer.address) {
        const address = form.elements.address;
        address?.setCustomValidity("Informe o endereço para entrega.");
        form.reportValidity();
        address?.setCustomValidity("");
        return;
      }

      const message = buildWhatsappMessage(customer);
      const url = `https://wa.me/${menu.company.whatsapp}?text=${encodeURIComponent(message)}`;
      window.open(url, "_blank", "noopener");
    });
  }

  function buildWhatsappMessage(customer) {
    const pizzaItems = cart.filter((item) => item.kind === "pizza");
    const drinkItems = cart.filter((item) => item.kind === "drink");
    const pending = cart.some((item) => item.pricePending);
    const totalLabel = pending ? `${formatMoney(getCartTotal())} + itens com preço a confirmar` : formatMoney(getCartTotal());
    const lines = [
      "Olá, vim pelo cardápio digital da Labareda Pizzaria e gostaria de fazer este pedido:",
      "",
      "PEDIDO:",
      ""
    ];

    pizzaItems.forEach((item) => {
      lines.push(`${item.name}`);
      lines.push("Sabores:");
      item.flavors.forEach((flavor) => lines.push(`- ${flavor.name}`));
      lines.push("");
      lines.push("Borda:");
      lines.push(`- ${item.edge.name}`);

      const premium = getPremiumText(item, false);
      if (premium) {
        lines.push("");
        lines.push("Adicionais:");
        premium.split(", ").forEach((entry) => lines.push(`- ${entry}`));
      }

      lines.push("");
      lines.push("Quantidade:");
      lines.push(`- ${item.quantity}`);

      if (item.notes) {
        lines.push("");
        lines.push("Observações:");
        lines.push(`- ${item.notes}`);
      }

      lines.push("");
      lines.push(`Subtotal: ${formatMoney(getItemSubtotal(item))}`);
      lines.push("");
    });

    if (drinkItems.length) {
      lines.push("Bebidas:");
      drinkItems.forEach((item) => {
        const price = item.pricePending ? "preço a confirmar" : formatMoney(getItemSubtotal(item));
        lines.push(`- ${item.quantity} ${item.name} (${price})`);
      });
      lines.push("");
    }

    lines.push("TOTAL:");
    lines.push(totalLabel);
    lines.push("");
    lines.push("DADOS DO CLIENTE:");
    lines.push(`Nome: ${customer.name}`);
    lines.push(`Entrega ou retirada: ${customer.fulfillment}`);
    lines.push(`Endereço: ${customer.fulfillment === "Entrega" ? customer.address : "-"}`);
    lines.push(`Pagamento: ${customer.payment}`);
    lines.push(`Troco: ${customer.payment === "Dinheiro" ? customer.changeFor || "-" : "-"}`);

    if (customer.generalNotes) {
      lines.push(`Observações gerais: ${customer.generalNotes}`);
    }

    return lines.join("\n");
  }

  function getFlavorsForProduct(product) {
    return product.category === "sweet" ? menu.sweetFlavors : menu.savoryFlavors;
  }

  function getSelectedFlavorIds() {
    return $$("[data-flavor-checkbox]:checked").map((input) => input.value);
  }

  function getSelectedFlavors() {
    if (!currentProduct) return [];
    const selectedIds = getSelectedFlavorIds();
    return getFlavorsForProduct(currentProduct)
      .filter((flavor) => selectedIds.includes(flavor.id))
      .map((flavor) => ({
        id: flavor.id,
        name: flavor.name,
        description: flavor.description,
        additionalPriceCents: flavor.additionalPriceCents || 0
      }));
  }

  function getSelectedModalDrinks() {
    const selectedIds = $$("[data-modal-drink-checkbox]:checked").map((input) => input.value);
    return menu.drinks.filter((drink) => selectedIds.includes(drink.id));
  }

  function getSelectedEdge() {
    const selectedId = $('input[name="pizza-edge"]:checked')?.value || "sem-borda";
    const edge = menu.edges.find((entry) => entry.id === selectedId) || menu.edges[0];
    return { id: edge.id, name: edge.name, priceCents: edge.priceCents };
  }

  function updateModalTotal() {
    if (!currentProduct) return;
    setText("[data-modal-qty]", String(modalQty));
    const flavorExtras = getSelectedFlavors().reduce((sum, flavor) => sum + (flavor.additionalPriceCents || 0), 0);
    const edge = getSelectedEdge();
    const selectedDrinks = getSelectedModalDrinks();
    const drinkExtras = selectedDrinks.reduce((sum, drink) => sum + (drink.pricePending ? 0 : drink.priceCents), 0);
    const drinksPending = selectedDrinks.some((drink) => drink.pricePending);
    const unit = currentProduct.basePriceCents + edge.priceCents + flavorExtras;
    const total = unit * modalQty + drinkExtras;
    setText("[data-modal-total]", drinksPending ? `${formatMoney(total)} + bebida a confirmar` : formatMoney(total));
  }

  function getPremiumText(item, asHtml = true) {
    if (item.kind !== "pizza") return "";
    return item.flavors
      .filter((flavor) => flavor.additionalPriceCents)
      .map((flavor) => {
        const text = `${flavor.name} ${formatMoney(flavor.additionalPriceCents)}`;
        return asHtml ? escapeHtml(text) : text;
      })
      .join(", ");
  }

  function getItemUnitPrice(item) {
    if (item.kind === "drink") return item.pricePending ? 0 : item.unitPriceCents;
    const flavors = item.flavors.reduce((sum, flavor) => sum + (flavor.additionalPriceCents || 0), 0);
    return item.basePriceCents + item.edge.priceCents + flavors;
  }

  function getItemSubtotal(item) {
    return getItemUnitPrice(item) * item.quantity;
  }

  function getCartTotal() {
    return cart.reduce((sum, item) => sum + getItemSubtotal(item), 0);
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }

  function formatMoney(cents) {
    return (cents / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function setText(selector, text) {
    const node = $(selector);
    if (node) node.textContent = text;
  }

  function normalizeCart(items) {
    if (!Array.isArray(items)) return [];

    return items.reduce((normalized, item) => {
      const safeItem = sanitizeCartItem(item);
      if (!safeItem) return normalized;

      const key = getCartItemKey(safeItem);
      const existing = normalized.find((entry) => getCartItemKey(entry) === key);
      if (existing) {
        existing.quantity += safeItem.quantity;
      } else {
        normalized.push(safeItem);
      }

      return normalized;
    }, []);
  }

  function sanitizeCartItem(item) {
    if (!item || typeof item !== "object") return null;

    const quantity = Math.max(1, Number.parseInt(item.quantity, 10) || 1);

    if (item.kind === "pizza") {
      if (!item.productId || !item.edge || !Array.isArray(item.flavors) || !item.flavors.length) return null;
      return {
        ...item,
        id: item.id || createId(),
        quantity,
        notes: item.notes || "",
        flavors: item.flavors.map((flavor) => ({
          id: flavor.id || flavor.name,
          name: flavor.name || flavor.id,
          description: flavor.description || "",
          additionalPriceCents: Number(flavor.additionalPriceCents) || 0
        })),
        edge: {
          id: item.edge.id || item.edge.name,
          name: item.edge.name || item.edge.id,
          priceCents: Number(item.edge.priceCents) || 0
        }
      };
    }

    if (item.kind === "drink") {
      if (!item.drinkId && !item.name) return null;
      return {
        ...item,
        id: item.id || createId(),
        drinkId: item.drinkId || item.name,
        name: item.name || item.drinkId,
        unitPriceCents: Number(item.unitPriceCents) || 0,
        pricePending: Boolean(item.pricePending),
        quantity
      };
    }

    return null;
  }

  function getCartItemKey(item) {
    if (item.kind === "drink") {
      return `drink:${item.drinkId || item.name}`;
    }

    const flavorKey = (item.flavors || [])
      .map((flavor) => flavor.id || flavor.name)
      .sort()
      .join("|");
    const edgeKey = item.edge?.id || item.edge?.name || "";
    const notesKey = (item.notes || "").trim().toLowerCase();

    return `pizza:${item.productId}:${edgeKey}:${flavorKey}:${notesKey}`;
  }

  function loadCart() {
    try {
      const stored = localStorage.getItem(cartKey);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      return [];
    }
  }

  function persistCart() {
    localStorage.setItem(cartKey, JSON.stringify(cart));
  }

  function createId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }
})();
