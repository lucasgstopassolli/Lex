import '@fontsource-variable/montserrat';
import '@fontsource-variable/jetbrains-mono';
import '@/assets/styles/base.css';

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { runMigrations } from '@/shared/storage';

async function bootstrap() {
  await runMigrations();

  const isOrbit = new URLSearchParams(window.location.search).get('view') === 'orbit';
  if (isOrbit) {
    document.title = 'Lex Orbit';
    const { default: OrbitApp } = await import('@/features/orbit/OrbitApp.vue');
    createApp(OrbitApp).mount('#app');
    return;
  }

  const { default: NotesApp } = await import('./NotesApp.vue');
  const app = createApp(NotesApp);
  app.use(createPinia());
  app.mount('#app');
}

void bootstrap();
