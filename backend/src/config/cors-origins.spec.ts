import { AppConfig } from './configuration';

function origins(environment: string, value: string): string[] {
  const values: Record<string, string> = { NODE_ENV: environment, CORS_ORIGINS: value };
  return new AppConfig({ get: (key: string, fallback?: unknown) => values[key] ?? fallback } as any)
    .corsOrigins;
}

describe('AppConfig.corsOrigins', () => {
  const live = 'https://www.example.com';

  it('drops every loopback origin in production', () => {
    expect(
      origins(
        'production',
        `${live}, http://localhost:3000,https://localhost,http://127.0.0.1:3000,http://[::1]:3000,http://app.localhost`,
      ),
    ).toEqual([live]);
  });

  it('keeps look-alike public hosts and leaves development unchanged', () => {
    expect(origins('production', 'https://localhost.example.com')).toEqual(['https://localhost.example.com']);
    expect(origins('development', `http://localhost:3000,${live}`)).toEqual(['http://localhost:3000', live]);
  });
});
