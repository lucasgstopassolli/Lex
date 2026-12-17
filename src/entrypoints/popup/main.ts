import '@fontsource-variable/quicksand';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/fleur-de-leah';
import '@/assets/styles/base.css';

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import { getStorageValue, runMigrations } from '@/shared/storage';

async function bootstrap() {
  await runMigrations();

  const lastRoute = await getStorageValue('uiLastRoute');
  if (lastRoute && lastRoute !== '/') {
    await router.replace(lastRoute);
  }

  const app = createApp(App);
  app.use(createPinia());
  app.use(router);
  app.mount('#app');
}

void bootstrap();
