import { router } from '@inertiajs/react';
import { ArrowLeftRight } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';

interface MoveProjectDialogProps {
    project: {
        id: number;
        name: string;
        type: 'personal' | 'freelance';
        status?: string;
    };
    clients: { id: number; name: string }[];
    updateUrl: string;
}

export function MoveProjectDialog({
    project,
    clients,
    updateUrl,
}: MoveProjectDialogProps) {
    const { t } = useTranslation();
    const defaultType = project.type === 'personal' ? 'freelance' : 'personal';
    const [open, setOpen] = useState(false);
    const [type, setType] = useState<'personal' | 'freelance'>(defaultType);
    const [clientId, setClientId] = useState('');
    const [processing, setProcessing] = useState(false);

    const needsClient = type === 'freelance';
    const canSubmit = !needsClient || clientId !== '';

    const submit = () => {
        setProcessing(true);
        router.put(
            updateUrl,
            {
                name: project.name,
                status: project.status,
                type,
                client_id: needsClient ? clientId : null,
            },
            {
                preserveScroll: true,
                onFinish: () => setProcessing(false),
                onSuccess: () => setOpen(false),
            },
        );
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline">
                    <ArrowLeftRight className="mr-2 h-4 w-4" />
                    {t('personal.moveProject.trigger')}
                </Button>
            </DialogTrigger>
            <DialogContent className="border-border bg-card">
                <DialogHeader>
                    <DialogTitle>{t('personal.moveProject.title')}</DialogTitle>
                    <DialogDescription>
                        {t('personal.moveProject.description')}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                        <Label>{t('personal.moveProject.destination')}</Label>
                        <Select
                            value={type}
                            onValueChange={(value) =>
                                setType(value as 'personal' | 'freelance')
                            }
                        >
                            <SelectTrigger className="border-border bg-background">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="personal">
                                    {t('personal.modules.personal')}
                                </SelectItem>
                                <SelectItem value="freelance">
                                    {t('personal.modules.freelance')}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {needsClient && (
                        <div className="flex flex-col gap-2">
                            <Label>{t('personal.fields.clientRequired')}</Label>
                            <Select
                                value={clientId}
                                onValueChange={setClientId}
                            >
                                <SelectTrigger className="border-border bg-background">
                                    <SelectValue
                                        placeholder={t(
                                            'personal.common.selectClient',
                                        )}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {clients.map((client) => (
                                        <SelectItem
                                            key={client.id}
                                            value={String(client.id)}
                                        >
                                            {client.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {clients.length === 0 && (
                                <p className="text-xs text-muted-foreground">
                                    {t('personal.moveProject.needClient')}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter>
                    <Button
                        variant="ghost"
                        onClick={() => setOpen(false)}
                        disabled={processing}
                    >
                        {t('common.cancel')}
                    </Button>
                    <Button
                        onClick={submit}
                        disabled={processing || !canSubmit}
                        className="bg-primary font-bold"
                    >
                        {t('personal.moveProject.submit')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
