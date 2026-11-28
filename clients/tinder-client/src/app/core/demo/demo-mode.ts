import { environment } from '../../../environments/environment';

/**
 * Demo mode serves every API call from local fixtures and skips Keycloak.
 * It is on for the design-preview build, or for one browser tab after a
 * visitor picks "Try the demo" on the landing page.
 */
const DEMO_KEY = 'lunari.demo';

function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null; // storage can throw in locked-down browsers
  }
}

export function isDemoMode(): boolean {
  return environment.designPreview || storage()?.getItem(DEMO_KEY) === '1';
}

export function enterDemoMode(): void {
  storage()?.setItem(DEMO_KEY, '1');
}

export function exitDemoMode(): void {
  storage()?.removeItem(DEMO_KEY);
}
