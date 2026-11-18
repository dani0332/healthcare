import { ReactNode } from 'react';

import { SSR_FETCH_HEADERS } from '@/lib/ssr-fetch';

type ManagedBlock = { slug: string; title: string; body: string; publishedAt: string | null } | null;

function resolveApiBase() {
  const configured = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  return configured || 'http://localhost:4000/api/v1';
}

/**
 * Fetches a published content block on the server.
 *
 * Never throws and never blocks a render: a missing block, an unseeded environment, or an
 * unreachable API all resolve to `null`, which the caller turns into the copy shipped in the
 * component. A marketing page going blank because a config service hiccuped would be a worse
 * outcome than slightly stale copy.
 */
export async function fetchContentBlock(slug: string): Promise<ManagedBlock> {
  try {
    const url = `${resolveApiBase()}/content/${encodeURIComponent(slug)}`;
    const response = await fetch(url, {
      // Named so Cloudflare does not take a datacentre request for a bot. See `ssr-fetch`.
      headers: SSR_FETCH_HEADERS,
      // Revalidated rather than cached forever, so a publish reaches the site without a deploy.
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      // Quiet in the page, loud in the logs: the caller deliberately falls back to the copy
      // shipped in the component, and that is right — but a block that silently never loads
      // is indistinguishable from one nobody has published.
      console.error(`[managed-content] ${url} answered ${response.status}; using the built-in copy.`);
      return null;
    }

    const payload = (await response.json()) as { block: ManagedBlock };
    return payload.block ?? null;
  } catch {
    return null;
  }
}

/**
 * Minimal Markdown rendering for admin-authored copy.
 *
 * Deliberately not a full Markdown engine and deliberately not `dangerouslySetInnerHTML`:
 * this content is written by admins, but rendering arbitrary HTML from the database would
 * turn a compromised admin account into stored XSS against every visitor. Headings, lists,
 * bold, and links are enough for policy and marketing copy, and every value below goes
 * through React's escaping.
 */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1] && match[2]) {
      nodes.push(
        <a
          key={`${keyPrefix}-a-${index}`}
          href={match[2]}
          className="text-[#315C42] underline underline-offset-2"
          rel="noopener noreferrer"
        >
          {match[1]}
        </a>,
      );
    } else if (match[3]) {
      nodes.push(<strong key={`${keyPrefix}-b-${index}`}>{match[3]}</strong>);
    }

    lastIndex = pattern.lastIndex;
    index += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function ManagedMarkdown({ body }: { body: string }) {
  const blocks = body.split(/\n{2,}/).filter((block) => block.trim());

  return (
    <div className="space-y-4">
      {blocks.map((block, blockIndex) => {
        const trimmed = block.trim();
        const key = `block-${blockIndex}`;

        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={key} className="mt-6 text-lg font-medium text-[#1A2E22]">
              {renderInline(trimmed.slice(4), key)}
            </h3>
          );
        }

        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={key}
              className="mt-8 font-display text-xl font-medium text-[#1A2E22]"
            >
              {renderInline(trimmed.slice(3), key)}
            </h2>
          );
        }

        if (trimmed.startsWith('# ')) {
          return (
            <h1
              key={key}
              className="page-title"
            >
              {renderInline(trimmed.slice(2), key)}
            </h1>
          );
        }

        const lines = trimmed.split('\n');
        if (lines.every((line) => /^[-*]\s+/.test(line.trim()))) {
          return (
            <ul key={key} className="list-disc space-y-1.5 pl-5 text-[#5C6D5F]">
              {lines.map((line, lineIndex) => (
                <li key={`${key}-li-${lineIndex}`}>{renderInline(line.trim().replace(/^[-*]\s+/, ''), `${key}-${lineIndex}`)}</li>
              ))}
            </ul>
          );
        }

        return (
          <p key={key} className="leading-7 text-[#5C6D5F]">
            {renderInline(trimmed, key)}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Renders the published block for `slug`, or `fallback` when nothing is published.
 */
export async function ManagedContent({ slug, fallback }: { slug: string; fallback: ReactNode }) {
  const block = await fetchContentBlock(slug);

  if (!block?.body?.trim()) {
    return <>{fallback}</>;
  }

  return <ManagedMarkdown body={block.body} />;
}
