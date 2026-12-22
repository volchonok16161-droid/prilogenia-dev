// Версия кэша — увеличивайте при каждом обновлении файлов приложения,
// чтобы пользователи получили свежую версию.
const CACHE_VERSION = 'checklist-cache-v299-legacy-root-entry';
const CHECKLIST_ROUTE_PATH = new URL('./prototype/checklist/', self.registration.scope).pathname;
const CHECKLIST_ROUTE_PATH_NO_SLASH = CHECKLIST_ROUTE_PATH.replace(/\/$/, '');

// Основные файлы приложения ("оболочка"), которые должны быть доступны
// сразу после установки — без них приложение не откроется офлайн.
const APP_SHELL = [
  './',
  './index.html',
  './prototype/checklist/index.html',
  './account.html',
  './prototype/checklist-details.html',
  './checklist-details.html',
  './prototype/app-navigation.js',
  './prototype/app-shell.css',
  './employee-login.html',
  './examples.json',
  './oborudovanie.json',
  './zona_riska.xlsx',
  './prototype/center-checklist-plan.json',
  './prototype/center-plan.js',
  './prototype/center-plan-import.js',
  './prototype/developer-center-monitor.js',
  './prototype/developer-native-review.js',
  './prototype/tayra-notice-template.js',
  './prototype/center-plan-admin.html',
  './instruction.html',
  './manifest.json',
  './prototype/embedded/tt.js',
  './prototype/embedded/bi.js',
  './prototype/embedded/hydro.js',
  './prototype/embedded/complex.js',
  './prototype/checklist-runtime.js',
  './prototype/checklist-runtime-v187.js',
  './prototype/developer-tools-runtime.js',
  './prototype/standalone-patches.js',
  './prototype/checklist-risk-core.js',
  './prototype/checklist-risk-viewer.js',
  './prototype/checklist-risk-assistant.js',
  './prototype/checklist-risk-navigation.js',
  './prototype/offline-vault-crypto.js',
  './prototype/offline-vault-db.js',
  './prototype/offline-vault-session.js',
  './prototype/offline-vault.js',
  './prototype/offline-checklist-store.js',
  './prototype/offline-checklist-instances.js',
  './prototype/offline-sync-runner.js',
  './prototype/offline-sync-coordinator.js',
  './prototype/offline-cloud-mapper.js',
  './prototype/offline-checklist-runtime.js',
  './prototype/offline-checklist-schema.js',
  './prototype/checklist-status.js',
  './prototype/checklist-workflow-status.js',
  './prototype/checklist-detail-timeline.js',
  './prototype/checklist-equipment-details.js',
  './prototype/checklist-document-register.js',
  './prototype/checklist-document-export.js',
  './prototype/checklist-acts.js',
  './prototype/checklist-act-status.js',
  './prototype/checklist-act-ready.js',
  './prototype/checklist-system-act.js',
  './prototype/checklist-technical-report.js',
  './prototype/checklist-act-in-checklist.js',
  './prototype/checklist-act-excel-status.js',
  './prototype/checklist-runtime-v191.js',
  './prototype/app-navigation.js',
  './prototype/checklist-photo-archive.js',
  './prototype/checklist-connection-status.js',
  './prototype/checklist-runtime-v190.js',
  './prototype/checklist-runtime-v189.js',
  './prototype/checklist-runtime-v190.js',
  './prototype/vendor/jszip.min.js',
  './prototype/notification-runtime.js',
  './prototype/supabase-cloud-delete.js',
  './prototype/supabase-auth.js',
  './prototype/supabase-cloud-sync.js',
  './prototype/supabase-cloud-photos.js',
  './prototype/supabase-cloud-backup.js',
  './prototype/supabase-cloud-restore.js',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './img/manufacturer_pcp.jpg',
  './examples/e_11hwbr_ok_mvurndpt.jpg',
  './examples/e_1bsfymh_nok_mw7ky4gj.jpg',
  './examples/e_1bsfymh_ok_mw7kuj7s.jpg',
  './examples/e_1ewky5i_nok_mwae4avk.jpg',
  './examples/e_1ewky5i_ok_mwae270j.jpg',
  './examples/e_1f6kjuh_ok_mw3cskr3.jpg',
  './examples/e_34genw_nok_mw3ctx4g.jpg',
  './examples/e_34genw_ok_mw3cweof.jpg',
  './examples/e_4f4g6q_ok_mw3c1xep.jpg',
  './examples/e_60lj59_nok_mw90im9y.jpg',
  './examples/e_60lj59_ok_mw3bue26.jpg',
  './examples/e_8xwyuc_nok_mw908eo0.jpg',
  './examples/e_8xwyuc_ok_mw3bvqck.jpg',
  './examples/e_97wkjb_nok_mw90eg5z.jpg',
  './examples/e_97wkjb_ok_mw3cr629.jpg',
  './examples/e_9hw68a_nok_mw904sar.jpg',
  './examples/e_9hw68a_ok_mw3cnf1c.jpg',
  './examples/e_bt562a_ok_mw3cyrza.jpg',
  './examples/e_ccb29u_nok_mw3c5tbl.jpg',
  './examples/e_l6lc2o_nok_mw912aau.jpg',
  './examples/e_l6lc2o_ok_mw913qz1.jpg',
  './examples/e_lgkxrn_ok_mw90d5j3.jpg',
  './examples/e_mlo8xh_ok_mwdlfvn9.jpg',
  './examples/e_1t0dv68_ok_mwejlrk5.jpg',
  './examples/e_m0k55l_nok_mw90bijk.jpg',
  './examples/e_m0k55l_ok_mw909xe1.jpg',
  './examples/e_mv5ci4_nok_mw3cke16.jpg',
  './examples/e_mv5ci4_ok_mw3cfvu3.jpg',
  './examples/e_n4ijxh_nok_mw919d1g.jpg',
  './examples/e_n4ijxh_ok_mw917yrw.jpg',
  './examples/e_nf4jw2_nok_mwagxj2x.jpg',
  './examples/e_nf4jw2_ok_mw3c8x03.jpg',
  './examples/e_og93o0_ok_mwaf68eq.jpg',
  './examples/e_tlpx9k_nok_mwaezl2a.jpg',
  './examples/e_tlpx9k_ok_mwaexu18.jpg',
  './examples/e_tnpuzo_nok_mw90wp2u.jpg',
  './examples/e_tnpuzo_ok_mw95gfk0.jpg',
  './examples/e_tvpiyj_nok_mw90mqmv.jpg',
  './examples/e_tvpiyj_ok_mwaf133a.jpg',
  './examples/e_u7p2dm_nok_mwadzp56.jpg',
  './examples/e_u7p2dm_ok_mwady3cq.jpg',
  './examples/e_v9njfe_nok_mw90r79x.jpg',
  './examples/e_v9njfe_ok_mw90szhq.jpg',
  './examples/e_wiqyko_nok_mw90gtnr.jpg',
  './examples/e_wiqyko_ok_mw3caqgz.jpg',
  './examples/e_wsqk9n_nok_mwagw3eh.jpg',
  './examples/e_xcprnl_nok_mw3d1zxm.jpg',
  './examples/e_xt23tv_nok_mw91c917.jpg',
  './examples/e_xt23tv_ok_mw7kw1nl.jpg',
  './examples/e_y6okqi_nok_mw3catkd.jpg',
  './examples/e_ygo6fh_nok_mw3ccza2.jpg',
  './examples/e_ygo6fh_ok_mwaguclv.jpg',
  './examples/e_wiqyko_ok_mwufzgjj.jpg',
  './examples/e_wiqyko_nok_mwufxppp.jpg',
  './examples/e_y6okqi_ok_mwufu16g.jpg',
  './examples/e_y6okqi_nok_mwufr4x7.jpg',
  './examples/e_60lj59_ok_mwuiyowe.jpg',
  './examples/e_60lj59_nok_mwuilz59.jpg',
  './examples/e_8xwyuc_ok_mwuned56.jpg',
  './examples/e_8xwyuc_nok_mwun4z79.jpg',
  './examples/e_ccb29u_ok_mwutx2k7.jpg',
  './examples/e_nf4jw2_ok_mwukoxgw.jpg',
  './examples/e_nf4jw2_nok_mwukqd6g.jpg',
  './examples/e_ygo6fh_ok_mwugbiu3.jpg',
  './examples/e_ygo6fh_nok_mwugda31.jpg',
  './examples/e_mv5ci4_ok_mwukxx0v.jpg',
  './examples/e_mv5ci4_nok_mwukwkk1.jpg',
  './examples/e_9hw68a_ok_mwuna6qa.jpg',
  './examples/e_9hw68a_nok_mwullqsw.jpg',
  './examples/e_97wkjb_ok_mwun8qms.jpg',
  './examples/e_97wkjb_nok_mwun3fim.jpg',
  './examples/e_34genw_nok_mwuptlmw.jpg',
  './examples/e_34genw_ok_mwupvbxg.jpg',
  './examples/e_bt562a_ok_mwuubefj.jpg',
  './examples/e_xcprnl_nok_mwugprm9.jpg',
  './examples/e_xcprnl_ok_mwugo7p4.jpg',
  './examples/e_1bsfymh_nok_mwuu9ps5.jpg',
  './examples/e_lgkxrn_ok_mwuuh65h.jpg',
  './examples/e_lgkxrn_nok_mwuukfrz.jpg',
  './examples/e_tvpiyj_nok_mwul7bm7.jpg',
  './examples/e_tvpiyj_ok_mwul9nqs.jpg',
  './examples/e_v9njfe_nok_mwuliqqy.jpg',
  './examples/e_v9njfe_ok_mwulgudh.jpg',
  './examples/e_tnpuzo_nok_mwuns82h.jpg',
  './examples/e_tnpuzo_ok_mwuntj3z.jpg',
  './examples/e_l6lc2o_nok_mwuup8p1.jpg',
  './examples/e_l6lc2o_ok_mwuulq89.jpg',
  './examples/e_u7p2dm_ok_mwunuw22.jpg',
  './examples/e_u7p2dm_nok_mwunweq9.jpg',
  './examples/e_tlpx9k_ok_mwul33v7.jpg',
  './examples/e_tlpx9k_nok_mwul4z8u.jpg',
  './examples/e_og93o0_ok_mwukjsgf.jpg',
  './examples/e_og93o0_nok_mwukn698.jpg',
  './examples/e_wsqk9n_nok_mwughc1z.jpg',
  './examples/e_wsqk9n_ok_mwugfozn.jpg',
  './examples/e_n54y73_ok_mwukrzpc.jpg',
  './examples/e_n54y73_nok_mwuktuz4.jpg',
  './examples/e_56mq2c_ok_mwujfkc0.jpg',
  './examples/e_56mq2c_nok_mwujjvq6.jpg',
  './examples/e_xmpdck_nok_mwug7o6b.jpg',
  './examples/e_xmpdck_ok_mwug3v7o.jpg',
  './examples/e_x2q5ym_nok_mwugjtxu.jpg',
  './examples/e_x2q5ym_ok_mwuglb7s.jpg',
  './examples/e_majquk_ok_mwuucqff.jpg',
  './examples/e_ml5qt5_ok_mwndhihk.jpg',
  './examples/e_ml5qt5_nok_mwufp2l5.jpg',
  './examples/e_2ugsyx_ok_mwup5t3n.jpg',
  './examples/e_2ugsyx_nok_mwup7k43.jpg',
  './examples/e_20hzw0_ok_mwupe7l0.jpg',
  './examples/e_20hzw0_nok_mwupgwhz.jpg',
  './examples/e_3eg0cv_ok_mwuq02b2.jpg',
  './examples/e_3eg0cv_nok_mwuq6nyb.jpg',
  './examples/e_4se0tq_ok_mwuu7j8a.jpg',
  './examples/e_4se0tq_nok_mwuqhq4h.jpg',
  './examples/e_3yf7qt_ok_mwupmc21.jpg',
  './examples/e_3yf7qt_nok_mwupo4rl.jpg',
  './examples/e_muiy8i_ok_mwuudzcp.jpg',
  './examples/e_muiy8i_nok_mwuufiru.jpg',
  './examples/e_winex8_ok_mwuuxjf8.jpg',
  './examples/e_winex8_nok_mwuuyu4o.jpg',
  './examples/e_x2mmb6_ok_mwuuu8u4.jpg',
  './examples/e_x2mmb6_nok_mwuus1x6.jpg',
  './examples/e_1r1z11y_ok_mwuu0a3k.jpg',
  './examples/e_1r1z11y_nok_mwuu1wwy.jpg',
  './img/manufacturer_nika.jpg'
];

