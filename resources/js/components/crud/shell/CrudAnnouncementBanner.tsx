import { useCrudSettings } from '@/hooks/use-crud-settings';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Info,
    OctagonAlert,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

const DISMISSED_KEY = 'crud-dismissed-announcements';

function readDismissed(): string[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(DISMISSED_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
        return [];
    }
}

function isExternalUrl(href: string): boolean {
    if (typeof window === 'undefined') {
        return /^https?:\/\//i.test(href);
    }
    try {
        const parsed = new URL(href, window.location.origin);
        return parsed.origin !== window.location.origin;
    } catch {
        return false;
    }
}

const VARIANT_STYLES: Record<string, string> = {
    info: 'border-blue-200 bg-blue-50 text-blue-950 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100',
    warning:
        'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100',
    success:
        'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
    destructive:
        'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100',
};

/**
 * Dismissible, scheduled site-wide Announcement Banner driven by
 * **App Settings → Announcements & System**. Mounted automatically inside `<CrudHeader />`.
 */
export function CrudAnnouncementBanner({ className }: { className?: string }) {
    const { announcement } = useCrudSettings();
    const [dismissedIds, setDismissedIds] = useState<string[]>([]);

    useEffect(() => {
        setDismissedIds(readDismissed());
    }, []);

    if (!announcement || !announcement.message) {
        return null;
    }

    if (announcement.dismissible && dismissedIds.includes(announcement.id)) {
        return null;
    }

    const handleDismiss = () => {
        const next = Array.from(new Set([...dismissedIds, announcement.id])).slice(-20);
        setDismissedIds(next);
        try {
            window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
        } catch {
            // Ignore storage errors
        }
    };

    const IconComp =
        announcement.variant === 'warning'
            ? AlertTriangle
            : announcement.variant === 'success'
              ? CheckCircle2
              : announcement.variant === 'destructive'
                ? OctagonAlert
                : Info;

    return (
        <div
            role="status"
            className={cn(
                'flex items-center justify-between gap-3 border-b px-4 py-2 text-xs md:px-6',
                VARIANT_STYLES[announcement.variant] ?? VARIANT_STYLES.info,
                className,
            )}
        >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                <IconComp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="leading-snug font-medium">
                    {announcement.message}
                </span>
                {announcement.linkLabel && announcement.linkUrl && (
                    isExternalUrl(announcement.linkUrl) ? (
                        <a
                            href={announcement.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80"
                        >
                            {announcement.linkLabel} →
                        </a>
                    ) : (
                        <Link
                            href={announcement.linkUrl}
                            className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80"
                        >
                            {announcement.linkLabel} →
                        </Link>
                    )
                )}
            </div>

            {announcement.dismissible && (
                <button
                    type="button"
                    aria-label="Dismiss announcement"
                    onClick={handleDismiss}
                    className="shrink-0 cursor-pointer rounded-xs p-0.5 opacity-70 transition-opacity hover:opacity-100"
                >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
