import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';

interface MediaDetailFieldsProps {
    title: string;
    creator: string;
    synopsis: string;
    titleError: string | null;
    /** Locks the inputs while a save or a background refresh is in flight. */
    disabled?: boolean;
    onChange: (patch: {
        title?: string;
        creator?: string;
        synopsis?: string;
    }) => void;
}

/**
 * Basic editable fields of the sheet. The title is the only required one, so
 * its validation message is the only descriptor wired through `aria`.
 */
export default function MediaDetailFields({
    title,
    creator,
    synopsis,
    titleError,
    disabled = false,
    onChange,
}: MediaDetailFieldsProps) {
    const { t } = useTranslation();

    return (
        <section className="space-y-3" aria-labelledby="media-details-label">
            <h3
                id="media-details-label"
                className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
            >
                {t('media.detail.fieldsTitle')}
            </h3>

            <div className="space-y-1.5">
                <Label
                    htmlFor="media-detail-title"
                    className="text-xs text-muted-foreground"
                >
                    {t('media.fields.title')}
                </Label>
                <Input
                    id="media-detail-title"
                    value={title}
                    maxLength={255}
                    aria-required
                    disabled={disabled}
                    aria-invalid={titleError !== null || undefined}
                    aria-describedby={
                        titleError === null
                            ? undefined
                            : 'media-detail-title-error'
                    }
                    onChange={(event) =>
                        onChange({ title: event.target.value })
                    }
                    className="border-border bg-card"
                />
                {titleError !== null && (
                    <p
                        id="media-detail-title-error"
                        className="text-xs font-bold text-destructive"
                    >
                        {titleError}
                    </p>
                )}
            </div>

            <div className="space-y-1.5">
                <Label
                    htmlFor="media-detail-creator"
                    className="text-xs text-muted-foreground"
                >
                    {t('media.fields.creator')}
                </Label>
                <Input
                    id="media-detail-creator"
                    value={creator}
                    maxLength={255}
                    disabled={disabled}
                    onChange={(event) =>
                        onChange({ creator: event.target.value })
                    }
                    className="border-border bg-card"
                />
            </div>

            <div className="space-y-1.5">
                <Label
                    htmlFor="media-detail-synopsis"
                    className="text-xs text-muted-foreground"
                >
                    {t('media.fields.synopsis')}
                </Label>
                <Textarea
                    id="media-detail-synopsis"
                    value={synopsis}
                    rows={4}
                    maxLength={20000}
                    disabled={disabled}
                    onChange={(event) =>
                        onChange({ synopsis: event.target.value })
                    }
                    className="min-h-24 border-border bg-card"
                />
            </div>
        </section>
    );
}
