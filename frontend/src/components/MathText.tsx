'use client';

import React, { useMemo } from 'react';
import katex from 'katex';

/**
 * Renders Markdown-lite (**bold**, *italic*, `code`, newlines) mixed with
 * KaTeX display math ($$...$$) and inline math ($...$).
 */
export default function MathText({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  const html = useMemo(() => {
    if (!text) return '';

    const tokens: Array<{ type: 'text' | 'block' | 'inline'; content: string }> = [];
    // Split display $$...$$ first, then inline $...$
    const blockParts = String(text).split(/\$\$([\s\S]*?)\$\$/g);
    blockParts.forEach((part, idx) => {
      if (idx % 2 === 1) {
        tokens.push({ type: 'block', content: part });
      } else {
        const inlineParts = part.split(/\$([^$\n]+?)\$/g);
        inlineParts.forEach((ip, j) => {
          if (j % 2 === 1) {
            tokens.push({ type: 'inline', content: ip });
          } else if (ip) {
            tokens.push({ type: 'text', content: ip });
          }
        });
      }
    });

    const escapeHtml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const formatPlain = (raw: string) => {
      let out = escapeHtml(raw);
      out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      out = out.replace(
        /`([^`]+)`/g,
        '<code class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.88em] font-mono text-blue-700 dark:text-blue-300">$1</code>'
      );
      out = out.replace(/\n/g, '<br/>');
      return out;
    };

    return tokens
      .map((t) => {
        if (t.type === 'block') {
          try {
            return `<div class="my-2 overflow-x-auto">${katex.renderToString(t.content.trim(), {
              displayMode: true,
              throwOnError: false,
            })}</div>`;
          } catch {
            return escapeHtml(t.content);
          }
        }
        if (t.type === 'inline') {
          try {
            return katex.renderToString(t.content.trim(), {
              displayMode: false,
              throwOnError: false,
            });
          } catch {
            return escapeHtml(t.content);
          }
        }
        return formatPlain(t.content);
      })
      .join('');
  }, [text]);

  return (
    <div
      className={`leading-relaxed break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
