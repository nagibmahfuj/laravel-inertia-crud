import { Button } from '@/components/ui/button';
import { Link } from '@inertiajs/react';
import { ArrowLeft, Download, Plus, Upload } from 'lucide-react';
import type React from 'react';

export interface PageHeaderAction {
    label: string;
    icon?: 'add' | 'export' | 'import';
    href?: string;
    onClick?: () => void;
    variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive';
}

interface PageHeaderProps {
    title: string;
    description?: string;
    backHref?: string;
    backLabel?: string;
    badge?: React.ReactNode;
    actions?: PageHeaderAction[];
    children?: React.ReactNode;
}

const iconMap = {
    add: Plus,
    export: Download,
    import: Upload,
};

export function PageHeader({
    title,
    description,
    backHref,
    backLabel = 'Go back',
    badge,
    actions,
    children,
}: PageHeaderProps) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-start gap-3">
                {backHref && (
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        asChild
                        className="mt-0.5 h-8 w-8 shrink-0 cursor-pointer"
                    >
                        <Link href={backHref} aria-label={backLabel} title={backLabel}>
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </Button>
                )}
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="truncate text-2xl font-bold tracking-tight">
                            {title}
                        </h1>
                        {badge}
                    </div>
                    {description && (
                        <p className="text-muted-foreground mt-0.5 text-sm">
                            {description}
                        </p>
                    )}
                </div>
            </div>

            {(children || (actions && actions.length > 0)) && (
                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {children}
                    {actions?.map((action, i) => {
                        const Icon = action.icon ? iconMap[action.icon] : null;
                        const content = (
                            <>
                                {Icon && (
                                    <Icon
                                        className="mr-1.5 h-4 w-4"
                                        aria-hidden="true"
                                    />
                                )}
                                {action.label}
                            </>
                        );

                        if (action.href) {
                            return (
                                <Button
                                    key={`${action.label}-${i}`}
                                    type="button"
                                    variant={action.variant ?? 'default'}
                                    size="sm"
                                    asChild
                                    className="cursor-pointer"
                                >
                                    <Link href={action.href}>{content}</Link>
                                </Button>
                            );
                        }

                        return (
                            <Button
                                key={`${action.label}-${i}`}
                                type="button"
                                variant={action.variant ?? 'default'}
                                size="sm"
                                onClick={action.onClick}
                                className="cursor-pointer"
                            >
                                {content}
                            </Button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
