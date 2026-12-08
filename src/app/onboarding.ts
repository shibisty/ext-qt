/* First-run state: the background script sets it to 'pending' on install; the welcome dialog sets 'done'. */
import { ext, hasExt } from './ext';

export const ONBOARDING_KEY = 'qrstudio.onboarding';
export type Onboarding = 'pending' | 'done' | undefined;

export async function getOnboarding(): Promise<Onboarding> {
  try {
    if (hasExt) return (await ext!.storage.local.get(ONBOARDING_KEY))[ONBOARDING_KEY] as Onboarding;
    return (localStorage.getItem(ONBOARDING_KEY) as Onboarding) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function setOnboarding(v: Exclude<Onboarding, undefined>): Promise<void> {
  try {
    if (hasExt) await ext!.storage.local.set({ [ONBOARDING_KEY]: v });
    else localStorage.setItem(ONBOARDING_KEY, v);
  } catch { /* storage unavailable: the welcome may show again, which is harmless */ }
}

/**
 * Show the welcome when installation left it pending, or when the page was opened with `?welcome`
 * and the user has not finished it yet (covers the case where storage was written after the page loaded).
 */
export function shouldWelcome(flag: Onboarding, search: string): boolean {
  return flag === 'pending' || (flag !== 'done' && new URLSearchParams(search).has('welcome'));
}
