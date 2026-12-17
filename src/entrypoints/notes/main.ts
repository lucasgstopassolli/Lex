import '@fontsource-variable/quicksand';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/fleur-de-leah';
import '@/assets/styles/base.css';

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import NotesApp from './NotesApp.vue';
import { runMigrations } from '@/shared/storage';

async function bootstrap() {
  await runMigrations();
  const app = createApp(NotesApp);
  app.use(createPinia());
  app.mount('#app');
}

void bootstrap();