const EXCEL_LIB = './prototype/vendor/exceljs-4.4.0.min.js';

// Only explicitly listed same-origin application assets may enter Cache Storage.
// In particular, API endpoints and user-specific responses must stay network-only.
const APP_SHELL_PATHS = new Set(
  APP_SHELL.map((path) => new URL(path, self.location.href).pathname)
);
// The browser navigates to this clean route, while install precaches its index.html.
APP_SHELL_PATHS.add(new URL('./prototype/checklist/', self.location.href).pathname);
APP_SHELL_PATHS.add(new URL('./prototype/checklist', self.location.href).pathname);

// Критический минимум: без этих двух URL приложение нельзя открыть офлайн.
const RISK_OFFLINE_FILES = ['./zona_riska.xlsx', './oborudovanie.json', './examples.json', './prototype/center-checklist-plan.json'];
// The cabinet, local vault and checklist details must be present in the
// installed offline build, rather than silently becoming optional.
const CABINET_OFFLINE_FILES = [
  './account.html',
  './prototype/checklist/account.html',
  './prototype/center-plan.js',
  './prototype/center-plan-import.js',
  './prototype/developer-center-monitor.js',
  './prototype/developer-native-review.js',
  './employee-login.html',
  './prototype/checklist-details.html',
  './prototype/supabase-auth.js',
  './prototype/checklist-status.js',
  './prototype/checklist-workflow-status.js',
  './prototype/checklist-equipment-details.js',
  './prototype/checklist-acts.js',
  './prototype/checklist-act-status.js',
  './prototype/offline-vault.js',
  './prototype/offline-vault-crypto.js',
  './prototype/offline-vault-db.js',
  './prototype/offline-vault-session.js',
  './prototype/offline-checklist-store.js',
  './prototype/offline-checklist-instances.js',
  './prototype/offline-checklist-schema.js',
  './prototype/offline-cloud-mapper.js',
  './prototype/offline-sync-coordinator.js',
  './prototype/offline-sync-runner.js',
  './prototype/supabase-cloud-sync.js',
  './prototype/supabase-cloud-photos.js',
  './prototype/supabase-cloud-backup.js',
  './prototype/supabase-cloud-restore.js',
  './prototype/checklist-document-register.js',
  './prototype/offline-checklist-runtime.js',
  './prototype/supabase-cloud-delete.js'
];
const REQUIRED_APP_SHELL = [...new Set([
  './', './index.html', './prototype/checklist/index.html',
  './prototype/checklist-runtime-v191.js',
  './checklist-details.html',
  './prototype/app-navigation.js',
  './prototype/app-shell.css',
  './prototype/embedded/tt.js', './prototype/embedded/bi.js',
  './prototype/embedded/hydro.js', './prototype/embedded/complex.js',
  './prototype/developer-tools-runtime.js', './prototype/tayra-notice-template.js',
  './prototype/standalone-patches.js', './prototype/checklist-act-ready.js',
  './prototype/checklist-system-act.js', './prototype/checklist-technical-report.js', './prototype/checklist-photo-archive.js',
  './prototype/checklist-connection-status.js', './prototype/checklist-risk-core.js', './prototype/checklist-fleet-mileage.js',
  './prototype/checklist-risk-assistant.js',
  './prototype/checklist-risk-navigation.js',
  './prototype/checklist-act-in-checklist.js', './prototype/checklist-act-excel-status.js',
  EXCEL_LIB, './prototype/vendor/jszip.min.js', './prototype/notification-runtime.js',
  './prototype/checklist-risk-viewer.js', './prototype/checklist-detail-timeline.js',
  './prototype/checklist-document-export.js', './instruction.html', './manifest.json',
  './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png',
  ...CABINET_OFFLINE_FILES, ...RISK_OFFLINE_FILES
])];
// Остальные ресурсы загружаются независимо: один отсутствующий файл не отменяет
// установку всего Service Worker. Ошибки сохраняются в диагностическом отчёте.
// Every required file must also be eligible for offline fetch interception.
REQUIRED_APP_SHELL.forEach((path) => APP_SHELL_PATHS.add(new URL(path, self.location.href).pathname));
const OPTIONAL_APP_SHELL = APP_SHELL.filter((path) => !REQUIRED_APP_SHELL.includes(path));
const REQUIRED_PATHS = new Set(REQUIRED_APP_SHELL.map(path => new URL(path, self.location.href).pathname));

