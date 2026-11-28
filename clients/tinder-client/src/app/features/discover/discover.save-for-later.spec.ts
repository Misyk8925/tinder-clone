// @vitest-environment jsdom
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { Router } from '@angular/router';
import { LUCIDE_ICONS, LucideIconProvider } from 'lucide-angular';
import { of } from 'rxjs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeckCard } from '../../core/models/deck.model';
import { Profile } from '../../core/models/profile.model';
import { APP_LUCIDE_ICONS } from '../../core/lucide-icons';
import { MatchService } from '../../core/services/match.service';
import { ProfileService } from '../../core/services/profile.service';
import { ReportService } from '../../core/services/report.service';
import {
  SAVED_PROFILES_STORAGE_KEY,
  SavedProfilesService,
} from '../../core/services/saved-profiles.service';
import { SwipeService } from '../../core/services/swipe.service';
import { DiscoverComponent } from './discover.component';

describe('Feature: Discover Save for later button', () => {
  let fixture: ComponentFixture<DiscoverComponent>;
  let component: DiscoverComponent;
  const swipeService = { swipe: vi.fn(), rewind: vi.fn() };
  const profileService = { getMe: vi.fn(), getMyDeck: vi.fn() };

  beforeAll(() => {
    try {
      TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
      // ng test already initialized the environment
    }
  });

  beforeEach(async () => {
    localStorage.clear();
    swipeService.swipe.mockReset();
    swipeService.rewind.mockReset();
    profileService.getMe.mockReset();
    profileService.getMyDeck.mockReset();

    profileService.getMe.mockReturnValue(of(meProfile()));
    profileService.getMyDeck.mockReturnValue(of({
      items: [card('p-1', 'Mila', 24), card('p-2', 'Nora', 28)],
      nextCursor: null,
      generation: 1,
      cursorReset: false,
      state: 'READY',
    }));

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [DiscoverComponent],
      providers: [
        SavedProfilesService,
        { provide: ProfileService, useValue: profileService },
        { provide: SwipeService, useValue: swipeService },
        { provide: MatchService, useValue: { getMatches: vi.fn(() => of([])), createConversation: vi.fn() } },
        { provide: ReportService, useValue: { reportProfile: vi.fn() } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: LUCIDE_ICONS, multi: true, useValue: new LucideIconProvider(APP_LUCIDE_ICONS) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DiscoverComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture?.destroy();
    localStorage.clear();
  });

  it('Scenario: Given a card in Discover, when the action buttons render, then Save for later with bookmark icon appears to the right of Like and starts unpressed', () => {
    // Given / When
    const root = fixture.nativeElement as HTMLElement;
    const buttons = [...root.querySelectorAll('.action-buttons button')] as HTMLButtonElement[];
    const likeIndex = buttons.findIndex(btn => btn.getAttribute('aria-label') === 'Like');
    const saveIndex = buttons.findIndex(btn => btn.getAttribute('aria-label') === 'Save for later');

    // Then
    expect(likeIndex).toBeGreaterThanOrEqual(0);
    expect(saveIndex).toBe(likeIndex + 1);

    const saveBtn = buttons[saveIndex];
    expect(saveBtn.getAttribute('aria-pressed')).toBe('false');
    expect(saveBtn.classList.contains('saved')).toBe(false);
    expect(saveBtn.querySelector('lucide-icon')?.getAttribute('name')).toBe('bookmark');
    const svg = saveBtn.querySelector('svg.lucide-bookmark');
    expect(svg).not.toBeNull();
    expect(svg?.classList.contains('saved-fill')).toBe(false);
  });

  it('Scenario: Given an unsaved card in Discover, when Save for later is clicked, then it persists profileId/name/age, marks button pressed with filled icon, shows Saved toast, and does not swipe', () => {
    // Given
    const root = fixture.nativeElement as HTMLElement;
    const saveBtn = root.querySelector('button[aria-label="Save for later"]') as HTMLButtonElement;

    // When
    saveBtn.click();
    fixture.detectChanges();

    // Then
    expect(saveBtn.getAttribute('aria-pressed')).toBe('true');
    expect(saveBtn.classList.contains('saved')).toBe(true);
    expect(saveBtn.querySelector('svg.lucide-bookmark')?.classList.contains('saved-fill')).toBe(true);
    expect(root.querySelector('.toast')?.textContent?.trim()).toBe('Saved');

    expect(swipeService.swipe).not.toHaveBeenCalled();
    expect(component.currentIndex()).toBe(0);
    expect(component.leavingId()).toBeNull();

    const stored = JSON.parse(localStorage.getItem(SAVED_PROFILES_STORAGE_KEY) || '[]');
    expect(stored).toEqual([{ profileId: 'p-1', name: 'Mila', age: 24 }]);
  });

  it('Scenario: Given a saved card in Discover, when Save for later is clicked again, then it removes the profile, clears pressed and filled state, shows Removed toast, and does not swipe', () => {
    // Given
    const root = fixture.nativeElement as HTMLElement;
    const saveBtn = root.querySelector('button[aria-label="Save for later"]') as HTMLButtonElement;
    saveBtn.click();
    fixture.detectChanges();

    // When
    saveBtn.click();
    fixture.detectChanges();

    // Then
    expect(saveBtn.getAttribute('aria-pressed')).toBe('false');
    expect(saveBtn.classList.contains('saved')).toBe(false);
    expect(saveBtn.querySelector('svg.lucide-bookmark')?.classList.contains('saved-fill')).toBe(false);
    expect(root.querySelector('.toast')?.textContent?.trim()).toBe('Removed');

    expect(swipeService.swipe).not.toHaveBeenCalled();
    expect(component.currentIndex()).toBe(0);
    expect(JSON.parse(localStorage.getItem(SAVED_PROFILES_STORAGE_KEY) || '[]')).toEqual([]);
  });

  it('Scenario: Given the first profile is saved, when Discover moves to the next profile, then Save for later reflects the next profile unsaved state', () => {
    // Given
    const root = fixture.nativeElement as HTMLElement;
    const saveBtn = root.querySelector('button[aria-label="Save for later"]') as HTMLButtonElement;
    saveBtn.click();
    fixture.detectChanges();
    expect(saveBtn.getAttribute('aria-pressed')).toBe('true');

    // When
    component.currentIndex.set(1);
    fixture.detectChanges();

    // Then
    expect(saveBtn.getAttribute('aria-pressed')).toBe('false');
    expect(saveBtn.classList.contains('saved')).toBe(false);
  });

  it('Scenario: Given the current card is already leaving, when Discover renders, then Save for later is disabled and ignores clicks', () => {
    // Given
    const root = fixture.nativeElement as HTMLElement;
    const saveBtn = root.querySelector('button[aria-label="Save for later"]') as HTMLButtonElement;
    component.leavingId.set('p-1');
    fixture.detectChanges();

    // When
    component.toggleSaveCurrentProfile();
    fixture.detectChanges();

    // Then
    expect(saveBtn.disabled).toBe(true);
    expect(localStorage.getItem(SAVED_PROFILES_STORAGE_KEY)).toBeNull();
    expect(root.querySelector('.toast')).toBeNull();
  });

  it('Scenario: Given the current card was already saved in localStorage before opening Discover, when Discover renders, then Save for later starts pressed and filled', async () => {
    // Given
    fixture.destroy();
    localStorage.setItem(SAVED_PROFILES_STORAGE_KEY, JSON.stringify([{ profileId: 'p-1', name: 'Mila', age: 24 }]));
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [DiscoverComponent],
      providers: [
        SavedProfilesService,
        { provide: ProfileService, useValue: profileService },
        { provide: SwipeService, useValue: swipeService },
        { provide: MatchService, useValue: { getMatches: vi.fn(() => of([])), createConversation: vi.fn() } },
        { provide: ReportService, useValue: { reportProfile: vi.fn() } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: LUCIDE_ICONS, multi: true, useValue: new LucideIconProvider(APP_LUCIDE_ICONS) },
      ],
    }).compileComponents();

    // When
    fixture = TestBed.createComponent(DiscoverComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    // Then
    const saveBtn = fixture.nativeElement.querySelector('button[aria-label="Save for later"]') as HTMLButtonElement;
    expect(saveBtn.getAttribute('aria-pressed')).toBe('true');
    expect(saveBtn.querySelector('svg.lucide-bookmark')?.classList.contains('saved-fill')).toBe(true);
  });
});

function meProfile(): Profile {
  return {
    profileId: 'me',
    name: 'Alex',
    age: 27,
    gender: 'male',
    bio: 'Hello',
    city: 'Vienna',
    isActive: true,
    isDeleted: false,
    preferences: { minAge: 22, maxAge: 34, gender: 'all', maxRange: 50 },
    photos: [{ photoId: 'me-photo', url: '/me.png', position: 0, isPrimary: true }],
    hobbies: [],
  };
}

function card(profileId: string, name: string, age: number): DeckCard {
  return {
    profileId,
    name,
    age,
    city: 'Vienna',
    bio: 'Coffee, a trail, then live music.',
    isActive: true,
    preferences: { minAge: 18, maxAge: 99, gender: 'ALL', maxDistanceKm: 50 },
    photos: [{ photoId: 'p1', url: 'https://signed.example/expiring.jpg', order: 0 }],
    hobbies: [],
  };
}
