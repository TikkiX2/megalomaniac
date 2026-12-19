import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Calendar, Download, Paperclip, Trash2 } from 'lucide-react';
import { translateLabel } from '@/components/health/labels';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import health from '@/routes/health';

const STATUS_KEYS: Record<string, TranslationKey> = {
    scheduled: 'health.appointmentStatus.scheduled',
    completed: 'health.appointmentStatus.completed',
    cancelled: 'health.appointmentStatus.cancelled',
    no_show: 'health.appointmentStatus.no_show',
};

export default function AppointmentShow({ appointment: appointmentProp }: any) {
    const { t, locale } = useTranslation();
    const intlLocale = locale === 'en' ? 'en-US' : 'es-AR';
    const appointment = appointmentProp ?? {};
    const media = appointment.media ?? [];

    return (
        <>
            <Head title={appointment.title} />
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={health.appointments.index().url}>
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                    </Button>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        {appointment.title}
                    </h1>
                </div>

                <Card className="border-border bg-card">
                    <CardHeader>
                        <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                            {t('health.common.details')}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 md:grid-cols-2">
                        <div>
                            <p className="text-xs text-muted-foreground uppercase">
                                {t('health.common.dateTime')}
                            </p>
                            <p className="flex items-center gap-2 font-semibold text-foreground">
                                <Calendar className="h-4 w-4 text-primary" />
                                {appointment.scheduled_at
                                    ? new Date(
                                          appointment.scheduled_at,
                                      ).toLocaleString(intlLocale, {
                                          dateStyle: 'short',
                                          timeStyle: 'short',
                                      })
                                    : '—'}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground uppercase">
                                {t('health.common.status')}
                            </p>
                            <p className="font-semibold text-foreground">
                                {translateLabel(
                                    STATUS_KEYS,
                                    appointment.status,
                                    t,
                                )}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground uppercase">
                                {t('health.common.person')}
                            </p>
                            <p className="font-semibold text-foreground">
                                {appointment.person
                                    ? `${appointment.person.first_name ?? ''} ${appointment.person.last_name ?? ''}`.trim()
                                    : '—'}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground uppercase">
                                {t('health.common.professional')}
                            </p>
                            <p className="font-semibold text-foreground">
                                {appointment.provider?.name ?? '—'}
                            </p>
                        </div>
                        <div className="md:col-span-2">
                            <p className="text-xs text-muted-foreground uppercase">
                                {t('health.common.notes')}
                            </p>
                            <p className="whitespace-pre-wrap text-foreground/80">
                                {appointment.notes ?? '—'}
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {media.length > 0 ? (
                    <Card className="border-border bg-card">
                        <CardHeader>
                            <CardTitle className="text-sm font-black tracking-widest text-muted-foreground uppercase">
                                {t('health.common.attachments')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="flex flex-col gap-2">
                                {media.map((m: any) => (
                                    <li
                                        key={m.id}
                                        className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2"
                                    >
                                        <Paperclip className="h-4 w-4 shrink-0 text-primary" />
                                        <span className="min-w-0 flex-1 truncate text-sm text-foreground/90">
                                            {m.file_name}
                                        </span>
                                        <a
                                            href={
                                                health.appointments.attachments.download(
                                                    [appointment.id, m.id],
                                                ).url
                                            }
                                            className="text-primary hover:underline"
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <Download className="h-4 w-4" />
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (
                                                    confirm(
                                                        t(
                                                            'health.common.deleteAttachmentConfirm',
                                                        ),
                                                    )
                                                ) {
                                                    router.delete(
                                                        health.appointments.attachments.destroy(
                                                            [
                                                                appointment.id,
                                                                m.id,
                                                            ],
                                                        ).url,
                                                    );
                                                }
                                            }}
                                            className="text-destructive hover:underline"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                ) : (
                    <p className="text-sm text-muted-foreground italic">
                        {t('health.common.noAttachments')}
                    </p>
                )}

                <div className="flex justify-end gap-2">
                    <Button variant="outline" asChild>
                        <Link
                            href={health.appointments.edit(appointment.id).url}
                        >
                            {t('health.common.edit')}
                        </Link>
                    </Button>
                </div>
            </div>
        </>
    );
}