// Refuse incomplete offline installs. Only inspect trusted, same-origin
// static code already on the required allow-list; never cache API responses.
// Literal import() and ES module imports are checked, including the root-based
// modules injected into the generated checklist document.
function offlineModuleDependencies(source, path) {
  const page = /\.html$/.test(path) || path === './';
  const baseTag = page && source.match(/<base\b[^>]*\bhref=["']([^"']+)["']/i);
  const base = new URL(path, self.location.href);
  const documentBase = baseTag ? new URL(baseTag[1], base) : base;
  const refs = [];
  const imports = /(?:^\s*import\s+(?:[^;\n]*?\s+from\s+)?|import\s*\(\s*|^\s*export\s+[^;\n]+?\s+from\s+)["']([./][^"'\s]+\.m?js(?:\?[^"']*)?)["']/gm;
  for (const match of source.matchAll(imports)) refs.push(match[1]);
  if (page) {
    for (const match of source.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.m?js(?:\?[^"']*)?)["']/gi)) refs.push(match[1]);
  }
  return [...new Set(refs.map((ref) => {
    const target = new URL(!page && ref.startsWith('./prototype/') ? '/' + ref.slice(2) : ref, documentBase);
    return target.origin === self.location.origin ? target.pathname : null;
  }).filter(Boolean))];
}
async function verifyOfflineModules(cache) {
  const required = new Map(REQUIRED_APP_SHELL.map((path) => [
    new URL(path, self.location.href).pathname, path
  ]));
  const failures = [];
  const edges = [];
  for (const path of REQUIRED_APP_SHELL) {
    if (!/\.m?js$|\.html$/.test(path) || path.includes('/vendor/')) continue;
    const response = await cache.match(path);
    if (!response || !response.ok) {
      failures.push(path + ': отсутствует локальная копия');
      continue;
    }
    const source = await response.text();
    if (/\.m?js$/.test(path) && /^\s*<(?:!doctype|html)\b/i.test(source)) {
      failures.push(path + ': сервер вернул HTML вместо JavaScript');
      continue;
    }
    for (const dependency of offlineModuleDependencies(source, path)) {
      edges.push([path, dependency]);
      const requiredPath = required.get(dependency);
      if (!requiredPath || !(await cache.match(requiredPath))) {
        failures.push(path + ' → ' + dependency + ': нет в обязательном офлайн-кэше');
      }
    }
  }
  if (failures.length) throw new Error('Проверка офлайн-зависимостей: ' + failures.join('; '));
  return { ready: true, checkedFiles: REQUIRED_APP_SHELL.length, moduleLinks: edges.length };
}

// Published developer data is public, not a user backup. Keep its last
// usable copy, including all reference images, independently of form visits.
const PUBLISHED_FILES = ['/oborudovanie.json', '/examples.json', '/zona_riska.xlsx', '/prototype/center-checklist-plan.json'];
const publishedRequests = new Map();
const isReferenceImage = (pathname) => /^\/examples\/e_[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(pathname);
function referencePaths(index) {
  if (!index || !index.items || typeof index.items !== 'object' || Array.isArray(index.items)) throw new Error('Invalid example index');
  const paths = new Set();
  for (const item of Object.values(index.items)) {
    for (const side of ['ok', 'nok']) {
      if (!item || !item[side]) continue;
      const url = new URL(item[side], self.location.origin + '/');
      if (url.origin !== self.location.origin || !isReferenceImage(url.pathname)) throw new Error('Invalid reference image path');
      paths.add(url.pathname);
    }
  }
  return [...paths];
}
async function fetchPublished(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const testWorkbook=path==='/zona_riska.xlsx'&&self.location.hostname==='prilogenia-progress-preview.onrender.com';
    const target=testWorkbook?'https://raw.githubusercontent.com/volchonok16161-droid/prilogenia/feat/cloud-checklist-progress/zona_riska.xlsx?v='+Math.floor(Date.now()/30000):new URL(path,self.location.origin);
    const response = await fetch(target, { cache: 'no-store', signal: controller.signal, credentials:testWorkbook?'omit':'same-origin' });
    if (!response.ok) throw new Error(path + ': HTTP ' + response.status);
    // Materialize the body while the deadline is active.
    const body = await response.arrayBuffer();
    const headers = new Headers(response.headers);
    headers.set('x-tmh-cached-at', new Date().toISOString());
    if(testWorkbook){headers.set('x-tmh-published-source','github-test');headers.delete('content-encoding');headers.delete('content-length');}
    return new Response(body, { status: response.status, headers });
  } finally { clearTimeout(timer); }
}
async function ensureReferenceImages(cache, index) {
  const paths = referencePaths(index);
  // Limit parallel downloads on mobile networks.
  for (let i = 0; i < paths.length; i += 6) {
    await Promise.all(paths.slice(i, i + 6).map(async (path) => {
      const current = await cache.match(path);
      if (current && current.ok && /^image\//i.test(current.headers.get('content-type') || '')) return;
      const previous = await caches.match(path);
      const response = previous && previous.ok && /^image\//i.test(previous.headers.get('content-type') || '') ? previous : await fetchPublished(path);
      if (!/^image\//i.test(response.headers.get('content-type') || '')) throw new Error('Invalid image: ' + path);
      await cache.put(path, response);
    }));
  }
  return paths.length;
}
async function validatePublished(cache, path, response) {
  if (path === '/examples.json') return ensureReferenceImages(cache, await response.clone().json());
  if (path === '/oborudovanie.json') {
    const data = await response.clone().json();
    if (!Array.isArray(data) && (!data || !Array.isArray(data.equipment))) throw new Error('Invalid equipment catalog');
  } else if (path.endsWith('.json')) {
    await response.clone().json();
  } else if (path.endsWith('.xlsx')) {
    const data = new Uint8Array(await response.clone().arrayBuffer());
    if (data[0] !== 80 || data[1] !== 75) throw new Error('Invalid Excel workbook');
  }
  return 0;
}
function refreshPublished(path, cache) {
  if (publishedRequests.has(path)) return publishedRequests.get(path).then(r => r.clone());
  const pending = (async () => {
    const response = await fetchPublished(path);
    await validatePublished(cache, path, response);
    // Only replace the example index once every referenced image is stored.
    await cache.put(path, response.clone());
    return response;
  })().finally(() => publishedRequests.delete(path));
  publishedRequests.set(path, pending);
  return pending.then(r => r.clone());
}
let lastPublishedRefresh = 0;
function warmPublished() {
  if (Date.now() - lastPublishedRefresh < 60000) return Promise.resolve();
  lastPublishedRefresh = Date.now();
  return caches.open(CACHE_VERSION).then(cache => Promise.allSettled(PUBLISHED_FILES.map(path => refreshPublished(path, cache))));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const requiredResults = await Promise.allSettled(
      REQUIRED_APP_SHELL.map(async (path) => {
        try {
          const response = await fetch(path, { cache: 'no-cache' });
          if (!response.ok) throw new Error(path + ': HTTP ' + response.status);
          await cache.put(path, response);
        } catch (error) {
          // Keep the previous active build intact instead of mixing executable versions.
          throw error;
        }
        return path;
      })
    );
    const requiredFailures = requiredResults
      .map((result, index) => result.status === 'rejected'
        ? { path: REQUIRED_APP_SHELL[index], error: String(result.reason) }
        : null)
      .filter(Boolean);
    if (requiredFailures.length) {
      // Не активируем новую версию, если главная страница не сохранена.
      throw new Error('Не удалось сохранить обязательные файлы: ' +
        requiredFailures.map((item) => item.path).join(', '));
    }

    // Preserve the most recent validated workbook when installing a new shell.
    // The bundled Render copy can lag a developer publication.
    if(self.location.hostname==='prilogenia-progress-preview.onrender.com'){
      const path='/zona_riska.xlsx';
      try{
        const previous=await caches.match(path);
        if(previous?.headers.get('x-tmh-published-source')==='github-test'){await validatePublished(cache,path,previous);await cache.put(path,previous);}
      }catch{}
      try{await refreshPublished(path,cache);}catch{}
    }
    const moduleGraph = await verifyOfflineModules(cache);
    let referenceImages = 0;
    for (const path of PUBLISHED_FILES) {
      const response = await cache.match(path);
      if (!response) throw new Error('Missing published data: ' + path);
      referenceImages += await validatePublished(cache, path, response);
    }

    const optionalResults = await Promise.allSettled(
      OPTIONAL_APP_SHELL.map(async (path) => {
        const response = await fetch(path, { cache: 'no-cache' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        await cache.put(path, response);
        return path;
      })
    );
    const failedOptional = optionalResults
      .map((result, index) => result.status === 'rejected'
        ? { path: OPTIONAL_APP_SHELL[index], error: String(result.reason) }
        : null)
      .filter(Boolean);

    const report = {
      version: CACHE_VERSION,
      checkedAt: new Date().toISOString(),
      requiredCached: REQUIRED_APP_SHELL,
      moduleGraph,
      publishedDataReady: true,
      referenceImages,
      cabinetOfflineReady: (await Promise.all(CABINET_OFFLINE_FILES.map(
        (path) => cache.match(path)))).every(Boolean),
      riskOfflineReady: (await Promise.all([...RISK_OFFLINE_FILES, EXCEL_LIB].map(
        (path) => cache.match(path)))).every(Boolean),
      optionalCached: (await Promise.all(OPTIONAL_APP_SHELL.map(async (path) =>
        (await cache.match(path)) ? path : null))).filter(Boolean),
      failedOptional,
      failedCdn: []
    };
    await cache.put('./__offline-cache-report.json', new Response(JSON.stringify(report), {
      headers: { 'Content-Type': 'application/json' }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const current = await caches.open(CACHE_VERSION);
    const indexReady = !!(await current.match('./index.html'));
    if (indexReady) {
      const keys = await caches.keys();
      await Promise.all(keys
        .filter((key) => key.startsWith('checklist-cache-') && key !== CACHE_VERSION)
        .map((key) => caches.delete(key)));
    }
    await self.clients.claim();
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const reportResponse = await current.match('./__offline-cache-report.json');
    let report = null;
    if (reportResponse) {
      try { report = await reportResponse.json(); } catch (e) {}
    }
    windows.forEach((client) => client.postMessage({
      type: 'offline-cache-status',
      ready: indexReady,
      report
    }));
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Только GET-запросы имеет смысл кэшировать.
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Supabase JS is an optional ESM graph: cache its entry on demand and
  // cache its versioned @supabase/* module imports as they are fetched online.
  // This allows the first (online) sign-in to warm the complete dependency graph.
  const isSupabaseEsm = url.origin === 'https://esm.sh' &&
    (url.pathname === '/@supabase/supabase-js@2.118.0' ||
     url.pathname.startsWith('/@supabase/'));
  const isCdnLib = isSupabaseEsm;
  const isSameOrigin = url.origin === self.location.origin;

  if (!isSameOrigin && !isCdnLib) {
    // Прочие сторонние запросы (если появятся) не трогаем.
    return;
  }
  if (isSameOrigin && !APP_SHELL_PATHS.has(url.pathname) && !isReferenceImage(url.pathname)) {
    // Same-origin API, персональные данные и произвольные динамические ответы
    // никогда не сохраняем в Cache Storage. Кэшируем только app shell.
    return;
  }

  const isChecklistRoute = isSameOrigin &&
    (url.pathname === CHECKLIST_ROUTE_PATH || url.pathname === CHECKLIST_ROUTE_PATH_NO_SLASH);
  const cacheRequest = isChecklistRoute
    ? new Request(new URL('./prototype/checklist/index.html', self.location.href))
    : isSameOrigin
      ? new Request(url.origin + url.pathname)
      : req;

  // This developer-only import screen requires a verified online session.
  // Prefer the deployed HTML and its parser, never an old GitHub publishing form.
  if (isSameOrigin && (url.pathname === '/prototype/center-plan-admin.html' || url.pathname === '/prototype/center-plan-import.js')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(req, { cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP '+response.status);
        return response;
      } catch {
        return new Response(req.mode === 'navigate'
          ? '<!doctype html><meta charset="utf-8"><h2>План осмотров недоступен без связи</h2><p>Откройте раздел при наличии интернета.</p>'
          : 'Center plan module unavailable', {status:503,headers:{'Content-Type':req.mode === 'navigate'?'text/html; charset=utf-8':'text/plain'}});
      }
    })());
    return;
  }

  // A complete versioned shell stays coherent until the next worker installs.
  // Developer-published data is refreshed separately, even on an offline-first build.
  if (isSameOrigin && (req.mode === 'navigate' || REQUIRED_PATHS.has(url.pathname)) && !PUBLISHED_FILES.includes(url.pathname)) {
    if (req.mode === 'navigate') event.waitUntil(warmPublished().catch(() => {}));
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(cacheRequest);
      if (cached) return cached;
      try {
        const response = await fetch(req, { cache: 'no-store' });
        if (response.ok) await cache.put(cacheRequest, response.clone());
        return response;
      } catch {
        return new Response(req.mode === 'navigate' ? '<!doctype html><meta charset="utf-8"><h1>Страница не загружена на устройство</h1><p>Откройте её при наличии интернета.</p><a href="/">В приложение</a>' : 'Offline resource unavailable', {status:503,headers:{'Content-Type':req.mode === 'navigate'?'text/html; charset=utf-8':'text/plain'}});
      }
    })());
    return;
  }

  if (isSameOrigin && PUBLISHED_FILES.includes(url.pathname)) {
    const network = caches.open(CACHE_VERSION).then(cache => refreshPublished(url.pathname, cache));
    event.waitUntil(network.catch(() => {}));
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(url.pathname) || await caches.match(url.pathname);
      if (cached) {
        function cachedResponse(){
          const headers = new Headers(cached.headers);
          headers.set('x-tmh-data-source','cache');
          return new Response(cached.clone().body,{status:cached.status,headers});
        }
        try {
          const fresh=url.pathname==='/zona_riska.xlsx'&&url.searchParams.get('fresh')==='1';
          return await Promise.race([network, new Promise(resolve => setTimeout(() => resolve(cachedResponse()), fresh?6500:1200))]);
        } catch { return cachedResponse(); }
      }
      try { return await network; }
      catch { return new Response('Offline resource not available', { status: 504 }); }
    })());
    return;
  }

  event.respondWith(
    caches.match(cacheRequest).then((cached) => {
      if (cached) {
        // Кэш-прежде-всего: моментальный отклик офлайн.
        // Параллельно тихо обновляем кэш из сети, если она есть.
        // cache:'no-cache' — всегда проверять на сервере, а не брать копию из HTTP-кэша
        // (GitHub Pages разрешает кэшировать файлы на 10 минут).
        event.waitUntil(
          fetch(req, { cache: 'no-cache' })
            .then(async (resp) => {
              if (!(resp && resp.ok)) return;
              const cache = await caches.open(CACHE_VERSION);
              let changed = false;
              try {
                // Для главной страницы сравниваем свежую копию с сохранённой: если отличается — сообщаем странице.
                if (/(^|\/)(index\.html)?$/.test(url.pathname)) {
                  const old = await cache.match(cacheRequest);
                  if (old) changed = (await old.clone().text()) !== (await resp.clone().text());
                }
              } catch (e) {}
              if (isCdnLib) await cache.put(req, resp);
              else await cache.put(cacheRequest, resp);
              if (changed) {
                const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
                cs.forEach((c) => c.postMessage({ type: 'update-available' }));
              }
            })
            .catch(() => {})
        );
        return cached;
      }

      // Не в кэше — идём в сеть, и если получилось, сохраняем на будущее.
      return fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(isCdnLib ? req : cacheRequest, copy));
          }
          return resp;
        })
        .catch(async () => {
          // Сети нет и в кэше нет — для навигации отдаём главную страницу,
          // чтобы приложение хотя бы открылось.
          if (req.mode === 'navigate') {
            // Keep the unified checklist route on its own cached entry point.
            // Falling back to the legacy root page would silently reopen the old iframe app.
            if (url.pathname === CHECKLIST_ROUTE_PATH || url.pathname === CHECKLIST_ROUTE_PATH_NO_SLASH) {
              return (await caches.match('./prototype/checklist/index.html')) ||
                caches.match('./index.html');
            }
            return caches.match('./index.html');
          }
          return new Response('', { status: 504, statusText: 'Offline' });
        });
    })
  );
});
