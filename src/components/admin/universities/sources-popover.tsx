'use client';

import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';

export default function SourcesPopover({
    field,
    sources = [],
}: {
    field: string;
    sources?: string[];
}) {
    if (sources.length === 0) {
        return (
            <button
                disabled
                className="text-xs text-muted-foreground cursor-not-allowed"
                title="No sources available"
            >
                No sources
            </button>
        );
    }
    return (
        <Popover>
            <PopoverTrigger asChild>
                <span className="text-xs text-blue-600 cursor-pointer hover:underline">
                    sources
                </span>
            </PopoverTrigger>
            <PopoverContent className="w-full max-h-64 overflow-y-auto text-sm">
                {sources.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No sources</p>
                ) : (
                    <div className="space-y-2">
                        {sources.map((url, index) => (
                            <div
                                key={index}
                                className="text-blue-600 hover:underline max-w-[15ch] whitespace-nowrap overflow-hidden text-ellipsis"
                            >
                                <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block"
                                >
                                    {url}
                                </a>
                            </div>
                        ))}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
