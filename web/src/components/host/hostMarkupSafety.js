/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

// Apply autofill defenses before the generated HTML enters the live document.
export function protectMarketSearchMarkup(html) {
  const protectedPages = String(html).replace(/<input\b[^>]*\bid="mkxQ"[^>]*>/g, (tag) => {
    let protectedTag = tag;
    if (!/\svalue\s*=/i.test(protectedTag)) {
      protectedTag = protectedTag.replace('<input', '<input value=""');
    }
    if (/\sautocomplete\s*=\s*"[^"]*"/i.test(protectedTag)) {
      protectedTag = protectedTag.replace(/\sautocomplete\s*=\s*"[^"]*"/i, ' autocomplete="one-time-code"');
    } else {
      protectedTag = protectedTag.replace('<input', '<input autocomplete="one-time-code"');
    }
    if (!/\sreadonly(?:\s|=|\/?>)/i.test(protectedTag)) {
      protectedTag = protectedTag.replace('<input', '<input readonly');
    }
    return protectedTag;
  });
  return protectedPages.replace(/(<div class="st-pw">)([\s\S]*?)(<\/div>)/, (match, start, body, end) => {
    return start + body.replace(/<input\b[^>]*\btype="password"[^>]*>/g, '') + end;
  });
}

// The console is present in every public page's generated markup. Create its
// password controls only when the signed-in user opens the personal settings.
export function mountConsolePasswordFields(root) {
  const box = root?.querySelector('.st-pw');
  const button = box?.querySelector('button');
  if (!box || !button || box.querySelector('input[type="password"]')) return;
  [
    ['当前密码', 'current-password'],
    ['新密码（至少 8 位）', 'new-password'],
    ['确认新密码', 'new-password'],
  ].forEach(([placeholder, autocomplete]) => {
    const input = root.ownerDocument.createElement('input');
    input.type = 'password';
    input.placeholder = placeholder;
    input.autocomplete = autocomplete;
    box.insertBefore(input, button);
  });
}

export function unmountConsolePasswordFields(root) {
  root?.querySelectorAll('.st-pw input').forEach((input) => input.remove());
}

// Template contents are inert: password managers cannot discover or fill the
// login fields until the auth dialog explicitly mounts them.
export function isolateClosedAuthFormsMarkup(html) {
  const source = String(html);
  if (source.includes('id="authFormsTemplate"')) return source;
  return source.replace(
    /(<form class="ath-pane" data-pane="login"[\s\S]*?<\/form>)(\s*<form class="ath-pane" data-pane="signup"[\s\S]*?<\/form>)/,
    '<template id="authFormsTemplate">$1$2</template>',
  );
}
