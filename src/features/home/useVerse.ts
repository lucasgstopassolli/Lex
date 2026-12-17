import { ref } from 'vue';
import type { BibleVerse } from '@/types/models';
import { fetchRandomVerse } from './bible.api';

const cachedVerse = ref<BibleVerse | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);

export function useVerse() {
  async function loadVerse(force = false): Promise<void> {
    if (cachedVerse.value && !force) return;
    loading.value = true;
    error.value = null;
    try {
      cachedVerse.value = await fetchRandomVerse();
    } catch {
      error.value = 'Não foi possível carregar o versículo. Tente novamente mais tarde.';
    } finally {
      loading.value = false;
    }
  }

  return {
    verse: cachedVerse,
    loading,
    error,
    loadVerse,
  };
}
