/* TMH Supabase authentication bridge.
 * Only the publishable key is used in this public GitHub Pages client.
 * Authorization context comes from public.current_user_auth_context(), whose
 * SQL function returns the row for auth.uid() only.
 */
(function (global) {
  "use strict";

  // Checklist iframes share the parent page's Supabase session and auth context.
  // This avoids creating another client and re-validating the same profile on
  // every checklist switch. The server-side RLS policies remain authoritative.
  if (global.parent && global.parent !== global) {
    try {
      const parentAuth = global.parent.TMHAuth;
      if (parentAuth && global.parent.TMHAuthReady) {
        // Embedded checklist documents use the same offline queue and encrypted
        // vault as the parent cabinet, just as they share the Supabase session.
        if (global.parent.TMHOfflineChecklist) {
          global.TMHOfflineChecklist = global.parent.TMHOfflineChecklist;
        }
        const childAuth = Object.create(parentAuth);
        childAuth.applyProfileUI = function () {
          const profile = parentAuth.profile;
          if (!profile || !global.document) return;
          const name = global.document.getElementById("userName");
          const role = global.document.getElementById("userRole");
          const displayName = profile.role === "developer"
            ? "Разработчик"
            : (profile.role === "admin" ? "ООГО (База)" : (profile.center_name || profile.display_name || "Сотрудник"));
          const displayRole = profile.role === "developer" ? "(developer)" : (profile.role === "admin" ? "(admin)" : "(ГЦ)");
          if (name && name.textContent !== displayName) name.textContent = displayName;
          if (role && role.textContent !== displayRole) role.textContent = displayRole;
          if (role && role.classList) role.classList.toggle("dim", profile.role !== "developer" && profile.role !== "admin");
        };
        global.TMHAuth = childAuth;
        global.TMHAuthReady = Promise.resolve(childAuth);
        return;
      }
    } catch (_) {}
  }

  const SUPABASE_URL = "https://ykxowcpaukjyelndrweg.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_qY09ExvWLh4DDR2Y0aO3sA_kJJEfk7N";
  const DEVELOPER_EMAIL = "volchonok16161@gmail.com";
  const ADMIN_EMAIL = "oogo-baza@accounts.invalid";
  const LEGACY_STORAGE_KEY = "checklist_user";

  if (!global.supabase || typeof global.supabase.createClient !== "function") {
    global.TMHAuthReady = Promise.reject(new Error("Не загружена библиотека авторизации Supabase."));
    return;
  }

  const client = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false
    }
  });

  const api = {
    client: client,
    profile: null,
    lastError: "",
    ready: Promise.resolve(true),

    async emailForLogin(login) {
      const normalized = String(login || "").trim().normalize("NFC").toLowerCase();
      if (!normalized) throw new Error("Введите логин.");
      if (normalized.includes("@")) return normalized;
      if (normalized === "developer" || normalized === "разработчик") {
        return DEVELOPER_EMAIL;
      }
      if (["admin", "оого", "ооого", "оого (база)", "ооого (база)", "оого база", "база"].includes(normalized)) {
        return ADMIN_EMAIL;
      }
      const digest = await global.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(normalized)
      );
      const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      return "u" + hex.slice(0, 63) + "@accounts.invalid";
    },

    async loadContext() {
      const { data, error } = await client.rpc("current_user_auth_context");
      if (error) throw new Error("Не удалось проверить права аккаунта: " + error.message);
      const row = Array.isArray(data) ? data[0] : data;
      if (!row || !row.user_id) throw new Error("Для аккаунта не найден профиль. Обратитесь к разработчику.");

      if (row.role === "developer" || row.role === "admin") return row;
      if ((row.role === "employee" || row.role === "assistant") && row.center_id && row.center_name) {
        return row;
      }
      throw new Error("Аккаунту не назначен доступ к центру или роль не поддерживается.");
    },

    async getCurrentIdentity() {
      const { data, error } = await client.auth.getUser();
      if (error || !data?.user?.id) {
        return { user: null, profile: null, error: error || new Error("Сессия Supabase отсутствует.") };
      }
      const user = data.user;
      let profile;
      try {
        // Re-read the server-side profile so role, center assignment and active
        // status are not trusted from a stale browser cache.
        profile = await api.loadContext();
        api.profile = profile;
      } catch (contextError) {
        return { user, profile: null, error: contextError };
      }
      if (!profile || profile.user_id !== user.id) {
        return { user, profile: null, error: new Error("Профиль не соответствует текущей сессии.") };
      }
      // Offline/cloud modules use the standard Supabase profile.id field.
      // Keep user_id as the canonical field used by the current application.
      return { user, profile: Object.assign({}, profile, { id: profile.user_id }) };
    },

    saveLegacyDisplay(profile, login) {
      // Compatibility only: this value is for labels and old UI toggles.
      // It is never used to authenticate or authorize a request.
      try {
        localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({
          login: login || profile.display_name || "",
          role: (profile.role === "developer" || profile.role === "admin") ? "admin" : "user",
          dev: profile.role === "developer",
          center_id: profile.center_id || null,
          center_name: profile.center_name || null
        }));
      } catch (_) {}
    },

    clearLegacyDisplay() {
      try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch (_) {}
    },

    notifyContextChanged() {
      try { global.dispatchEvent(new Event("tmh-auth-context-changed")); } catch (_) {}
    },

    applyProfileUI() {
      const profile = api.profile;
      if (!profile || !global.document) return;
      const name = document.getElementById("userName");
      const role = document.getElementById("userRole");
      const displayName = profile.role === "developer"
        ? "Разработчик"
        : (profile.role === "admin" ? "ООГО (База)" : (profile.center_name || profile.display_name || "Сотрудник"));
      const displayRole = profile.role === "developer" ? "(developer)" : (profile.role === "admin" ? "(admin)" : "(ГЦ)");
      if (name && name.textContent !== displayName) name.textContent = displayName;
      if (role && role.textContent !== displayRole) role.textContent = displayRole;
      if (role && role.classList) role.classList.toggle("dim", profile.role !== "developer" && profile.role !== "admin");
    },

    async signIn(login, password) {
      api.lastError = "";
      const email = await api.emailForLogin(login);
      const { error } = await client.auth.signInWithPassword({
        email: email,
        password: String(password || "")
      });
      if (error) {
        api.lastError = "Неверный логин или пароль.";
        throw new Error(api.lastError);
      }
      try {
        api.profile = await api.loadContext();
        api.saveLegacyDisplay(api.profile, String(login || "").trim());
        api.applyProfileUI();
        api.notifyContextChanged();
        return api.profile;
      } catch (error) {
        await client.auth.signOut({ scope: "global" });
        api.profile = null;
        api.clearLegacyDisplay();
        api.lastError = error.message || "Не удалось подтвердить права аккаунта.";
        api.notifyContextChanged();
        throw error;
      }
    },

    async restore() {
      api.lastError = "";
      // The parent page lives across checklist switches. Reuse its already
      // validated profile instead of repeating the Supabase RPC in each iframe.
      if (api.profile && api.profile.user_id) return api.profile;
      const { data, error } = await client.auth.getSession();
      if (error) {
        api.lastError = "Не удалось восстановить сессию. Проверьте подключение и войдите снова.";
        return null;
      }
      if (!data || !data.session) {
        api.profile = null;
        api.clearLegacyDisplay();
        api.notifyContextChanged();
        return null;
      }
      // getSession() already contains the authenticated user; avoid a second
      // network round-trip to getUser() during every application startup.
      const sessionUser = data.session.user;
      if (!sessionUser || !sessionUser.id) {
        api.profile = null;
        api.clearLegacyDisplay();
        api.notifyContextChanged();
        return null;
      }
      try {
        api.profile = await api.loadContext();
        api.saveLegacyDisplay(api.profile, sessionUser.email || "");
        api.applyProfileUI();
        api.notifyContextChanged();
        return api.profile;
      } catch (error) {
        api.profile = null;
        api.lastError = error.message || "Не удалось подтвердить права аккаунта.";
        await client.auth.signOut({ scope: "global" });
        api.clearLegacyDisplay();
        api.notifyContextChanged();
        return null;
      }
    },

    async signOut() {
      try {
        const { error } = await client.auth.signOut({ scope: "global" });
        if (error) throw error;
      } finally {
        api.profile = null;
        api.clearLegacyDisplay();
        api.notifyContextChanged();
      }
    }
  };

  
  // Keep the in-memory profile cache aligned with session changes in other tabs.
  client.auth.onAuthStateChange((event, session) => {
    if (
      event === "SIGNED_OUT" ||
      (session?.user?.id && api.profile?.user_id && session.user.id !== api.profile.user_id)
    ) {
      api.profile = null;
      api.notifyContextChanged();
    }
  });

  function installProfileLabelObserver() {
    if (!global.MutationObserver || !global.document) return;
    const target = document.getElementById("userInfo");
    if (!target) return;
    const observer = new MutationObserver(() => api.applyProfileUI());
    observer.observe(target, { subtree: true, childList: true, characterData: true });
  }
  if (global.document) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", installProfileLabelObserver, { once: true });
    } else {
      installProfileLabelObserver();
    }
  }

  global.TMHAuth = api;
  global.TMHAuthReady = Promise.resolve(api);
})(window);
