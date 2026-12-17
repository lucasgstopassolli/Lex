import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { BibleVerse } from '@/types/models';
import { getStorageValue, setStorageValue } from '@/shared/storage';

export const useFavoritesStore = defineStore('favorites', () => {
  const items = ref<BibleVerse[]>([]);
  const loaded = ref(false);

  async function load(): Promise<void> {
    items.value = await getStorageValue('favoriteVerses');
    loaded.value = true;
  }

  function isFavorite(id: string): boolean {
    return items.value.some((v) => v.id === id);
  }

  async function toggle(verse: BibleVerse): Promise<boolean> {
    const exists = isFavorite(verse.id);
    if (exists) {
      items.value = items.value.filter((v) => v.id !== verse.id);
    } else {
      items.value = [verse, ...items.value];
    }
    await setStorageValue('favoriteVerses', [...items.value]);
    return !exists;
  }

  async function remove(id: string): Promise<void> {
    items.value = items.value.filter((v) => v.id !== id);
    await setStorageValue('favoriteVerses', [...items.value]);
  }

  return {
    items,
    loaded,
    load,
    isFavorite,
    toggle,
    remove,
  };
});
