import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Code2, Eye, Monitor, Smartphone } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { HtmlPreviewHeader } from './types';

export interface HtmlPreviewProps {
    html: string;
    subject?: string | null;
    headers?: HtmlPreviewHeader[];
    sampleData?: Record<string, string> | null;
    placeholderPrefix?: string;
    wrapperHtml?: string | null;
    height?: number;
    defaultViewport?: 'desktop' | 'mobile';
    /** Defaults to `""` (strictest sandbox: blocks scripts and parent DOM access). */
    sandbox?: string;
    showSourceToggle?: boolean;
    title?: string;
    className?: string;
}

function escapeTitle(input: string): string {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

export function formatPlaceholderToken(
    key: string,
    prefix = ':',
): string {
    const trimmed = key.trim();
    if (!trimmed) return '';
    if (
        trimmed.startsWith(':') ||
        trimmed.startsWith('{') ||
        trimmed.startsWith('%') ||
        trimmed.startsWith('[')
    ) {
        return trimmed;
    }
    if (prefix === '{{}}' || prefix === '{{') {
        return `{{${trimmed}}}`;
    }
    if (prefix === '{}' || prefix === '{') {
        return `{${trimmed}}`;
    }
    return `${prefix}${trimmed}`;
}

export function interpolatePlaceholders(
    text: string,
    values?: Record<string, string> | null,
    prefix = ':',
): string {
    if (!text || !values) return text;
    let result = text;
    for (const [key, val] of Object.entries(values)) {
        const token = formatPlaceholderToken(key, prefix);
        if (token) {
            result = result.replaceAll(token, val);
        }
    }
    return result;
}

function injectBaseHref(doc: string, origin: string): string {
    if (!origin || /<base\b/i.test(doc)) {
        return doc;
    }
    const baseTag = `<base href="${origin.replace(/"/g, '&quot;')}/">`;
    if (/<head\b[^>]*>/i.test(doc)) {
        return doc.replace(/<head\b[^>]*>/i, (match) => `${match}\n${baseTag}`);
    }
    return `${baseTag}\n${doc}`;
}

function buildPreviewDocument(
    bodyHtml: string,
    subject: string,
    wrapperHtml?: string | null,
    origin = '',
): string {
    const safeTitle = escapeTitle(subject || 'HTML Preview');

    if (wrapperHtml && wrapperHtml.trim() !== '') {
        const wrapped = wrapperHtml
            .replaceAll('{{content}}', bodyHtml)
            .replaceAll('{{ content }}', bodyHtml)
            .replaceAll('{{subject}}', safeTitle)
            .replaceAll('{{ subject }}', safeTitle);
        return injectBaseHref(wrapped, origin);
    }

    const trimmed = bodyHtml.trim();
    if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
        return injectBaseHref(bodyHtml, origin);
    }

    const baseLine = origin
        ? `<base href="${origin.replace(/"/g, '&quot;')}/">`
        : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${baseLine}
<title>${safeTitle}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 20px;
    background-color: #ffffff;
    color: #18181b;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    font-size: 14px;
    line-height: 1.6;
  }
  img { max-width: 100%; height: auto; }
  a { color: #2563eb; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

/**
 * Sandboxed HTML live previewer with Desktop/Mobile viewport toggle,
 * optional sample placeholder interpolation, simulated headers, and raw source inspection.
 */
export function HtmlPreview({
    html,
    subject,
    headers,
    sampleData,
    placeholderPrefix = ':',
    wrapperHtml,
    height = 480,
    defaultViewport = 'desktop',
    sandbox = '',
    showSourceToggle = false,
    title = 'HTML Preview',
    className,
}: HtmlPreviewProps) {
    const [viewport, setViewport] = useState<'desktop' | 'mobile'>(
        defaultViewport,
    );
    const [useSampleData, setUseSampleData] = useState(true);
    const [viewSource, setViewSource] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [origin, setOrigin] = useState('');

    useEffect(() => {
        if (typeof window !== 'undefined' && window.location.origin) {
            setOrigin(window.location.origin);
        }
        setMounted(true);
    }, []);

    const hasSampleData = Boolean(
        sampleData && Object.keys(sampleData).length > 0,
    );

    const renderedSubject = useMemo(() => {
        const raw = subject ?? '';
        return hasSampleData && useSampleData
            ? interpolatePlaceholders(raw, sampleData, placeholderPrefix)
            : raw;
    }, [subject, hasSampleData, useSampleData, sampleData, placeholderPrefix]);

    const renderedHeaders = useMemo(() => {
        if (!headers || headers.length === 0) return [];
        return headers.map((h) => ({
            label: h.label,
            value:
                hasSampleData && useSampleData
                    ? interpolatePlaceholders(
                          h.value,
                          sampleData,
                          placeholderPrefix,
                      )
                    : h.value,
        }));
    }, [headers, hasSampleData, useSampleData, sampleData, placeholderPrefix]);

    const srcDoc = useMemo(() => {
        const body =
            hasSampleData && useSampleData
                ? interpolatePlaceholders(html, sampleData, placeholderPrefix)
                : html;
        const resolvedWrapper =
            wrapperHtml && hasSampleData && useSampleData
                ? interpolatePlaceholders(
                      wrapperHtml,
                      sampleData,
                      placeholderPrefix,
                  )
                : wrapperHtml;
        return buildPreviewDocument(
            body,
            renderedSubject,
            resolvedWrapper,
            origin,
        );
    }, [
        html,
        renderedSubject,
        wrapperHtml,
        hasSampleData,
        useSampleData,
        sampleData,
        placeholderPrefix,
        origin,
    ]);

    const hasHeaderBar = Boolean(subject !== undefined && subject !== null) || renderedHeaders.length > 0;

    return (
        <div
            className={cn(
                'bg-card flex flex-col overflow-hidden rounded-xl border shadow-xs',
                className,
            )}
        >
            {/* Toolbar */}
            <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                <div className="flex items-center gap-1.5">
                    {!viewSource && (
                        <>
                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    viewport === 'desktop'
                                        ? 'default'
                                        : 'outline'
                                }
                                className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                onClick={() => setViewport('desktop')}
                            >
                                <Monitor
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                <span>Desktop</span>
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    viewport === 'mobile'
                                        ? 'default'
                                        : 'outline'
                                }
                                className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                                onClick={() => setViewport('mobile')}
                            >
                                <Smartphone
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                                <span>Mobile</span>
                            </Button>
                        </>
                    )}
                    {showSourceToggle && (
                        <Button
                            type="button"
                            size="sm"
                            variant={viewSource ? 'default' : 'outline'}
                            className="h-7 cursor-pointer gap-1.5 px-2.5 text-xs"
                            onClick={() => setViewSource((prev) => !prev)}
                        >
                            {viewSource ? (
                                <>
                                    <Eye
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                    <span>Preview</span>
                                </>
                            ) : (
                                <>
                                    <Code2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                    <span>Source</span>
                                </>
                            )}
                        </Button>
                    )}
                </div>

                {hasSampleData && !viewSource && (
                    <div className="bg-muted/60 inline-flex items-center rounded-lg border p-0.5">
                        <Button
                            type="button"
                            size="sm"
                            variant={useSampleData ? 'default' : 'ghost'}
                            className={cn(
                                'h-7 cursor-pointer px-2.5 text-xs',
                                useSampleData
                                    ? 'shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                            onClick={() => setUseSampleData(true)}
                        >
                            Sample Data
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={!useSampleData ? 'default' : 'ghost'}
                            className={cn(
                                'h-7 cursor-pointer px-2.5 text-xs',
                                !useSampleData
                                    ? 'shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                            onClick={() => setUseSampleData(false)}
                        >
                            Raw Placeholders
                        </Button>
                    </div>
                )}
            </div>

            {/* Simulated Message Header */}
            {hasHeaderBar && !viewSource && (
                <div className="bg-background space-y-1 border-b px-4 py-2.5 text-xs">
                    {subject !== undefined && subject !== null && (
                        <div className="flex items-baseline gap-2">
                            <span className="text-muted-foreground w-16 shrink-0 font-medium">
                                Subject:
                            </span>
                            <span className="text-foreground font-semibold break-words">
                                {renderedSubject || '(No subject)'}
                            </span>
                        </div>
                    )}
                    {renderedHeaders.map((header, idx) => (
                        <div
                            key={`${header.label}-${idx}`}
                            className="flex items-baseline gap-2"
                        >
                            <span className="text-muted-foreground w-16 shrink-0 font-medium">
                                {header.label}:
                            </span>
                            <span className="text-muted-foreground break-words">
                                {header.value}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* Content Area */}
            {viewSource ? (
                <pre
                    className="bg-muted/20 text-foreground overflow-auto p-4 font-mono text-xs leading-relaxed"
                    style={{ maxHeight: `${height}px` }}
                >
                    <code>{html}</code>
                </pre>
            ) : (
                <div className="bg-muted/30 flex justify-center p-3 sm:p-4">
                    <div
                        className={cn(
                            'overflow-hidden rounded-lg border bg-white shadow-xs transition-[width] duration-300',
                            viewport === 'mobile' ? 'w-[375px] max-w-full' : 'w-full',
                        )}
                    >
                        {mounted ? (
                            <iframe
                                title={title}
                                srcDoc={srcDoc}
                                sandbox={sandbox}
                                className="w-full border-0 bg-white"
                                style={{ height: `${height}px` }}
                            />
                        ) : (
                            <div
                                className="bg-muted/40 w-full animate-pulse"
                                style={{ height: `${height}px` }}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
