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
    };

export interface ExtensionMessageResponse {
  ok: boolean;
  error?: string;
}
