/** Removes HTML tags and control characters from user text. React escapes on render; this is defence in depth. */
export function cleanText(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function extractHashtags(text: string): string[] {
  const tags = new Set<string>();
  for (const m of text.matchAll(/#([\p{L}\p{N}_]{2,40})/gu)) tags.add(m[1].toLowerCase());
  return [...tags].slice(0, 20);
}

export function extractMentions(text: string): string[] {
  const names = new Set<string>();
  for (const m of text.matchAll(/@([a-zA-Z0-9_.]{3,24})/g)) names.add(m[1].toLowerCase());
  return [...names].slice(0, 20);
}

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 40);
}
