import type { BibleVerse } from '@/types/models';
import { stripHtml } from '@/shared/sanitize';

const BOLLS_BASE_URL = 'https://bolls.life/get-text/ARA';
const BIBLE_API_URL = 'https://bible-api.com/data/almeida/random/PRO,PSA,ECC';

interface BookSpec {
  bollsId: number;
  bookId: string; // usado na URL do Bíblia Online (ex: sl, pv, ec ou PRO, PSA, ECC)
  bibliaOnlineSlug: string;
  name: string;
  chapters: number;
}

const CURATED_BOOKS: readonly BookSpec[] = [
  { bollsId: 19, bookId: 'PSA', bibliaOnlineSlug: 'sl', name: 'Salmos', chapters: 150 },
  { bollsId: 20, bookId: 'PRO', bibliaOnlineSlug: 'pv', name: 'Provérbios', chapters: 31 },
  { bollsId: 21, bookId: 'ECC', bibliaOnlineSlug: 'ec', name: 'Eclesiastes', chapters: 12 },
];

const OFFLINE_FALLBACK_VERSES: readonly BibleVerse[] = [
  {
    id: 'PRO-3-3:5',
    book: 'Provérbios',
    bookId: 'PRO',
    chapter: 3,
    verse: '3:5',
    content:
      'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento.',
  },
  {
    id: 'PRO-3-3:6',
    book: 'Provérbios',
    bookId: 'PRO',
    chapter: 3,
    verse: '3:6',
    content: 'Reconhece-o em todos os teus caminhos, e ele endireitará as tuas veredas.',
  },
  {
    id: 'PSA-23-23:1',
    book: 'Salmos',
    bookId: 'PSA',
    chapter: 23,
    verse: '23:1',
    content: 'O Senhor é o meu pastor; nada me faltará.',
  },
  {
    id: 'PSA-46-46:1',
    book: 'Salmos',
    bookId: 'PSA',
    chapter: 46,
    verse: '46:1',
    content: 'Deus é o nosso refúgio e fortaleza, socorro bem presente nas tribulações.',
  },
  {
    id: 'PSA-119-119:105',
    book: 'Salmos',
    bookId: 'PSA',
    chapter: 119,
    verse: '119:105',
    content: 'Lâmpada para os meus pés é a tua palavra e, luz para os meus caminhos.',
  },
  {
    id: 'PRO-16-16:3',
    book: 'Provérbios',
    bookId: 'PRO',
    chapter: 16,
    verse: '16:3',
    content: 'Confia ao Senhor as tuas obras, e os teus desígnios serão estabelecidos.',
  },
  {
    id: 'ECC-3-3:1',
    book: 'Eclesiastes',
    bookId: 'ECC',
    chapter: 3,
    verse: '3:1',
    content: 'Tudo tem o seu tempo determinado, e há tempo para todo propósito debaixo do céu.',
  },
  {
    id: 'ECC-9-9:10',
    book: 'Eclesiastes',
    bookId: 'ECC',
    chapter: 9,
    verse: '9:10',
    content: 'Tudo quanto te vier à mão para fazer, faze-o conforme as tuas forças.',
  },
  {
    id: 'PSA-37-37:5',
    book: 'Salmos',
    bookId: 'PSA',
    chapter: 37,
    verse: '37:5',
    content: 'Entrega o teu caminho ao Senhor, confia nele, e o mais ele fará.',
  },
  {
    id: 'PRO-4-4:23',
    book: 'Provérbios',
    bookId: 'PRO',
    chapter: 4,
    verse: '4:23',
    content: 'Sobre tudo o que se deve guardar, guarda o coração, porque dele procedem as fontes da vida.',
  },
];

interface BollsVerseRow {
  verse: number;
  text: string;
}

interface BibleApiResponse {
  random_verse?: {
    chapter: number;
    verse: number;
    book: string;
    text: string;
    book_id: string;
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP error: ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromBollsLife(timeoutMs: number): Promise<BibleVerse> {
  const book = CURATED_BOOKS[Math.floor(Math.random() * CURATED_BOOKS.length)]!;
  const chapter = Math.floor(Math.random() * book.chapters) + 1;
  const rows = await fetchJsonWithTimeout<BollsVerseRow[]>(
    `${BOLLS_BASE_URL}/${book.bollsId}/${chapter}/`,
    timeoutMs,
  );

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Empty chapter from Bolls API');
  }

  const picked = rows[Math.floor(Math.random() * rows.length)]!;
  const verseNumber = `${chapter}:${picked.verse}`;
  const content = stripHtml(picked.text).replace(/\s+/g, ' ').trim();

  return {
    id: `${book.bookId}-${chapter}-${verseNumber}`,
    book: book.name,
    bookId: book.bookId,
    chapter,
    verse: verseNumber,
    content,
  };
}

async function fetchFromBibleApi(timeoutMs: number): Promise<BibleVerse> {
  const data = await fetchJsonWithTimeout<BibleApiResponse>(BIBLE_API_URL, timeoutMs);
  if (!data?.random_verse) {
    throw new Error('Invalid Bible API payload');
  }

  const { chapter, verse, book, text, book_id } = data.random_verse;
  const verseNumber = `${chapter}:${verse}`;
  const content = text.trim();

  return {
    id: `${book_id}-${chapter}-${verseNumber}`,
    book,
    bookId: book_id,
    chapter,
    verse: verseNumber,
    content,
  };
}

export async function fetchRandomVerse(timeoutMs = 6000): Promise<BibleVerse> {
  try {
    return await fetchFromBollsLife(timeoutMs);
  } catch {
    try {
      return await fetchFromBibleApi(Math.min(timeoutMs, 5000));
    } catch {
      const fallback =
        OFFLINE_FALLBACK_VERSES[Math.floor(Math.random() * OFFLINE_FALLBACK_VERSES.length)]!;
      return { ...fallback };
    }
  }
}

export function formatVerseForClipboard(verse: BibleVerse): string {
  return `${verse.content} (${verse.book} ${verse.verse})`;
}

const BOOK_SLUG_MAP: Record<string, string> = {
  PSA: 'sl',
  PRO: 'pv',
  ECC: 'ec',
};

export function getBibleChapterUrl(verse: BibleVerse): string {
  const slug = BOOK_SLUG_MAP[verse.bookId.toUpperCase()] ?? verse.bookId.toLowerCase();
  return `https://www.bibliaonline.com.br/ara/${slug}/${verse.chapter}`;
}
