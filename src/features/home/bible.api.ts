import type { BibleVerse } from '@/types/models';

const BIBLE_API_URL = 'https://bible-api.com/data/almeida/random/PRO,PSA,ECC';

interface BibleApiResponse {
  random_verse?: {
    chapter: number;
    verse: number;
    book: string;
    text: string;
    book_id: string;
  };
}

export async function fetchRandomVerse(timeoutMs = 10000): Promise<BibleVerse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(BIBLE_API_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP error: ${res.status}`);
    }
    const data = (await res.json()) as BibleApiResponse;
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
  } finally {
    clearTimeout(timer);
  }
}

export function formatVerseForClipboard(verse: BibleVerse): string {
  return `${verse.content} (${verse.book} ${verse.verse})`;
}

export function getBibleChapterUrl(verse: BibleVerse): string {
  return `https://www.bibliaonline.com.br/ara/${verse.bookId}/${verse.chapter}/`;
}
