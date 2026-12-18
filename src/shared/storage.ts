import type { BibleVerse, NoteItem } from '@/types/models';
import type {
  GradientPosition,
  GradientStop,
  GradientType,
  RadialShape,
} from '@/features/design/lib/gradient';
import type { GridOverlayConfig } from '@/features/design/gridOverlay.service';
import type { InspectedElementSnapshot } from '@/features/design/cssInspector.service';
import type { ShadowLayer } from '@/features/design/lib/shadow';
import type { ClampConfig } from '@/features/design/lib/clamp';
import type { GlassConfig } from '@/features/design/lib/glass';
import type { UnitConversionInput } from '@/features/design/lib/units';
import type { OrbitHighScore } from '@/features/orbit/orbit.engine';
import type { OrbitSave } from '@/features/orbit/orbit.save';
import { sanitizeHtml } from './sanitize';

export interface SavedGradientState {
  type: GradientType;
  angle: number;
  radialShape: RadialShape;
  position: GradientPosition;
  repeating: boolean;
  exportFormat: 'css' | 'tailwind';
  stops: GradientStop[];
}

export interface SavedContrastState {
  bgColor: string;
  fgColor: string;
}

export interface SavedShadowState {
  layers: ShadowLayer[];
  lightSurface: boolean;
  exportFormat: 'css' | 'tailwind';
}

export const CURRENT_SCHEMA_VERSION = 2;

export interface StorageSchema {
  schemaVersion: number;
  notes: NoteItem[];
  favoriteVerses: BibleVerse[];
  designModeEnabled: boolean;
  uiLastRoute: string;
  authorizedWpOrigins: string[];
  enableAllWpAdmin: boolean;
  customWpLoginUrls: Record<string, string>;
  gradientState: SavedGradientState | null;
  contrastState: SavedContrastState | null;
  gridOverlayState: GridOverlayConfig | null;
  lastInspectedCss: InspectedElementSnapshot | null;
  shadowState: SavedShadowState | null;
  clampState: ClampConfig | null;
  glassState: GlassConfig | null;
  unitsState: UnitConversionInput | null;
  orbitHighScores: OrbitHighScore[];
  orbitMuted: boolean;
  orbitSave: OrbitSave | null;
}

export const DEFAULT_STORAGE: StorageSchema = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  notes: [],
  favoriteVerses: [],
  designModeEnabled: false,
  uiLastRoute: '/',
  authorizedWpOrigins: [],
  enableAllWpAdmin: true,
  customWpLoginUrls: {},
  gradientState: null,
  contrastState: null,
  gridOverlayState: null,
  lastInspectedCss: null,
  shadowState: null,
  clampState: null,
  glassState: null,
  unitsState: null,
  orbitHighScores: [],
  orbitMuted: false,
  orbitSave: null,
};

type StorageKey = keyof StorageSchema;

export async function getStorageValue<K extends StorageKey>(
  key: K,
): Promise<StorageSchema[K]> {
  const result = await chrome.storage.local.get(key);
  if (result[key] === undefined) {
    return DEFAULT_STORAGE[key];
  }
  return result[key] as StorageSchema[K];
}

export async function setStorageValue<K extends StorageKey>(
  key: K,
  value: StorageSchema[K],
): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

export async function clearAllStorage(): Promise<void> {
  await chrome.storage.local.clear();
  await chrome.storage.local.set({ schemaVersion: CURRENT_SCHEMA_VERSION });
}

export function mapLegacyTabsToRoute(legacy: {
  lastMainTab?: string;
  lastWordpressTab?: string;
  lastDesignTab?: string;
  lastToolsTab?: string;
}): string {
  switch (legacy.lastMainTab) {
    case 'but-wordpress-tab':
      if (legacy.lastWordpressTab === 'but-plugins-tab') return '/wordpress/plugins';
      return '/wordpress';
    case 'but-design-tab':
      if (legacy.lastDesignTab === 'but-contrast-checker-tab') return '/design/contrast';
      if (legacy.lastDesignTab === 'but-gradient-generator-tab') return '/design/gradient';
      return '/design';
    case 'but-tools-tab':
      return '/tools';
    case 'but-initial-tab':
    default:
      return '/';
  }
}

/**
 * Idempotent migration from Lex v1 to v2.
 * Runs in background onInstalled and defensively on popup/notes boot.
 */
export async function runMigrations(): Promise<void> {
  const current = await chrome.storage.local.get([
    'schemaVersion',
    'notes',
    'uiLastRoute',
    'lastMainTab',
    'lastWordpressTab',
    'lastDesignTab',
    'lastToolsTab',
  ]);

  const updates: Record<string, unknown> = {};

  // 1. Migrate legacy localStorage notes (when running in window context)
  if (typeof localStorage !== 'undefined') {
    const rawLocalNotes = localStorage.getItem('notes');
    const existingStorageNotes = Array.isArray(current.notes) ? current.notes : [];
    if (rawLocalNotes && existingStorageNotes.length === 0) {
      try {
        const parsed = JSON.parse(rawLocalNotes);
        if (Array.isArray(parsed)) {
          const migratedNotes: NoteItem[] = parsed
            .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
            .map((n, index) => ({
              id: typeof n.id === 'string' ? n.id : `note_migrated_${Date.now()}_${index}`,
              title: typeof n.title === 'string' ? n.title : 'Sem título',
              content: typeof n.content === 'string' ? sanitizeHtml(n.content) : '',
              date: n.date ? new Date(String(n.date)).toISOString() : new Date().toISOString(),
            }));

          updates.notes = migratedNotes;
          // Keep backup for 1 version as specified in docs/MIGRATION.md
          if (!localStorage.getItem('notes_backup_v1')) {
            localStorage.setItem('notes_backup_v1', rawLocalNotes);
          }
        }
      } catch {
        // Ignore malformed legacy localStorage data
      }
    }
  }

  // 2. Migrate legacy tab memory to uiLastRoute
  if (!current.uiLastRoute && current.lastMainTab) {
    updates.uiLastRoute = mapLegacyTabsToRoute({
      lastMainTab: typeof current.lastMainTab === 'string' ? current.lastMainTab : undefined,
      lastWordpressTab:
        typeof current.lastWordpressTab === 'string' ? current.lastWordpressTab : undefined,
      lastDesignTab: typeof current.lastDesignTab === 'string' ? current.lastDesignTab : undefined,
      lastToolsTab: typeof current.lastToolsTab === 'string' ? current.lastToolsTab : undefined,
    });
  }

  if (current.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    updates.schemaVersion = CURRENT_SCHEMA_VERSION;
  }

  if (Object.keys(updates).length > 0) {
    await chrome.storage.local.set(updates);
  }
}
