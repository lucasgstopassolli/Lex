import { describe, expect, it } from 'vitest';
import { parsePluginsAdminHtml } from '@/features/wordpress/installedPlugins.service';

const SAMPLE_PLUGINS_HTML = `
<html>
  <body>
    <table>
      <tbody id="the-list">
        <tr class="active update" data-slug="elementor" data-plugin="elementor/elementor.php">
          <td class="plugin-title column-primary">
            <strong>Elementor</strong>
            <div class="row-actions visible">
              <span class="deactivate"><a href="plugins.php?action=deactivate&amp;plugin=elementor%2Felementor.php&amp;_wpnonce=abc123">Desativar</a></span>
            </div>
          </td>
          <td class="column-description desc">
            <div class="plugin-description"><p>Construtor de páginas visual.</p></div>
            <div class="active second plugin-version-author-uri">Versão 3.24.0 | Por Elementor.com</div>
          </td>
        </tr>
        <tr class="plugin-update-tr active" data-slug="elementor">
          <td colspan="4" class="plugin-update">
            <div class="update-message">
              Há uma nova versão do Elementor disponível. <a class="update-link" href="update.php?action=upgrade-plugin&amp;plugin=elementor%2Felementor.php&amp;_wpnonce=upd999">Atualizar para versão 3.25.2</a>.
            </div>
          </td>
        </tr>
        <tr class="inactive" data-slug="classic-editor" data-plugin="classic-editor/classic-editor.php">
          <td class="plugin-title column-primary">
            <strong>Classic Editor</strong>
            <div class="row-actions visible">
              <span class="activate"><a href="plugins.php?action=activate&amp;plugin=classic-editor%2Fclassic-editor.php&amp;_wpnonce=def456">Ativar</a></span>
              <span class="delete"><a href="plugins.php?action=delete-selected&amp;checked%5B0%5D=classic-editor%2Fclassic-editor.php&amp;_wpnonce=del789">Excluir</a></span>
            </div>
          </td>
          <td class="column-description desc">
            <div class="plugin-description"><p>Restaura o editor clássico.</p></div>
            <div class="inactive second plugin-version-author-uri">Version 1.6.5 | By WordPress Contributors</div>
          </td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
`;

describe('installedPlugins.service', () => {
  it('parses installed plugins, versions, status, updates and action URLs', () => {
    const result = parsePluginsAdminHtml(SAMPLE_PLUGINS_HTML, 'https://example.com/');

    expect(result.status).toBe('ok');
    expect(result.plugins).toHaveLength(2);

    const [elementor, classic] = result.plugins;
    expect(elementor?.name).toBe('Elementor');
    expect(elementor?.version).toBe('3.24.0');
    expect(elementor?.active).toBe(true);
    expect(elementor?.hasUpdate).toBe(true);
    expect(elementor?.newVersion).toBe('3.25.2');
    expect(elementor?.deactivateUrl).toContain('action=deactivate');
    expect(elementor?.updateUrl).toContain('action=upgrade-plugin');

    expect(classic?.name).toBe('Classic Editor');
    expect(classic?.version).toBe('1.6.5');
    expect(classic?.active).toBe(false);
    expect(classic?.hasUpdate).toBe(false);
    expect(classic?.activateUrl).toContain('action=activate');
    expect(classic?.deleteUrl).toContain('action=delete-selected');
  });

  it('returns unauthenticated when HTML is wp-login page', () => {
    const res = parsePluginsAdminHtml(
      '<html><body><form id="loginform"></form></body></html>',
      'https://example.com/',
    );
    expect(res.status).toBe('unauthenticated');
    expect(res.plugins).toEqual([]);
  });
});
