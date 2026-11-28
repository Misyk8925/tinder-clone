// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SAVED_PROFILES_STORAGE_KEY,
  SavedProfile,
  SavedProfilesService,
} from './saved-profiles.service';

describe('Feature: SavedProfilesService stores saved profiles in localStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('Scenario: Given an empty storage, when a profile with photos and extra fields is saved, then only profileId, name, and age are stored', () => {
    // Given
    const service = new SavedProfilesService();
    const cardWithPhotos = {
      profileId: 'p-1',
      name: 'Mila',
      age: 24,
      city: 'Vienna',
      photos: [{ photoId: 'ph-1', url: 'https://signed.example/expiring.jpg', order: 0 }],
    } as SavedProfile & { city: string; photos: unknown[] };

    // When
    service.save(cardWithPhotos);

    // Then
    expect(service.isSaved('p-1')).toBe(true);
    expect(service.savedProfiles()).toEqual([{ profileId: 'p-1', name: 'Mila', age: 24 }]);

    const raw = localStorage.getItem(SAVED_PROFILES_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!) as Record<string, unknown>[];
    expect(parsed).toEqual([{ profileId: 'p-1', name: 'Mila', age: 24 }]);
    expect(Object.keys(parsed[0]).sort()).toEqual(['age', 'name', 'profileId']);
  });

  it('Scenario: Given saved profiles exist in localStorage, when the service initializes, then it restores only profileId, name, and age', () => {
    // Given
    localStorage.setItem(
      SAVED_PROFILES_STORAGE_KEY,
      JSON.stringify([
        { profileId: 'p-1', name: 'Mila', age: 24, photos: [{ url: 'https://expired' }] },
        { profileId: 'p-2', name: 'Nora', age: 27 },
      ]),
    );

    // When
    const service = new SavedProfilesService();

    // Then
    expect(service.savedProfiles()).toEqual([
      { profileId: 'p-1', name: 'Mila', age: 24 },
      { profileId: 'p-2', name: 'Nora', age: 27 },
    ]);
    expect(service.isSaved('p-1')).toBe(true);
    expect(service.isSaved('p-2')).toBe(true);
    expect(service.isSaved('p-3')).toBe(false);
  });

  it('Scenario: Given an unsaved profile, when toggle is called twice, then the first call saves it and the second call removes it', () => {
    // Given
    const service = new SavedProfilesService();
    const profile: SavedProfile = { profileId: 'p-1', name: 'Ada', age: 29 };

    // When
    const firstResult = service.toggle(profile);

    // Then
    expect(firstResult).toBe(true);
    expect(service.isSaved('p-1')).toBe(true);
    expect(service.savedProfiles()).toEqual([profile]);

    // When
    const secondResult = service.toggle(profile);

    // Then
    expect(secondResult).toBe(false);
    expect(service.isSaved('p-1')).toBe(false);
    expect(service.savedProfiles()).toEqual([]);
    expect(JSON.parse(localStorage.getItem(SAVED_PROFILES_STORAGE_KEY) || '[]')).toEqual([]);
  });

  it('Scenario: Given multiple saved profiles, when one is removed, then only that profile is deleted from state and localStorage', () => {
    // Given
    const service = new SavedProfilesService();
    service.save({ profileId: 'p-1', name: 'Mila', age: 24 });
    service.save({ profileId: 'p-2', name: 'Nora', age: 27 });

    // When
    service.remove('p-1');

    // Then
    expect(service.isSaved('p-1')).toBe(false);
    expect(service.isSaved('p-2')).toBe(true);
    expect(service.savedProfiles()).toEqual([{ profileId: 'p-2', name: 'Nora', age: 27 }]);
    expect(JSON.parse(localStorage.getItem(SAVED_PROFILES_STORAGE_KEY)!)).toEqual([
      { profileId: 'p-2', name: 'Nora', age: 27 },
    ]);
  });

  it('Scenario: Given a profile is already saved, when save is called again for the same profileId, then no duplicate entry is created', () => {
    // Given
    const service = new SavedProfilesService();
    service.save({ profileId: 'p-1', name: 'Mila', age: 24 });

    // When
    service.save({ profileId: 'p-1', name: 'Mila', age: 25 });

    // Then
    expect(service.savedProfiles()).toEqual([{ profileId: 'p-1', name: 'Mila', age: 25 }]);
  });

  it('Scenario: Given corrupted JSON or invalid entries in localStorage, when the service initializes, then it degrades safely without throwing', () => {
    // Given
    localStorage.setItem(SAVED_PROFILES_STORAGE_KEY, '{not-valid-json');

    // When
    const serviceFromBrokenJson = new SavedProfilesService();

    // Then
    expect(serviceFromBrokenJson.savedProfiles()).toEqual([]);

    // Given
    localStorage.setItem(
      SAVED_PROFILES_STORAGE_KEY,
      JSON.stringify([
        null,
        { profileId: '', name: 'Empty', age: 20 },
        { profileId: 'bad-age', name: 'Bad', age: '25' },
        { profileId: 'valid-1', name: 'Elena', age: 26 },
        { profileId: 'valid-1', name: 'Duplicate', age: 26 },
      ]),
    );

    // When
    const serviceFromPartial = new SavedProfilesService();

    // Then
    expect(serviceFromPartial.savedProfiles()).toEqual([
      { profileId: 'valid-1', name: 'Elena', age: 26 },
    ]);
  });

  it('Scenario: Given localStorage throws on read or write, when the service loads and toggles, then in-memory state still works without throwing', () => {
    // Given
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });

    // When
    const service = new SavedProfilesService();
    const saved = service.toggle({ profileId: 'p-1', name: 'Mila', age: 24 });

    // Then
    expect(saved).toBe(true);
    expect(service.isSaved('p-1')).toBe(true);
    expect(service.savedProfiles()).toEqual([{ profileId: 'p-1', name: 'Mila', age: 24 }]);
  });

  it('Scenario: Given invalid profile input, when toggle is called, then it returns false and stores nothing', () => {
    // Given
    const service = new SavedProfilesService();

    // When
    const emptyIdResult = service.toggle({ profileId: '', name: 'Mila', age: 24 });
    const nanAgeResult = service.toggle({ profileId: 'p-1', name: 'Mila', age: Number.NaN });

    // Then
    expect(emptyIdResult).toBe(false);
    expect(nanAgeResult).toBe(false);
    expect(service.savedProfiles()).toEqual([]);
    expect(localStorage.getItem(SAVED_PROFILES_STORAGE_KEY)).toBeNull();
  });

  it('Scenario: Given non-array JSON in localStorage, when the service initializes, then it returns an empty list', () => {
    // Given
    localStorage.setItem(SAVED_PROFILES_STORAGE_KEY, JSON.stringify({ profileId: 'p-1' }));

    // When
    const service = new SavedProfilesService();

    // Then
    expect(service.savedProfiles()).toEqual([]);
  });
});
