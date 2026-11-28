import { Injectable, signal } from '@angular/core';

export interface SavedProfile {
  profileId: string;
  name: string;
  age: number;
}

export const SAVED_PROFILES_STORAGE_KEY = 'lunari-saved-profiles';

@Injectable({ providedIn: 'root' })
export class SavedProfilesService {
  private readonly items = signal<SavedProfile[]>(this.readStorage());
  readonly savedProfiles = this.items.asReadonly();

  isSaved(profileId: string): boolean {
    return this.items().some(item => item.profileId === profileId);
  }

  save(profile: SavedProfile): boolean {
    const entry = this.sanitize(profile);
    if (!entry) return false;

    const current = this.items();
    const index = current.findIndex(item => item.profileId === entry.profileId);
    const next = index >= 0
      ? current.map((item, i) => (i === index ? entry : item))
      : [...current, entry];

    this.items.set(next);
    this.writeStorage(next);
    return true;
  }

  remove(profileId: string): void {
    const current = this.items();
    const next = current.filter(item => item.profileId !== profileId);
    if (next.length === current.length) return;

    this.items.set(next);
    this.writeStorage(next);
  }

  toggle(profile: SavedProfile): boolean {
    if (this.isSaved(profile.profileId)) {
      this.remove(profile.profileId);
      return false;
    }
    return this.save(profile);
  }

  private sanitize(raw: unknown): SavedProfile | null {
    if (!raw || typeof raw !== 'object') return null;
    const candidate = raw as Record<string, unknown>;
    if (
      typeof candidate['profileId'] !== 'string' ||
      candidate['profileId'].length === 0 ||
      typeof candidate['name'] !== 'string' ||
      typeof candidate['age'] !== 'number' ||
      !Number.isFinite(candidate['age'])
    ) {
      return null;
    }
    return {
      profileId: candidate['profileId'],
      name: candidate['name'],
      age: candidate['age'],
    };
  }

  private readStorage(): SavedProfile[] {
    try {
      const raw = localStorage.getItem(SAVED_PROFILES_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      const seen = new Set<string>();
      const valid: SavedProfile[] = [];
      for (const item of parsed) {
        const entry = this.sanitize(item);
        if (entry && !seen.has(entry.profileId)) {
          seen.add(entry.profileId);
          valid.push(entry);
        }
      }
      return valid;
    } catch {
      return [];
    }
  }

  private writeStorage(items: SavedProfile[]): void {
    try {
      localStorage.setItem(SAVED_PROFILES_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Keep the in-memory list for this session when storage is unavailable.
    }
  }
}
