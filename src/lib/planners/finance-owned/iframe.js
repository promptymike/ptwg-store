// Loaded as a classic script in the sandbox, after the base planner scripts.
(() => {
  const byId = id => document.getElementById(id);
  const slug = "planer-finansow";
  const modal = byId("transaction-modal");
  const type = byId("tm-type");
  const category = byId("tm-category");
  const amount = byId("tm-amount");
  const description = byId("tm-desc");

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(label, action, className = "fo-chip") {
    const node = element("button", className, label);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function frequent(items, key) {
    const counts = new Map();
    for (const item of items) {
      const id = key(item);
      const entry = counts.get(id) || { item, count: 0 };
      entry.count++;
      counts.set(id, entry);
    }
    return [...counts.values()].sort((a, b) => b.count - a.count);
  }

  function installStart() {
    const firstVisit = transactions.length === 0;
    if (!firstVisit && budgets.length) return;
    const panel = element("section", "fo-start");
    byId("spending-forecast").before(panel);
    function dismiss() {
      // Wait until the parent has persisted the preference before confirming dismissal.
      function confirmed(event) {
        if (event.source !== window.parent || event.data?.type !== "finance:hidden" || event.data.slug !== slug) return;
        window.removeEventListener("message", confirmed);
        panel.remove();
      }
      window.addEventListener("message", confirmed);
      window.parent.postMessage({ type: "finance:hide", slug }, "*");
    }
    function render() {
      if (!panel.isConnected) return;
      panel.replaceChildren();
      const expenses = transactions.filter(t => t.type === "expense" && expenseCategories.includes(t.category));
      const popular = frequent(expenses, t => t.category)[0]?.item.category;
      function budget() {
        openBudgetModal();
        byId("bm-category").value = popular || "Jedzenie";
        byId("bm-limit").focus();
      }
      if (!firstVisit) {
        if (budgets.length) { panel.remove(); return; }
        panel.classList.add("fo-hint");
        panel.append(button(popular ? "Ustaw limit · " + popular : "Ustaw pierwszy limit", budget, "fo-link"),
          button("Pomiń", dismiss, "fo-dismiss"));
        return;
      }

      const steps = [
        ["Dodaj miesięczny przychód", transactions.some(t => t.type === "income"), () => openTransactionModal("income")],
        ["Ustaw pierwszy limit", budgets.length > 0, budget],
        ["Zapisz pierwszy wydatek", expenses.length > 0, () => openTransactionModal("expense")],
      ];
      const done = steps.filter(step => step[1]).length;
      if (done === steps.length) { panel.remove(); return; }
      const header = element("div", "fo-heading");
      header.append(element("h2", "", "60 sekund na start"), element("span", "", done + "/3"),
        button("Ukryj", dismiss, "fo-dismiss"));
      const list = element("div", "fo-steps");
      for (const [label, complete, action] of steps) {
        const step = button(label, action, "fo-step");
        step.disabled = complete;
        step.prepend(element("span", "", complete ? "✓" : ""));
        list.append(step);
      }
      panel.append(header, list);
    }
    render();
    let previous = [transactions.length, budgets.length];
    document.addEventListener("click", () => {
      if (!panel.isConnected || (transactions.length === previous[0] && budgets.length === previous[1])) return;
      previous = [transactions.length, budgets.length];
      render();
    });
  }

  function installPresets() {
    const form = modal.querySelector(".modal-content");
    const presets = element("div", "fo-presets");
    const repeats = element("div", "fo-repeats");
    const increments = element("div", "fo-increments");
    const grid = form.querySelector(".form-grid");
    grid.before(repeats, presets);
    grid.after(increments);
    amount.inputMode = byId("bm-limit").inputMode = "decimal";
    description.placeholder = "Opcjonalnie, domyślnie kategoria";
    for (const label of form.querySelectorAll("label")) {
      label.htmlFor = label.parentElement.querySelector("select,input").id;
    }
    const choices = [
      ["Jedzenie", "Jedzenie"], ["Paliwo", "Transport"], ["Kawa", "Jedzenie"],
      ["Zakupy", "Zakupy"], ["Dom", "Dom"], ["Transport", "Transport"],
    ];
    let suggested = "";
    function resetPreset() {
      if (description.value === suggested) description.value = "";
      suggested = "";
      for (const chip of presets.children) chip.setAttribute("aria-pressed", "false");
      repeats.hidden = presets.hidden = type.value !== "expense";
    }
    category.addEventListener("change", resetPreset);
    type.addEventListener("change", resetPreset);
    for (const [label, value] of choices) {
      const chip = button(label, () => {
        resetPreset();
        category.value = value;
        description.value = suggested = label;
        chip.setAttribute("aria-pressed", "true");
        amount.focus();
      });
      presets.append(chip);
    }
    for (const delta of [10, 20, 50]) {
      increments.append(button("+" + delta + " zł", () => {
        amount.value = String((Math.round(Number(amount.value) * 100) + delta * 100) / 100);
        amount.focus();
      }));
    }

    function renderRepeats() {
      repeats.replaceChildren();
      const own = transactions.filter(t => t.type === "expense" && !t.fromRecurring
        && expenseCategories.includes(t.category) && t.amount > 0);
      if (own.length < 3) return;
      const top = frequent(own, t => JSON.stringify([t.category, t.description, t.amount]))
        .filter(entry => entry.count >= 2).slice(0, 3);
      if (!top.length) return;
      repeats.append(element("span", "", "Dodaj ponownie"));
      for (const { item } of top) {
        repeats.append(button((item.description || item.category) + " · " + PLN(item.amount), () => {
          if (!modal.classList.contains("active") || type.value !== "expense") return;
          category.value = item.category;
          description.value = item.description || item.category;
          amount.value = String(item.amount);
          byId("tm-date").value = localDateKey();
          byId("tm-goal").value = "";
          handleAddTransactionModal();
        }));
      }
    }

    const open = window.openTransactionModal;
    window.openTransactionModal = (kind = "expense") => {
      type.value = kind;
      open();
      amount.value = description.value = "";
      resetPreset();
      renderRepeats();
      form.scrollTop = 0;
      if (kind === "income") amount.focus();
    };
    const save = window.handleAddTransactionModal;
    window.handleAddTransactionModal = () => {
      // The base handler closes synchronously on success. A stale second click is ignored.
      if (modal.classList.contains("active")) save();
    };
  }

  function start(event) {
    if (window.parent === window || event.source !== window.parent || event.data?.type !== "finance:start" || event.data.slug !== slug) return;
    window.removeEventListener("message", start);
    // Only UI state crosses this channel. Exclude every editing view, dialog and drawer.
    function reportSurface() {
      const idle = byId("dashboard-view").classList.contains("active")
        && !document.querySelector(".modal.active, body.tpl-nav-open")
        && !document.activeElement?.matches("input,textarea,select,[contenteditable]");
      window.parent.postMessage({
        type: "finance:surface", slug, idle, dark: document.body.classList.contains("dark-mode"),
      }, "*");
    }
    const observer = new MutationObserver(reportSurface);
    for (const node of document.querySelectorAll("body, .modal, #dashboard-view")) {
      observer.observe(node, { attributes: true, attributeFilter: ["class"] });
    }
    document.addEventListener("focusin", reportSurface);
    document.addEventListener("focusout", reportSurface);
    reportSurface();
    installPresets();
    if (!event.data.hidden) installStart();
  }
  window.addEventListener("message", start);
})();
