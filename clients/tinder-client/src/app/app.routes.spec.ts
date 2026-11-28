import { TestBed } from '@angular/core/testing';
import { rootRedirect } from './app.routes';
import { KeycloakService } from './core/services/keycloak.service';
import { enterDemoMode, exitDemoMode } from './core/demo/demo-mode';

describe('rootRedirect', () => {
  let signedIn = false;

  beforeEach(() => {
    signedIn = false;
    exitDemoMode();
    TestBed.configureTestingModule({
      providers: [{ provide: KeycloakService, useValue: { isAuthenticated: () => signedIn } }],
    });
  });

  afterEach(() => exitDemoMode());

  const redirect = () => TestBed.runInInjectionContext(() => rootRedirect());

  it('Given a new visitor, when they open /, then they see the landing page', () => {
    expect(redirect()).toBe('welcome');
  });

  it('Given a signed-in user, when they open /, then they go to Discover', () => {
    signedIn = true;
    expect(redirect()).toBe('discover');
  });

  it('Given a demo tab, when the visitor opens /, then they go to Discover', () => {
    enterDemoMode();
    expect(redirect()).toBe('discover');
  });
});
