import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { useState } from 'react';

interface ExportButtonProps {
    href: string;
    label?: string;
    params?: Record<string, string>;
}

const IGNORED_EXPORT_PARAMS = new Set(['page', 'per_page']);

export function ExportButton({
    href,
    label = 'Export',
    params,
}: ExportButtonProps) {
    const [loading, setLoading] = useState(false);

    const handleExport = () => {
        if (loading) return;
        setLoading(true);

        const url = new URL(href, window.location.origin);
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value && !IGNORED_EXPORT_PARAMS.has(key)) {
                    url.searchParams.set(key, value);
                }
            });
        }

        const link = document.createElement('a');
        link.href = url.toString();
        link.download = '';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => setLoading(false), 1200);
    };

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={loading}
            aria-busy={loading}
            className="cursor-pointer"
        >
            {loading ? (
                <Loader2
                    className="mr-1.5 h-4 w-4 animate-spin"
                    aria-hidden="true"
                />
            ) : (
                <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            {loading ? 'Exporting…' : label}
        </Button>
    );
}
