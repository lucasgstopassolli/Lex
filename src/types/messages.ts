import type { PluginCatalogItem } from '@/types/models';
import type { InstalledPlugin } from '@/features/wordpress/installedPlugins.service';

export type ExtensionMessage =
  | {
      type: 'CREATE_NEW_TAB';
      url: string;
      active?: boolean;
    }
  | {
      type: 'REGISTER_WP_ISLAND';
      origins: string[];
    }
  | {
      type: 'UNREGISTER_WP_ISLAND';
    }
  | {
      type: 'VIEW_WP_PLUGIN';
      tabId: number;
      wpBase: string;
      plugin: PluginCatalogItem;
    }
  | {
      type: 'INSTALL_WP_PLUGIN';
      tabId: number;
      wpBase: string;
      plugin: PluginCatalogItem;
    }
  | {
      type: 'TOGGLE_WP_PLUGIN';
      plugin: InstalledPlugin;
    }
  | {
      type: 'DELETE_WP_PLUGIN';
      plugin: InstalledPlugin;
    };

export interface ExtensionMessageResponse {
  ok: boolean;
  error?: string;
  errorKey?: string;
}
