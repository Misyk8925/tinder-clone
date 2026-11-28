// @vitest-environment jsdom
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { KeycloakService } from '../../core/services/keycloak.service';
import { LikesService } from '../../core/services/likes.service';
import { ProfileService } from '../../core/services/profile.service';
import { SavedProfilesService } from '../../core/services/saved-profiles.service';
import { SwipeService } from '../../core/services/swipe.service';
import { SubscriptionService } from '../../core/services/subscription.service';
import { LikesComponent } from './likes.component';

describe('LikesComponent non-premium placeholder', () => {
  const keycloak = { hasPremium: vi.fn(), refreshRoles: vi.fn(() => Promise.resolve()) };
  const likesService = { getLikedMe: vi.fn() };
  const profileService = { getMe: vi.fn(), getProfile: vi.fn() };
  const subscriptionService = { syncEntitlement: vi.fn(), createCheckoutSession: vi.fn() };

  let fixture: ComponentFixture<LikesComponent>;

  beforeAll(() => {
    try {
      TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
      // ng test already initialized the environment
    }
  });

  beforeEach(async () => {
    localStorage.clear();
    vi.clearAllMocks();
    profileService.getMe.mockReturnValue(of({ profileId: 'me-profile' }));
    likesService.getLikedMe.mockReturnValue(of([]));
    subscriptionService.syncEntitlement.mockReturnValue(of({ premium: false }));
    subscriptionService.createCheckoutSession.mockReturnValue(NEVER);

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [LikesComponent],
      providers: [
        SavedProfilesService,
        { provide: KeycloakService, useValue: keycloak },
        { provide: LikesService, useValue: likesService },
        { provide: ProfileService, useValue: profileService },
        { provide: SwipeService, useValue: { swipe: vi.fn() } },
        { provide: SubscriptionService, useValue: subscriptionService },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    localStorage.clear();
  });

  it('Given a non-premium user, when Likes opens with an empty liked-me list, then the purchase placeholder is shown', () => {
    keycloak.hasPremium.mockReturnValue(false);

    fixture = TestBed.createComponent(LikesComponent);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.upgrade-box h2')?.textContent).toContain('See everyone who likes you');
    expect(root.querySelectorAll('.premium-benefits li')).toHaveLength(3);
    expect(root.querySelector('.checkout-note')?.textContent).toContain('Cancel anytime');
    const upgrade = root.querySelector('.btn-upgrade') as HTMLButtonElement;
    expect(upgrade).toBeTruthy();
    upgrade.click();
    expect(subscriptionService.createCheckoutSession).toHaveBeenCalledOnce();
  });

  it('Given a premium user with likes, when Likes opens, then people are presented as profile-first cards', () => {
    keycloak.hasPremium.mockReturnValue(true);
    likesService.getLikedMe.mockReturnValue(of([{
      likerProfileId: 'profile-1',
      likedAt: '2026-08-23T18:00:00Z',
      isSuper: true,
    }]));
    profileService.getProfile.mockReturnValue(of({
      profileId: 'profile-1',
      name: 'Mila',
      age: 24,
      city: 'St. Pölten · 3 km',
      isActive: true,
      photos: [{ url: '/mila.jpg' }],
    }));

    fixture = TestBed.createComponent(LikesComponent);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.likes-grid')).toBeTruthy();
    expect(root.querySelector('.profile-visual img')?.getAttribute('alt')).toBe('Mila');
    expect(root.querySelector('.profile-copy h2')?.textContent).toContain('Mila, 24');
    expect(root.querySelector('.priority-badge')?.textContent).toContain('Priority like');
  });

  it('Given Stripe says Premium is active but the token is stale, when Likes opens, then roles refresh before likes load', async () => {
    keycloak.hasPremium.mockReturnValue(false);
    subscriptionService.syncEntitlement.mockReturnValue(of({ premium: true }));

    fixture = TestBed.createComponent(LikesComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(keycloak.refreshRoles).toHaveBeenCalledOnce();
    expect(likesService.getLikedMe).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('.premium-gate')).toBeNull();
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeTruthy();
  });

  it('Given entitlement verification is unavailable, when Likes opens, then it shows recovery instead of an upgrade prompt', () => {
    keycloak.hasPremium.mockReturnValue(false);
    subscriptionService.syncEntitlement.mockReturnValue(throwError(() => new Error('unavailable')));

    fixture = TestBed.createComponent(LikesComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.entitlement-error h2')?.textContent)
      .toContain("couldn't verify your plan");
    expect(fixture.nativeElement.querySelector('.premium-gate')).toBeNull();
  });

  it('Scenario: Given no saved profiles, when Likes opens, then the Saved section is not rendered', () => {
    // Given
    keycloak.hasPremium.mockReturnValue(true);

    // When
    fixture = TestBed.createComponent(LikesComponent);
    fixture.detectChanges();

    // Then
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.saved-section')).toBeNull();
  });

  it('Scenario: Given saved profiles and incoming likes exist, when Likes opens, then the Saved section renders below Likes you with initial placeholder, name, age, and Remove button', () => {
    // Given
    keycloak.hasPremium.mockReturnValue(true);
    likesService.getLikedMe.mockReturnValue(of([{
      likerProfileId: 'liker-1',
      likedAt: '2026-08-23T18:00:00Z',
      isSuper: false,
    }]));
    profileService.getProfile.mockReturnValue(of({
      profileId: 'liker-1',
      name: 'Clara',
      age: 26,
      city: 'Vienna',
      isActive: true,
      photos: [],
    }));
    const saved = TestBed.inject(SavedProfilesService);
    saved.save({ profileId: 's-1', name: 'Mila', age: 24 });
    saved.save({ profileId: 's-2', name: 'nora', age: 28 });
    saved.save({ profileId: 's-3', name: '   ', age: 30 });

    // When
    fixture = TestBed.createComponent(LikesComponent);
    fixture.detectChanges();

    // Then
    const root = fixture.nativeElement as HTMLElement;
    const likesGrid = root.querySelector('.likes-grid') as HTMLElement;
    const savedSection = root.querySelector('.saved-section') as HTMLElement;
    expect(likesGrid).not.toBeNull();
    expect(savedSection).not.toBeNull();
    expect(likesGrid.compareDocumentPosition(savedSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(savedSection.querySelector('h2')?.textContent?.trim()).toBe('Saved');

    const items = [...savedSection.querySelectorAll('.saved-item')];
    expect(items).toHaveLength(3);
    expect(items[0].querySelector('.saved-avatar')?.textContent?.trim()).toBe('M');
    expect(items[0].querySelector('.saved-name')?.textContent?.trim()).toBe('Mila');
    expect(items[0].querySelector('.saved-age')?.textContent).toContain('24');
    expect(items[0].querySelector('button.btn-remove')?.textContent?.trim()).toBe('Remove');
    expect(items[0].querySelector('img')).toBeNull();

    expect(items[1].querySelector('.saved-avatar')?.textContent?.trim()).toBe('N');
    expect(items[1].querySelector('.saved-name')?.textContent?.trim()).toBe('nora');
    expect(items[1].querySelector('.saved-age')?.textContent).toContain('28');

    expect(items[2].querySelector('.saved-avatar')?.textContent?.trim()).toBe('?');
  });

  it('Scenario: Given saved profiles on Likes, when Remove is clicked on each entry, then entries disappear, Removed toast shows, and the Saved section hides once empty', () => {
    // Given
    keycloak.hasPremium.mockReturnValue(false);
    const saved = TestBed.inject(SavedProfilesService);
    saved.save({ profileId: 's-1', name: 'Mila', age: 24 });
    saved.save({ profileId: 's-2', name: 'Nora', age: 28 });

    fixture = TestBed.createComponent(LikesComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    // When
    const firstRemove = root.querySelectorAll('.saved-item button.btn-remove')[0] as HTMLButtonElement;
    firstRemove.click();
    fixture.detectChanges();

    // Then
    expect(saved.isSaved('s-1')).toBe(false);
    expect(root.querySelector('.toast-msg')?.textContent?.trim()).toBe('Removed');
    expect(root.querySelectorAll('.saved-item')).toHaveLength(1);
    expect(root.querySelector('.saved-item .saved-name')?.textContent?.trim()).toBe('Nora');

    // When
    const lastRemove = root.querySelector('.saved-item button.btn-remove') as HTMLButtonElement;
    lastRemove.click();
    fixture.detectChanges();

    // Then
    expect(saved.savedProfiles()).toEqual([]);
    expect(root.querySelector('.saved-section')).toBeNull();
  });
});
