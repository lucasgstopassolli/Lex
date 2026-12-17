import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ContrastChecker from '@/features/design/ContrastChecker.vue';

describe('ContrastChecker', () => {
  it('renders initial AAA contrast ratio and updates on input', async () => {
    const wrapper = mount(ContrastChecker);
    expect(wrapper.find('[data-testid="badge-normal"]').text()).toBe('AAA');

    const bgHex = wrapper.find('input[aria-label="HEX cor de fundo"]');
    const fgHex = wrapper.find('input[aria-label="HEX cor do texto"]');
    await bgHex.setValue('#FFFFFF');
    await fgHex.setValue('#777777');

    expect(wrapper.find('[data-testid="contrast-ratio"]').text()).toBe('4.48:1');
    expect(wrapper.find('[data-testid="badge-normal"]').text()).toBe('FAIL');
    expect(wrapper.find('[data-testid="badge-large"]').text()).toBe('AA');
  });
});
