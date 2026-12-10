/**
 * Render the one piece of markup prose may carry.
 *
 * `my_take` is Luke's text, published as written, so the only thing that
 * becomes HTML is a single link per `[label](/path)` or `[label](https://…)`.
 * Everything else is escaped: a stray `<` in a take stays a `<` on the page.
 */
export function linkify(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  return escaped.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, href: string) => {
    if (!/^(https?:\/\/|\/)/.test(href)) return match;
    const external = href.startsWith('http');
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${href}" class="text-frost-400 hover:underline"${attrs}>${label}</a>`;
  });
}
