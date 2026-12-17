/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

/** Use the configured API host, collapsing trailing slashes and /v1 suffixes. */
export function getApiBaseURL(serverAddress, origin) {
  const fallbackOrigin =
    origin ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost');
  try {
    const url = new URL(serverAddress || fallbackOrigin);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      throw new Error('Invalid API address');
    }
    url.search = '';
    url.hash = '';
    const path = url.pathname.replace(/\/+$/, '').replace(/(?:\/v1)+$/i, '');
    url.pathname = (path + '/v1').replace(/\/{2,}/g, '/');
    return url.toString();
  } catch {
    return new URL('/v1', fallbackOrigin).href;
  }
}

/**
 * Build copy-ready OpenAI-compatible examples without embedding credentials.
 * Keep this module free of browser and React dependencies so it can be tested
 * directly and reused by other public integration panels.
 */
export function createCodeExamples(baseURL) {
  const quoteShell = (value) => "'" + value.replaceAll("'", "'\\''") + "'";
  const endpoint = baseURL + '/chat/completions';
  const payload =
    '{"model":"YOUR_MODEL_ID","messages":[{"role":"user","content":"Hello"}]}';

  return {
    curl: [
      'curl ' + quoteShell(endpoint) + ' \\',
      '  -H "Authorization: Bearer YOUR_API_KEY" \\',
      '  -H "Content-Type: application/json" \\',
      "  -d '{",
      '    "model": "YOUR_MODEL_ID",',
      '    "messages": [{"role": "user", "content": "Hello"}]',
      "  }'",
    ].join('\n'),
    python: [
      'from openai import OpenAI',
      '',
      'client = OpenAI(',
      '    base_url=' + JSON.stringify(baseURL) + ',',
      '    api_key="YOUR_API_KEY",',
      ')',
      'response = client.chat.completions.create(',
      '    model="YOUR_MODEL_ID",',
      '    messages=[{"role": "user", "content": "Hello"}],',
      ')',
      'print(response.choices[0].message.content)',
    ].join('\n'),
    node: [
      "import OpenAI from 'openai';",
      '',
      'const client = new OpenAI({',
      '  baseURL: ' + JSON.stringify(baseURL) + ',',
      "  apiKey: 'YOUR_API_KEY',",
      '});',
      'const response = await client.chat.completions.create({',
      "  model: 'YOUR_MODEL_ID',",
      "  messages: [{ role: 'user', content: 'Hello' }],",
      '});',
      'console.log(response.choices[0].message.content);',
    ].join('\n'),
    typescript: [
      "import OpenAI from 'openai';",
      '',
      'const client: OpenAI = new OpenAI({',
      '  baseURL: ' + JSON.stringify(baseURL) + ',',
      "  apiKey: process.env.API_KEY ?? 'YOUR_API_KEY',",
      '});',
      'const response: OpenAI.Chat.Completions.ChatCompletion =',
      '  await client.chat.completions.create({',
      "    model: 'YOUR_MODEL_ID',",
      "    messages: [{ role: 'user', content: 'Hello' }],",
      '  });',
      'console.log(response.choices[0].message.content);',
    ].join('\n'),
    go: [
      'package main',
      '',
      'import (',
      '  "bytes"',
      '  "net/http"',
      ')',
      '',
      'func main() {',
      '  payload := []byte(`' + payload + '`)',
      '  req, _ := http.NewRequest(',
      '    http.MethodPost,',
      '    ' + JSON.stringify(endpoint) + ',',
      '    bytes.NewBuffer(payload),',
      '  )',
      '  req.Header.Set("Authorization", "Bearer YOUR_API_KEY")',
      '  req.Header.Set("Content-Type", "application/json")',
      '  resp, _ := (&http.Client{}).Do(req)',
      '  defer resp.Body.Close()',
      '}',
    ].join('\n'),
    java: [
      'import java.net.URI;',
      'import java.net.http.HttpClient;',
      'import java.net.http.HttpRequest;',
      'import java.net.http.HttpResponse;',
      '',
      'public class ApiGatewayExample {',
      '  public static void main(String[] args) throws Exception {',
      '    String body = "' + payload.replaceAll('"', '\\"') + '";',
      '    HttpRequest request = HttpRequest.newBuilder()',
      '      .uri(URI.create(' + JSON.stringify(endpoint) + '))',
      '      .header("Authorization", "Bearer YOUR_API_KEY")',
      '      .header("Content-Type", "application/json")',
      '      .POST(HttpRequest.BodyPublishers.ofString(body))',
      '      .build();',
      '    HttpResponse<String> response = HttpClient.newHttpClient()',
      '      .send(request, HttpResponse.BodyHandlers.ofString());',
      '    System.out.println(response.body());',
      '  }',
      '}',
    ].join('\n'),
    php: [
      '<?php',
      '$payload = json_encode([',
      "  'model' => 'YOUR_MODEL_ID',",
      "  'messages' => [['role' => 'user', 'content' => 'Hello']],",
      ']);',
      '$ch = curl_init(' + JSON.stringify(endpoint) + ');',
      'curl_setopt_array($ch, [',
      '  CURLOPT_RETURNTRANSFER => true,',
      '  CURLOPT_POST => true,',
      '  CURLOPT_POSTFIELDS => $payload,',
      '  CURLOPT_HTTPHEADER => [',
      "    'Authorization: Bearer YOUR_API_KEY',",
      "    'Content-Type: application/json',",
      '  ],',
      ']);',
      '$response = curl_exec($ch);',
      'curl_close($ch);',
      'echo $response;',
    ].join('\n'),
  };
}
