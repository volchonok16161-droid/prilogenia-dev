/* Separate OOGO (База) administration panel.
 * Visibility is derived only from the verified Supabase profile.
 * The database RPC and RLS policies remain the authorization boundary.
 */
(function (global) {
  "use strict";

  // Checklist iframes reuse the parent session and must not create another panel.
  if (global.parent && global.parent !== global) return;

  var button, overlay, body, statusNode;
  var loading = false;

  function authApi() {
    return global.TMHAuth && global.TMHAuth.client ? global.TMHAuth : null;
  }

  function isAdmin() {
    var auth = authApi();
    return !!(auth && auth.profile && (auth.profile.role === "admin" || auth.profile.role === "developer"));
  }

  function node(tag, className, value) {
    var item = document.createElement(tag);
    if (className) item.className = className;
    if (value !== undefined && value !== null) item.textContent = String(value);
    return item;
  }

  function addStyle() {
    if (document.getElementById("oogoAdminStyles")) return;
    var style = node("style");
    style.id = "oogoAdminStyles";
    style.textContent = [
      "#oogoAdminButton{position:fixed;right:16px;bottom:18px;z-index:4800;display:none;border:0;border-radius:24px;padding:12px 17px;background:#124f83;color:#fff;font:600 14px system-ui;box-shadow:0 4px 16px #0003;cursor:pointer}",
      "#oogoAdminOverlay{position:fixed;inset:0;z-index:4900;display:none;align-items:center;justify-content:center;padding:3vh 3vw;background:#071827a8}",
      "#oogoAdminOverlay.open{display:flex}",
      "#oogoAdminPanel{display:flex;flex-direction:column;width:min(1040px,96vw);max-height:94vh;background:var(--panel,#fff);color:var(--ink,#16324f);border:1px solid var(--line,#cfe0f0);border-radius:14px;overflow:hidden;box-shadow:0 18px 60px #0005}",
      "#oogoAdminHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-bottom:1px solid var(--line,#cfe0f0)}",
      "#oogoAdminHeader h2{margin:0;font-size:18px}",
      "#oogoAdminActions{display:flex;gap:8px;flex-wrap:wrap}",
      "#oogoAdminActions button{border:1px solid var(--line,#cfe0f0);border-radius:8px;padding:8px 12px;background:var(--panel2,#f2f7fc);color:inherit;font:600 13px system-ui;cursor:pointer}",
      "#oogoAdminBody{overflow:auto;padding:16px 18px}",
      "#oogoAdminStatus{font-size:13px;color:var(--ink-dim,#6d84a0);margin-bottom:12px}",
      ".oogo-admin-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:16px}",
      ".oogo-admin-stat,.oogo-admin-center{border:1px solid var(--line,#cfe0f0);border-radius:10px;padding:12px;background:var(--panel2,#f2f7fc)}",
      ".oogo-admin-stat b{display:block;font-size:23px;margin-bottom:3px}",
      ".oogo-admin-stat span,.oogo-admin-muted{font-size:12px;color:var(--ink-dim,#6d84a0)}",
      ".oogo-admin-centers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:20px}",
      ".oogo-admin-center h3{margin:0 0 7px;font-size:15px}",
      ".oogo-admin-center p{margin:3px 0;font-size:13px}",
      ".oogo-admin-progress{width:100%;border-collapse:collapse;font-size:12px}",
      ".oogo-admin-progress th,.oogo-admin-progress td{text-align:left;padding:8px 7px;border-bottom:1px solid var(--line,#cfe0f0);vertical-align:top}",
      ".oogo-admin-progress th{position:sticky;top:0;background:var(--panel,#fff)}",
      "@media(max-width:620px){.oogo-admin-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.oogo-admin-stat{padding:9px 7px}.oogo-admin-stat b{font-size:18px}.oogo-admin-centers{grid-template-columns:1fr}#oogoAdminHeader{align-items:flex-start}#oogoAdminHeader h2{font-size:16px}.oogo-admin-progress{min-width:620px}}"
    ].join("");
    document.head.appendChild(style);
  }

  function build() {
    if (button) return;
    addStyle();
    button = node("button", "", "🏢 Управление ГЦ");
    button.id = "oogoAdminButton";
    button.type = "button";
    button.addEventListener("click", function () {
      overlay.classList.add("open");
      refresh();
    });

    overlay = node("div");
    overlay.id = "oogoAdminOverlay";
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) overlay.classList.remove("open");
    });

    var panel = node("section");
    panel.id = "oogoAdminPanel";
    var header = node("div");
    header.id = "oogoAdminHeader";
    header.appendChild(node("h2", "", "Администрирование ГЦ · ООГО (База)"));
    var actions = node("div");
    actions.id = "oogoAdminActions";
    var refreshButton = node("button", "", "Обновить");
    refreshButton.type = "button";
    refreshButton.addEventListener("click", refresh);
    var closeButton = node("button", "", "Закрыть");
    closeButton.type = "button";
    closeButton.addEventListener("click", function () { overlay.classList.remove("open"); });
    actions.appendChild(refreshButton);
    actions.appendChild(closeButton);
    header.appendChild(actions);
    panel.appendChild(header);

    body = node("div");
    body.id = "oogoAdminBody";
    statusNode = node("div");
    statusNode.id = "oogoAdminStatus";
    statusNode.textContent = "Загрузка данных…";
    body.appendChild(statusNode);
    panel.appendChild(body);
    overlay.appendChild(panel);
    document.body.appendChild(button);
    document.body.appendChild(overlay);
  }

  function addStat(container, number, label) {
    var card = node("div", "oogo-admin-stat");
    card.appendChild(node("b", "", number));
    card.appendChild(node("span", "", label));
    container.appendChild(card);
  }

  function render(membership, progress) {
    var centers = Array.isArray(membership) ? membership : (membership && membership.centers) || [];
    var updates = Array.isArray(progress) ? progress : [];
    body.replaceChildren(statusNode);
    statusNode.textContent = "Данные получены из Supabase. Доступ проверен по роли аккаунта.";
    var totalAccounts = centers.reduce(function (sum, center) {
      return sum + ((center.accounts || []).length);
    }, 0);
    var enabled = centers.filter(function (center) { return center.enabled; }).length;

    var stats = node("div", "oogo-admin-stats");
    addStat(stats, centers.length, "ГЦ в системе");
    addStat(stats, totalAccounts, "Аккаунтов ГЦ");
    addStat(stats, enabled, "ГЦ с включённым планом");
    body.appendChild(stats);

    function addProvisionForm(title, action, fields, successText) {
      var form = node("form", "oogo-admin-center");
      form.style.display = "grid";
      form.style.gap = "9px";
      form.style.marginBottom = "14px";
      var heading = node("h3", "", title);
      form.appendChild(heading);
      var inputs = {};
      fields.forEach(function (field) {
        var label = node("label", "oogo-admin-muted", field.label);
        label.style.display = "grid";
        label.style.gap = "4px";
        var input = node("input");
        input.type = field.type || "text";
        input.autocomplete = field.type === "password" ? "new-password" : "off";
        input.required = true;
        input.minLength = field.type === "password" ? 10 : 2;
        input.maxLength = field.type === "password" ? 128 : 120;
        input.placeholder = field.placeholder;
        input.style.cssText = "width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line,#cfe0f0);border-radius:8px;background:var(--panel,#fff);color:inherit;font:14px system-ui";
        label.appendChild(input);
        form.appendChild(label);
        inputs[field.key] = input;
      });
      var submit = node("button", "", action === "create-center" ? "Создать ГЦ" : "Создать аккаунт ООГО");
      submit.type = "submit";
      submit.style.cssText = "border:0;border-radius:8px;padding:10px 14px;background:#124f83;color:white;font:600 14px system-ui;cursor:pointer";
      form.appendChild(submit);
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (submit.disabled) return;
        submit.disabled = true;
        submit.textContent = "Создание…";
        try {
          var auth = authApi();
          var result = await auth.client.functions.invoke("create-center", {
            body: {
              action: action,
              name: inputs.name ? inputs.name.value.trim() : undefined,
              password: inputs.password.value
            }
          });
          if (result.error) {
            var detail = result.data && result.data.error ? result.data.error : result.error.message;
            throw new Error(detail || "Ошибка создания аккаунта");
          }
          if (result.data && result.data.error) throw new Error(result.data.error);
          form.replaceChildren(node("h3", "", successText));
          await refresh();
        } catch (error) {
          statusNode.textContent = "Не удалось выполнить операцию: " + (error.message || "ошибка");
        } finally {
          submit.disabled = false;
          submit.textContent = action === "create-center" ? "Создать ГЦ" : "Создать аккаунт ООГО";
        }
      });
      body.appendChild(form);
    }

    // Provision an account for one of the centers already imported into this project.
    var accountForm = node("form", "oogo-admin-center");
    accountForm.style.display = "grid";
    accountForm.style.gap = "9px";
    accountForm.style.marginBottom = "14px";
    accountForm.appendChild(node("h3", "", "Создать аккаунт для существующего ГЦ"));
    var centerSelect = node("select");
    centerSelect.required = true;
    centerSelect.style.cssText = "width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line,#cfe0f0);border-radius:8px;background:var(--panel,#fff);color:inherit;font:14px system-ui";
    centerSelect.appendChild(node("option", "", "Выберите ГЦ"));
    centerSelect.options[0].value = "";
    centers.forEach(function (center) {
      var option = node("option", "", center.center || center.center_name || "ГЦ");
      option.value = center.centerId || center.id || "";
      centerSelect.appendChild(option);
    });
    accountForm.appendChild(centerSelect);
    var accountPasswordLabel = node("label", "oogo-admin-muted", "Первоначальный пароль (10–128 символов)");
    accountPasswordLabel.style.display = "grid";
    accountPasswordLabel.style.gap = "4px";
    var accountPassword = node("input");
    accountPassword.type = "password";
    accountPassword.autocomplete = "new-password";
    accountPassword.required = true;
    accountPassword.minLength = 10;
    accountPassword.maxLength = 128;
    accountPassword.placeholder = "Задайте пароль сотрудника ГЦ";
    accountPassword.style.cssText = "width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line,#cfe0f0);border-radius:8px;background:var(--panel,#fff);color:inherit;font:14px system-ui";
    accountPasswordLabel.appendChild(accountPassword);
    accountForm.appendChild(accountPasswordLabel);
    var accountSubmit = node("button", "", "Создать аккаунт ГЦ");
    accountSubmit.type = "submit";
    accountSubmit.style.cssText = "border:0;border-radius:8px;padding:10px 14px;background:#124f83;color:white;font:600 14px system-ui;cursor:pointer";
    accountForm.appendChild(accountSubmit);
    accountForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (accountSubmit.disabled) return;
      accountSubmit.disabled = true;
      accountSubmit.textContent = "Создание…";
      try {
        var provision = await authApi().client.functions.invoke("create-center", {
          body: { action: "create-center-account", centerId: centerSelect.value, password: accountPassword.value }
        });
        if (provision.error) {
          var detail = provision.data && provision.data.error ? provision.data.error : provision.error.message;
          throw new Error(detail || "Ошибка создания аккаунта");
        }
        if (provision.data && provision.data.error) throw new Error(provision.data.error);
        accountForm.replaceChildren(node("h3", "", "Аккаунт для ГЦ «" + (provision.data.center.name || "ГЦ") + "» успешно создан"));
        await refresh();
      } catch (error) {
        statusNode.textContent = "Не удалось создать аккаунт: " + (error.message || "ошибка");
      } finally {
        accountSubmit.disabled = false;
        accountSubmit.textContent = "Создать аккаунт ГЦ";
      }
    });
    body.appendChild(accountForm);

    addProvisionForm("Добавить новый ГЦ", "create-center", [
      { key: "name", label: "Название ГЦ (это будет логин)", placeholder: "Например, ГЦ Новосибирск" },
      { key: "password", label: "Первоначальный пароль (не менее 10 символов)", type: "password", placeholder: "Задайте пароль для ГЦ" }
    ], "ГЦ успешно создан");

    if (authApi() && authApi().profile && authApi().profile.role === "developer") {
      addProvisionForm("Создать отдельный аккаунт ООГО (База)", "create-admin", [
        { key: "password", label: "Первоначальный пароль ООГО (не менее 10 символов)", type: "password", placeholder: "Задайте пароль администратора" }
      ], "Аккаунт ООГО успешно создан");
    }

    body.appendChild(node("h3", "", "Список ГЦ и закреплённые аккаунты"));
    var cards = node("div", "oogo-admin-centers");
    centers.forEach(function (center) {
      var card = node("section", "oogo-admin-center");
      card.appendChild(node("h3", "", center.center || "ГЦ"));
      card.appendChild(node("p", "oogo-admin-muted", center.enabled ? "План включён" : "План не включён"));
      var accounts = center.accounts || [];
      card.appendChild(node("p", "", "Аккаунтов: " + accounts.length));
      accounts.forEach(function (account) {
        card.appendChild(node("p", "", (account.displayName || "Без имени") + " · " + (account.role || "employee")));
      });
      cards.appendChild(card);
    });
    if (!centers.length) cards.appendChild(node("p", "oogo-admin-muted", "Список ГЦ пуст."));
    body.appendChild(cards);

    body.appendChild(node("h3", "", "Последняя активность по чек-листам"));
    var wrap = node("div");
    wrap.style.overflowX = "auto";
    var table = node("table", "oogo-admin-progress");
    var thead = node("thead");
    var headerRow = node("tr");
    ["ГЦ / сотрудник", "Чек-лист", "Серия / №", "Статус", "Готовность", "Последнее изменение"].forEach(function (label) {
      headerRow.appendChild(node("th", "", label));
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);
    var ownerInfo = {};
    centers.forEach(function (center) {
      (center.accounts || []).forEach(function (account) {
        ownerInfo[account.userId] = { center: center.center, name: account.displayName };
      });
    });
    var filterBar = node("div");
    filterBar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px";
    var centerFilter = node("select");
    centerFilter.style.cssText = "padding:8px;border:1px solid var(--line,#cfe0f0);border-radius:8px;background:var(--panel,#fff);color:inherit";
    var allCenters = node("option", "", "Все ГЦ");
    allCenters.value = "";
    centerFilter.appendChild(allCenters);
    var centerNames = [];
    centers.forEach(function (center) { if (center.center && centerNames.indexOf(center.center) < 0) centerNames.push(center.center); });
    centerNames.sort().forEach(function (name) { var option = node("option", "", name); option.value = name; centerFilter.appendChild(option); });
    var statusFilter = node("select");
    statusFilter.style.cssText = centerFilter.style.cssText;
    [["","Все статусы"],["draft","Черновики"],["completed","Завершённые"],["cancelled","Отменённые"]].forEach(function (entry) {
      var option = node("option", "", entry[1]); option.value = entry[0]; statusFilter.appendChild(option);
    });
    filterBar.appendChild(centerFilter); filterBar.appendChild(statusFilter);
    wrap.appendChild(filterBar);
    var tbody = node("tbody");
    function renderUpdates() {
      tbody.replaceChildren();
      var visible = updates.filter(function (item) {
        var owner = ownerInfo[item.owner_id] || {};
        return (!centerFilter.value || owner.center === centerFilter.value) &&
          (!statusFilter.value || item.status === statusFilter.value);
      });
      visible.forEach(function (item) {
        var owner = ownerInfo[item.owner_id] || {};
        var tr = node("tr");
        tr.appendChild(node("td", "", (owner.center || "ГЦ не определён") + " / " + (owner.name || "Аккаунт")));
        tr.appendChild(node("td", "", item.title || item.mode || "—"));
        tr.appendChild(node("td", "", (item.series || "—") + " / " + (item.loco_number || "—")));
        tr.appendChild(node("td", "", item.status === "completed" ? "Завершён" : (item.status === "cancelled" ? "Отменён" : "Черновик")));
        tr.appendChild(node("td", "", String(item.percent || 0) + "%"));
        tr.appendChild(node("td", "", item.updated_at ? new Date(item.updated_at).toLocaleString("ru-RU") : "—"));
        tbody.appendChild(tr);
      });
      if (!visible.length) {
        var empty = node("tr");
        var cell = node("td", "oogo-admin-muted", updates.length ? "По выбранным фильтрам записей нет." : "Пока нет сохранённых чек-листов.");
        cell.colSpan = 6;
        empty.appendChild(cell);
        tbody.appendChild(empty);
      }
    }
    centerFilter.addEventListener("change", renderUpdates);
    statusFilter.addEventListener("change", renderUpdates);
    renderUpdates();
    table.appendChild(tbody);
    wrap.appendChild(table);
    body.appendChild(wrap);
  }

  async function refresh() {
    if (loading || !isAdmin()) return;
    var auth = authApi();
    if (!auth) return;
    loading = true;
    statusNode.textContent = "Загружаем список ГЦ и историю чек-листов…";
    try {
      var results = await Promise.all([
        auth.client.rpc("tmh_test_center_plan_membership_overview"),
        auth.client.from("checklist_records")
          .select("id,center_id,owner_id,mode,title,series,loco_number,status,percent,updated_at,created_at")
          .order("updated_at", { ascending: false })
          .limit(200)
      ]);
      if (results[0].error) throw results[0].error;
      if (results[1].error) throw results[1].error;
      render(results[0].data, results[1].data);
    } catch (error) {
      statusNode.textContent = "Не удалось загрузить административные данные: " + (error && error.message ? error.message : "ошибка");
    } finally {
      loading = false;
    }
  }

  function updateVisibility() {
    if (!button) return;
    button.style.display = isAdmin() ? "block" : "none";
    if (!isAdmin() && overlay) overlay.classList.remove("open");
  }

  function init() {
    build();
    updateVisibility();
    global.addEventListener("tmh-auth-context-changed", updateVisibility);
    var api = authApi();
    if (api && api.client && api.client.auth) {
      api.client.auth.onAuthStateChange(function (event) {
        if (event === "SIGNED_OUT") updateVisibility();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})(window);
