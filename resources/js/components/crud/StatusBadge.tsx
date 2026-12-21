import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { humanizeLabel } from './utils';

export type StatusVariant =
    | 'default'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info';

interface StatusBadgeProps {
    status: string;
    variant?: StatusVariant;
    className?: string;
}

const variantMap: Record<StatusVariant, string> = {
    default:
        'border-border bg-secondary/70 text-secondary-foreground dark:bg-secondary/50',
    success:
        'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-400',
    warning:
        'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-400',
    danger:
        'border-red-500/25 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-400',
    info:
        'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-400',
};

/**
 * Auto-detect semantic variant from common status strings if not provided.
 */
export const autoStatusVariant = (status: string): StatusVariant => {
    const s = status.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (
        [
            'active',
            'published',
            'completed',
            'collected',
            'success',
            'succeeded',
            'verified',
            'imported',
            'scanned',
            'claimed',
            'approved',
            'received',
            'paid',
            'enabled',
            'open',
            'yes',
            'true',
            'live',
        ].includes(s)
    ) {
        return 'success';
    }
    if (
        [
            'pending',
            'processing',
            'draft',
            'in_progress',
            'in_review',
            'review',
            'invited',
            'queued',
            'scheduled',
            'partial',
            'warning',
            'paused',
        ].includes(s)
    ) {
        return 'warning';
    }
    if (
        [
            'failed',
            'error',
            'inactive',
            'disabled',
            'expired',
            'damaged',
            'rejected',
            'cancelled',
            'canceled',
            'suspended',
            'banned',
            'overdue',
            'deleted',
            'trashed',
            'revoked',
            'no',
            'false',
        ].includes(s)
    ) {
        return 'danger';
    }
    if (['unused', 'new', 'ready', 'info', 'beta', 'trial'].includes(s)) {
        return 'info';
    }
    return 'default';
};

export function StatusBadge({ status, variant, className }: StatusBadgeProps) {
    const trimmed = (status ?? '').trim();
    if (!trimmed) {
        return <span className="text-muted-foreground">—</span>;
    }

    const resolvedVariant = variant ?? autoStatusVariant(trimmed);

    return (
        <Badge
            variant="outline"
            className={cn(
                'font-medium whitespace-nowrap',
                variantMap[resolvedVariant],
                className,
            )}
        >
            {humanizeLabel(trimmed)}
        </Badge>
    );
}
