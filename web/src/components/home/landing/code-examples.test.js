/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import { createCodeExamples, getApiBaseURL } from './code-examples';

describe('getApiBaseURL', () => {
  test('uses the configured server address and removes trailing slashes', () => {
    expect(
      getApiBaseURL('https://api.example.com///', 'https://app.example.com'),
    ).toBe('https://api.example.com/v1');
  });

  test('collapses one or repeated v1 suffixes', () => {
    expect(getApiBaseURL('https://api.example.com/v1/', '')).toBe(
      'https://api.example.com/v1',
    );
    expect(getApiBaseURL('https://api.example.com/gateway/v1/v1///', '')).toBe(
      'https://api.example.com/gateway/v1',
    );
  });

  test('removes query strings and fragments from the configured address', () => {
    expect(
      getApiBaseURL('https://api.example.com/gateway/?from=home#docs', ''),
    ).toBe('https://api.example.com/gateway/v1');
  });

  test('falls back to the current origin for missing or invalid addresses', () => {
    expect(getApiBaseURL('', 'https://app.example.com')).toBe(
      'https://app.example.com/v1',
    );
    expect(getApiBaseURL('file:///tmp/api', 'https://app.example.com')).toBe(
      'https://app.example.com/v1',
    );
  });
});

describe('createCodeExamples', () => {
  const baseURL = 'https://api.example.com/custom/v1';
  const examples = createCodeExamples(baseURL);
  const languages = [
    'curl',
    'python',
    'node',
    'typescript',
    'go',
    'java',
    'php',
  ];

  test('provides all seven integration languages with the real base URL', () => {
    expect(Object.keys(examples).sort()).toEqual([...languages].sort());
    for (const language of languages) {
      expect(examples[language]).toContain(baseURL);
      expect(examples[language]).toContain('YOUR_MODEL_ID');
      expect(examples[language]).toContain('YOUR_API_KEY');
    }
  });

  test('contains only credential placeholders and no sensitive keys', () => {
    for (const language of languages) {
      expect(examples[language]).not.toMatch(/sk-[a-z0-9]/i);
      expect(examples[language]).not.toContain('Bearer sk-');
    }
  });

  test('uses language-specific HTTP and SDK constructs', () => {
    expect(examples.curl).toContain("curl '");
    expect(examples.python).toContain('from openai import OpenAI');
    expect(examples.node).toContain('new OpenAI({');
    expect(examples.typescript).toContain('const client: OpenAI');
    expect(examples.typescript).toContain('process.env.API_KEY');
    expect(examples.typescript).not.toContain('GR_API_KEY');
    expect(examples.go).toContain('http.NewRequest(');
    expect(examples.java).toContain('public class ApiGatewayExample {');
    expect(examples.java).not.toContain('GemrouterExample');
    expect(examples.java).toContain('HttpRequest.newBuilder()');
    expect(examples.php).toContain('curl_init(');
  });
});
