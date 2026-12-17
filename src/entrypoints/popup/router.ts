import { createRouter, createWebHashHistory } from 'vue-router';
import HomeView from '@/features/home/HomeView.vue';
import WordPressView from '@/features/wordpress/WordPressView.vue';
import DesignView from '@/features/design/DesignView.vue';
import ToolsView from '@/features/tools/ToolsView.vue';
import SettingsView from '@/features/settings/SettingsView.vue';
import { setStorageValue } from '@/shared/storage';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/wordpress', name: 'wp-overview', component: WordPressView },
    { path: '/wordpress/plugins', name: 'wp-plugins', component: WordPressView },
    { path: '/wordpress/redirection', name: 'wp-redirection', component: WordPressView },
    { path: '/design', name: 'design-picker', component: DesignView },
    { path: '/design/contrast', name: 'design-contrast', component: DesignView },
    { path: '/design/gradient', name: 'design-gradient', component: DesignView },
    { path: '/tools', name: 'tools', component: ToolsView },
    { path: '/settings', name: 'settings', component: SettingsView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.afterEach((to) => {
  if (to.path && to.path !== '/settings') {
    void setStorageValue('uiLastRoute', to.path);
  }
});
