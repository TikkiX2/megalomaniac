import { Link, useForm } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import type { FormEvent } from 'react';
import PhotoStrip from '@/components/journal/PhotoStrip';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import type { JournalMomentPayload, JournalMomentPerson } from './MomentCard';

interface MomentFormData {
    title: string;
    body: string;
    occurred_at: string;
    tags: string;
    is_private: boolean;
    person_ids: number[];
}

interface MomentDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    date: string;
    moment: JournalMomentPayload | null;
    people: JournalMomentPerson[];
}

function tagsFromInput(value: string): string[] {
    return value
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag !== '');
}

function toLocalInput(occurredAt: string | null | undefined): string {
    if (occurredAt === null || occurredAt === undefined || occurredAt === '') {
        return '';
    }

    const date = new Date(occurredAt);
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate(),
    )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function MomentDialog({
    open,
    onOpenChange,
    date,
    moment,
    people,
}: MomentDialogProps) {
    const { t } = useTranslation();
    const form = useForm<MomentFormData>({
        title: moment?.title ?? '',
        body: moment?.body ?? '',
        occurred_at: toLocalInput(moment?.occurred_at),
        tags: (moment?.tags ?? []).join(', '),
        is_private: moment?.is_private ?? false,
        person_ids: (moment?.people ?? []).map((person) => person.id),
    });

    const togglePerson = (personId: number, checked: boolean) => {
        const next = checked
            ? [...form.data.person_ids, personId]
            : form.data.person_ids.filter((id) => id !== personId);

        form.setData('person_ids', next);
    };

    const locked = moment?.locked === true;

    const submit = () => {
        if (locked || form.processing) {
            return;
        }

        form.transform((data) => ({
            title: data.title.trim() === '' ? null : data.title,
            body: data.body,
            occurred_at:
                data.occurred_at === ''
                    ? null
                    : new Date(data.occurred_at).toISOString(),
            tags: tagsFromInput(data.tags),
            is_private: data.is_private,
            person_ids: data.person_ids,
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (moment === null) {
            form.post(`/diario/${date}/momentos`, options);
        } else {
            form.patch(`/diario/momentos/${moment.id}`, options);
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        submit();
    };

    const error = Object.values(form.errors)[0];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="border-border bg-card sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {moment === null
                            ? t('journal.moment.newTitle')
                            : t('journal.moment.editTitle')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('journal.moment.description')}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    {error && (
                        <p
                            role="alert"
                            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                        >
                            {error}
                        </p>
                    )}

                    {locked && (
                        <p className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-[11px] font-black tracking-widest text-muted-foreground uppercase">
                            <Lock aria-hidden="true" className="size-3.5" />
                            {t('journal.common.privateLocked')}
                        </p>
                    )}

                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="moment-title"
                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                        >
                            {t('journal.moment.titleLabel')}
                        </Label>
                        <Input
                            id="moment-title"
                            value={form.data.title}
                            disabled={locked}
                            onChange={(event) =>
                                form.setData('title', event.target.value)
                            }
                            placeholder={t('journal.moment.titlePlaceholder')}
                            className="border-border bg-background text-sm"
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="moment-body"
                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                        >
                            {t('journal.moment.bodyLabel')}
                        </Label>
                        <Textarea
                            id="moment-body"
                            required
                            value={form.data.body}
                            disabled={locked}
                            onChange={(event) =>
                                form.setData('body', event.target.value)
                            }
                            placeholder={
                                locked
                                    ? t('journal.moment.privateContent')
                                    : t('journal.moment.bodyPlaceholder')
                            }
                            className="min-h-28 resize-y border-border bg-background text-[15px] leading-relaxed"
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="moment-occurred-at"
                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                        >
                            {t('journal.moment.timeLabel')}
                        </Label>
                        <Input
                            id="moment-occurred-at"
                            type="datetime-local"
                            value={form.data.occurred_at}
                            disabled={locked}
                            onChange={(event) =>
                                form.setData('occurred_at', event.target.value)
                            }
                            className="border-border bg-background text-sm"
                        />
                        <p className="text-[11px] text-muted-foreground">
                            {t('journal.moment.timeHint')}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label
                            htmlFor="moment-tags"
                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                        >
                            {t('journal.tagsLabel')}
                        </Label>
                        <Input
                            id="moment-tags"
                            value={form.data.tags}
                            disabled={locked}
                            onChange={(event) =>
                                form.setData('tags', event.target.value)
                            }
                            placeholder={t('journal.moment.tagsPlaceholder')}
                            className="border-border bg-background text-sm"
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                            {t('journal.moment.peopleLabel')}
                        </span>
                        {people.length === 0 ? (
                            <p className="text-[11px] text-muted-foreground">
                                {t('journal.moment.peopleEmpty')}{' '}
                                <Link
                                    href="/people"
                                    className="text-primary underline-offset-2 hover:underline"
                                >
                                    {t('journal.moment.peopleAdd')}
                                </Link>
                            </p>
                        ) : (
                            <div
                                role="group"
                                aria-label={t('journal.moment.peopleAria')}
                                className="max-h-44 overflow-y-auto rounded-md border border-border bg-background"
                            >
                                {people.map((person) => (
                                    <label
                                        key={person.id}
                                        className="flex min-h-11 cursor-pointer items-center gap-2 px-3 hover:bg-foreground/5"
                                    >
                                        <Checkbox
                                            checked={form.data.person_ids.includes(
                                                person.id,
                                            )}
                                            disabled={locked}
                                            onCheckedChange={(checked) =>
                                                togglePerson(
                                                    person.id,
                                                    checked === true,
                                                )
                                            }
                                        />
                                        <span className="truncate text-sm text-foreground/90">
                                            {person.name}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>

                    <label className="flex min-h-11 cursor-pointer items-center gap-2">
                        <Checkbox
                            checked={form.data.is_private}
                            disabled={locked}
                            onCheckedChange={(checked) =>
                                form.setData('is_private', checked === true)
                            }
                        />
                        <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                            {t('journal.common.private')}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            {t('journal.editor.privateHint')}
                        </span>
                    </label>

                    {moment !== null && !locked && (
                        <div className="flex flex-col gap-2">
                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('journal.moment.photosLabel')}
                            </span>
                            <PhotoStrip
                                momentId={moment.id}
                                photos={moment.photos}
                            />
                        </div>
                    )}

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => onOpenChange(false)}
                            disabled={form.processing}
                            className="min-h-11"
                        >
                            {t('common.cancel')}
                        </Button>
                        {!locked && (
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="min-h-11"
                            >
                                {form.processing
                                    ? t('journal.editor.saving')
                                    : moment === null
                                      ? t('journal.moment.add')
                                      : t('common.save')}
                            </Button>
                        )}
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
