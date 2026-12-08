/* Background script (Chrome service worker / Firefox event page).
   Its only job: right after installation, mark onboarding as pending and open the full page with the
   welcome dialog (language + accessibility settings, then an optional tour). Updates do nothing.
   Kept free of imports so it builds into one standalone file. */

const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

/** Must match ONBOARDING_KEY in app/onboarding.ts (checked by tests). */
const ONBOARDING_KEY = 'qrstudio.onboarding';

api.runtime.onInstalled.addListener(details => {
  if (details.reason !== 'install') return;
  void (async () => {
    await api.storage.local.set({ [ONBOARDING_KEY]: 'pending' });
    await api.tabs.create({ url: api.runtime.getURL('page.html?welcome') });
  })();
});
