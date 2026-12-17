import { describe, expect, it } from 'vitest';
import { buildRedirectionPayload } from '@/features/wordpress/redirection.service';

describe('redirection.service', () => {
  it('builds the exact Redirection REST API 301 payload', () => {
    expect(buildRedirectionPayload('/old-page/', '/new-page/')).toEqual({
      id: 0,
      url: '/old-page/',
      title: '',
      match_data: {
        source: {
          flag_regex: false,
          flag_trailing: true,
          flag_case: true,
          flag_query: 'exact',
        },
        options: {},
      },
      match_type: 'url',
      action_type: 'url',
      position: 0,
      group_id: 1,
      action_code: 301,
      action_data: { url: '/new-page/' },
    });
  });
});
