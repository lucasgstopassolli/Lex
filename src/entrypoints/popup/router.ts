import { createRouter, createWebHashHistory } from 'vue-router';
import HomeView from '@/features/home/HomeView.vue';
import WordPressView from '@/features/wordpress/WordPressView.vue';
import DesignView from '@/features/design/DesignView.vue';
import CssToolsView from '@/features/design/CssToolsView.vue';
import ToolsView from '@/features/tools/ToolsView.vue';
import SettingsView from '@/features/settings/SettingsView.vue';
import { setStorageValue } from '@/shared/storage';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/wordpress', name: 'wp-overview', component: WordPressView },
    { path: '/wordpress/plugins', name: 'wp-plugins', component: WordPressView },

    // Design (Inspeção da página ativa)
    { path: '/design', name: 'design-palette', component: DesignView },
    { path: '/design/typography', name: 'design-typography', component: DesignView },
    { path: '/design/grid', name: 'design-grid', component: DesignView },
    { path: '/design/assets', name: 'design-assets', component: DesignView },
    { path: '/design/inspector', name: 'design-inspector', component: DesignView },

    // CSS (Geradores visuais)
    { path: '/css', name: 'css-contrast', component: CssToolsView },
    { path: '/css/gradient', name: 'css-gradient', component: CssToolsView },
    { path: '/css/shadow', name: 'css-shadow', component: CssToolsView },
    { path: '/css/clamp', name: 'css-clamp', component: CssToolsView },
    { path: '/css/glass', name: 'css-glass', component: CssToolsView },
    { path: '/css/units', name: 'css-units', component: CssToolsView },

    // Compatibilidade com rotas antigas salvas em uiLastRoute
    { path: '/design/contrast', redirect: '/css' },
    { path: '/design/gradient', redirect: '/css/gradient' },
    { path: '/design/shadow', redirect: '/css/shadow' },
    { path: '/design/clamp', redirect: '/css/clamp' },
    { path: '/design/glass', redirect: '/css/glass' },
    { path: '/design/units', redirect: '/css/units' },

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
