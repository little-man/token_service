/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { beforeAll, describe, expect, mock, test } from 'bun:test';

const EmptyComponent = () => null;
mock.module('@douyinfe/semi-ui', () => ({ Button: EmptyComponent }));
mock.module('lucide-react', () => ({
  ArrowRight: EmptyComponent,
  AudioLines: EmptyComponent,
  FlaskConical: EmptyComponent,
  Image: EmptyComponent,
  MessageSquareText: EmptyComponent,
  ShieldCheck: EmptyComponent,
  Video: EmptyComponent,
}));
mock.module('../Playground', () => ({ default: EmptyComponent }));
mock.module('../../context/User', () => ({ UserContext: {} }));
mock.module('./PageChrome', () => ({
  PageHero: EmptyComponent,
  PageShell: EmptyComponent,
}));

let buildAuthPath;
let buildTrialPath;
beforeAll(async () => {
  ({ buildAuthPath, buildTrialPath } = await import('./TrialPage'));
});

describe('trial auth redirects', () => {
  test('retains only model and scene in the internal trial path', () => {
    expect(
      buildTrialPath(
        '?model=deepseek-chat&scene=image&redirect=https%3A%2F%2Fevil.example&utm_source=ad',
      ),
    ).toBe('/trial?model=deepseek-chat&scene=image');
  });

  test('round-trips login and register redirects without losing the selected scene', () => {
    const loginPath = buildAuthPath(
      '/login',
      '?model=deepseek-chat&scene=text&aff=ignored',
      'video',
    );
    const loginUrl = new URL(loginPath, 'https://token.example');
    const redirect = loginUrl.searchParams.get('redirect');

    expect(loginUrl.pathname).toBe('/login');
    expect(redirect).toBe('/trial?model=deepseek-chat&scene=video');
    expect(buildAuthPath('/register', '?scene=audio')).toBe(
      `/register?redirect=${encodeURIComponent('/trial?scene=audio')}`,
    );
  });

  test('does not turn unlisted query parameters into an external redirect', () => {
    const path = buildAuthPath(
      '/login',
      '?next=https%3A%2F%2Fevil.example&redirect=%2F%2Fevil.example',
    );
    const redirect = new URL(path, 'https://token.example').searchParams.get(
      'redirect',
    );

    expect(redirect).toBe('/trial');
  });
});
