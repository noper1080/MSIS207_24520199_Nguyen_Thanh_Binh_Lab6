import * as z from 'zod/v4';

export const FindingSchema = z.object({
  file: z.string().describe('Path relative to the project root'),
  line: z.number().int().positive(),
  rule: z.enum([
    'private-key',
    'google-api-key',
    'url-credentials',
    'hardcoded-secret',
    'heroku-url',
    'env-file-not-ignored',
  ]),
  preview: z.string().describe('Masked: never the full secret'),
});

export type Finding = z.infer<typeof FindingSchema>;

interface Rule {
  rule: Finding['rule'];
  /** The first non-empty capture group (or the whole match) is the sensitive value. */
  pattern: RegExp;
  /** Not secret, so the preview can show it. */
  isPublic?: boolean;
}

const SECRET_NAME = String.raw`(?:[A-Z]+_)*(?:api_?secret|pusher_secret|private_?key)`;

// Quantifiers on repeated characters are bounded, so a long minified line cannot stall the scan.
const RULES: Rule[] = [
  { rule: 'private-key', pattern: /-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----/g },
  { rule: 'google-api-key', pattern: /AIza[\w-]{30,}/g },
  { rule: 'url-credentials', pattern: /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:/@'"`<]{1,200}:([^\s/@'"`]{1,200})@/gi },
  // Quoted in code or JSON, or an unquoted KEY=value line that looks random (long, with a digit).
  {
    rule: 'hardcoded-secret',
    pattern: new RegExp(
      String.raw`\b${SECRET_NAME}\b["']?\s{0,5}(?:[:=]\s{0,5}["'\`]([^"'\`]{8,})["'\`]|=(?=[^\s\d]*\d)([\w+/=-]{16,})\s*$)`,
      'gi',
    ),
  },
  { rule: 'heroku-url', pattern: /\b[\w-]{1,100}\.herokuapp\.com\b/gi, isPublic: true },
];

const PLACEHOLDER = /^(?:<|\$\{|your-)/i;

/** Keeps at most 4 characters, and never more than a quarter of the value. */
function mask(value: string): string {
  return `${value.slice(0, Math.min(4, Math.floor(value.length / 4)))}****`;
}

/** Pure scan of one text file. */
export function scanContent(file: string, content: string): Finding[] {
  return content.split(/\r?\n/).flatMap((text, index) =>
    RULES.flatMap(({ rule, pattern, isPublic }) =>
      [...text.matchAll(pattern)]
        .map((match) => match.slice(1).find(Boolean) ?? match[0])
        .filter((value) => !PLACEHOLDER.test(value))
        .map((value) => ({ file, line: index + 1, rule, preview: isPublic ? value : mask(value) })),
    ),
  );
}
