export const APP_ROUTES = Object.freeze({
  checklist: "/prototype/checklist/",
  cabinet: "/prototype/checklist/account.html",
  details: "/prototype/checklist-details.html"
});

function internalPath(target) {
  const url = new URL(String(target || APP_ROUTES.checklist), location.origin);
  if (url.origin !== location.origin) throw new TypeError("Переход за пределы приложения запрещён");
  return url.pathname + url.search + url.hash;
}

export function navigateApp(target, options = {}) {
  const path = internalPath(target);
  if (options.replace === true) location.replace(path);
  else location.assign(path);
  return true;
}

export function backToCabinet() {
  let cameFromCabinet = false;
  try {
    const referrer = new URL(document.referrer);
    cameFromCabinet = referrer.origin === location.origin && /account[.]html$/.test(referrer.pathname);
  } catch {}
  if (cameFromCabinet && history.length > 1) { history.back(); return true; }
  return navigateApp(APP_ROUTES.cabinet, { replace: true });
}

export function installAppNavigation(root = document) {
  if (root.__tmhAppNavigationInstalled) return;
  root.__tmhAppNavigationInstalled = true;
  root.addEventListener("click", event => {
    const target = event.target;
    const back = target?.closest?.("[data-app-back]");
    if (back) { event.preventDefault(); backToCabinet(); return; }
    const control = target?.closest?.("[data-app-navigate]");
    if (!control) return;
    const destination = control.getAttribute("data-app-navigate");
    if (!destination) return;
    event.preventDefault();
    navigateApp(destination);
  });
}

if (typeof window !== "undefined") window.__TMH_APP_NAV__ = { navigate: navigateApp };