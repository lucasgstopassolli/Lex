import { describe, expect, it } from 'vitest';
import {
  extractLoginUrlFromHtml,
  extractLoginUrlFromRobotsTxt,
} from '@/features/wordpress/wpLoginDiscovery.service';

describe('wpLoginDiscovery.service', () => {
  it('extracts rewritten login URL from redirect_to or lostpassword links in HTML', () => {
    const html = `
      <html>
        <body>
          <p class="must-log-in">
            Você precisa <a href="https://empresa.com.br/acesso-interno/?redirect_to=https%3A%2F%2Fempresa.com.br%2Fpost%2F">fazer login</a> para comentar.
          </p>
        </body>
      </html>
    `;
    expect(extractLoginUrlFromHtml(html, 'https://empresa.com.br/post/')).toBe(
      'https://empresa.com.br/acesso-interno/',
    );
  });

  it('extracts login URL from native WordPress login form', () => {
    const html = `
      <html>
        <body>
          <form id="loginform" action="https://empresa.com.br/painel-secreto/" method="post">
            <input name="log" type="text" />
            <input name="pwd" type="password" />
          </form>
        </body>
      </html>
    `;
    expect(extractLoginUrlFromHtml(html, 'https://empresa.com.br/')).toBe(
      'https://empresa.com.br/painel-secreto/',
    );
  });

  it('extracts custom login path from robots.txt while ignoring standard wp-admin', () => {
    const robots = `
      User-agent: *
      Disallow: /wp-admin/
      Disallow: /wp-login.php
      Disallow: /acesso-restrito/
    `;
    expect(extractLoginUrlFromRobotsTxt(robots, 'https://empresa.com.br/')).toBe(
      'https://empresa.com.br/acesso-restrito/',
    );
  });

  it('returns null when no login reference exists', () => {
    expect(
      extractLoginUrlFromHtml('<html><body><h1>Olá</h1></body></html>', 'https://site.com/'),
    ).toBeNull();
    expect(
      extractLoginUrlFromRobotsTxt('User-agent: *\nDisallow: /wp-admin/\n', 'https://site.com/'),
    ).toBeNull();
  });
});
