import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import PluginCard from '@/features/wordpress/PluginCard.vue';
import { pluginsCatalog } from '@/data/plugins';

describe('PluginCard', () => {
  it('emits install and view events with plugin payload', async () => {
    const plugin = pluginsCatalog[0]!;
    const wrapper = mount(PluginCard, {
      props: { plugin },
    });

    expect(wrapper.text()).toContain(plugin.name);

    await wrapper.find('button[aria-label="Instalar plugin"]').trigger('click');
    await wrapper.find('button[aria-label="Visualizar plugin no wp-admin"]').trigger('click');

    expect(wrapper.emitted('install')?.[0]?.[0]).toEqual(plugin);
    expect(wrapper.emitted('view')?.[0]?.[0]).toEqual(plugin);
  });
});
