export interface BibleVerse {
  id: string;
  book: string;
  bookId: string;
  chapter: number;
  verse: string; // formato "cap:vers" para compatibilidade com v1
  content: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string; // HTML sanitizado via DOMPurify
  date: string; // ISO string
  pinned?: boolean;
  tags?: string[];
}

export interface WordPressDetectionResult {
  meta: boolean;
  api: boolean;
  dir: boolean;
  wpBaseUrl: string | null;
}

export interface PluginCatalogItem {
  slug: string;
  name: string;
  searchName?: string;
  description: string;
  wordpressSelector: string;
  category: 'builder' | 'seo' | 'editor' | 'migration' | 'performance' | 'security' | 'utility';
  accent: string;
  initials: string;
}

export type ToastVariant = 'success' | 'error' | 'warning' | 'info' | 'loading';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

export interface ActiveTabContext {
  tabId: number | null;
  url: string | null;
  origin: string | null;
  hostname: string | null;
  pathname: string | null;
  favIconUrl: string | null;
  isHttp: boolean;
  wpDetection: WordPressDetectionResult | null;
  wpBaseUrl: string | null;
  isWordPress: boolean;
  detectingWp: boolean;
}
