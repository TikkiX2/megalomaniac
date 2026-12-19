import { Head, useForm, Link } from '@inertiajs/react';
import { ArrowLeft, Save } from 'lucide-react';
import React from 'react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardFooter,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import freelance from '@/routes/freelance';

interface ClientFormProps {
    client?: any;
    people: any[];
}

export default function ClientForm({ client, people }: ClientFormProps) {
    const { t } = useTranslation();
    const isEditing = !!client;

    const { data, setData, post, put, processing, errors } = useForm({
        name: client?.name || '',
        email: client?.email || '',
        phone: client?.phone || '',
        company: client?.company || '',
        address: client?.address || '',
        tax_id: client?.tax_id || '',
        notes: client?.notes || '',
        is_active: client?.is_active ?? true,
        person_id: client?.person_id?.toString() || '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEditing) {
            put(freelance.clients.update(client.id).url);
        } else {
            post(freelance.clients.store().url);
        }
    };

    return (
        <>
            <Head
                title={
                    isEditing
                        ? t('freelance.clients.editTitle')
                        : t('freelance.clients.new')
                }
            />

            <div className="mx-auto flex h-full w-full max-w-2xl animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex items-center gap-4">
                    <Button
                        variant="outline"
                        size="icon"
                        asChild
                        className="border-border bg-card text-muted-foreground hover:bg-foreground/5"
                    >
                        <Link href={freelance.clients.index().url}>
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {isEditing
                                ? t('freelance.clients.editHeading', {
                                      name: client.name,
                                  })
                                : t('freelance.clients.new')}
                        </h1>
                    </div>
                </div>

                <form onSubmit={submit}>
                    <Card className="border-border bg-card text-foreground">
                        <CardHeader>
                            <CardTitle className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                {t('freelance.clients.form.basicInfo')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label
                                    htmlFor="name"
                                    className="text-foreground/80"
                                >
                                    {t('freelance.clients.form.nameLabel')}
                                </Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) =>
                                        setData('name', e.target.value)
                                    }
                                    className="border-border bg-background"
                                    placeholder={t(
                                        'freelance.clients.form.namePlaceholder',
                                    )}
                                />
                                {errors.name && (
                                    <p className="text-sm text-rose-400">
                                        {errors.name}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="person_id">
                                    {t('freelance.clients.form.personLabel')}
                                </Label>
                                <Select
                                    value={data.person_id || 'none'}
                                    onValueChange={(value) =>
                                        setData(
                                            'person_id',
                                            value === 'none' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger id="person_id">
                                        <SelectValue
                                            placeholder={t(
                                                'freelance.clients.form.personPlaceholder',
                                            )}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            {t(
                                                'freelance.clients.form.personPlaceholder',
                                            )}
                                        </SelectItem>
                                        {people.map((person: any) => (
                                            <SelectItem
                                                key={person.id}
                                                value={String(person.id)}
                                            >
                                                {person.first_name}{' '}
                                                {person.last_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.person_id && (
                                    <p className="text-sm text-destructive">
                                        {errors.person_id}
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label
                                        htmlFor="email"
                                        className="text-foreground/80"
                                    >
                                        {t('freelance.clients.form.email')}
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={data.email}
                                        onChange={(e) =>
                                            setData('email', e.target.value)
                                        }
                                        className="border-border bg-background"
                                    />
                                    {errors.email && (
                                        <p className="text-sm text-rose-400">
                                            {errors.email}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label
                                        htmlFor="phone"
                                        className="text-foreground/80"
                                    >
                                        {t('freelance.clients.form.phone')}
                                    </Label>
                                    <Input
                                        id="phone"
                                        value={data.phone}
                                        onChange={(e) =>
                                            setData('phone', e.target.value)
                                        }
                                        className="border-border bg-background"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="company"
                                    className="text-foreground/80"
                                >
                                    {t('freelance.clients.form.company')}
                                </Label>
                                <Input
                                    id="company"
                                    value={data.company}
                                    onChange={(e) =>
                                        setData('company', e.target.value)
                                    }
                                    className="border-border bg-background"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="tax_id"
                                    className="text-foreground/80"
                                >
                                    {t('freelance.clients.form.taxId')}
                                </Label>
                                <Input
                                    id="tax_id"
                                    value={data.tax_id}
                                    onChange={(e) =>
                                        setData('tax_id', e.target.value)
                                    }
                                    className="border-border bg-background"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="address"
                                    className="text-foreground/80"
                                >
                                    {t('freelance.clients.form.address')}
                                </Label>
                                <Textarea
                                    id="address"
                                    value={data.address}
                                    onChange={(e) =>
                                        setData('address', e.target.value)
                                    }
                                    className="border-border bg-background"
                                    rows={2}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label
                                    htmlFor="notes"
                                    className="text-foreground/80"
                                >
                                    {t('freelance.clients.form.notes')}
                                </Label>
                                <Textarea
                                    id="notes"
                                    value={data.notes}
                                    onChange={(e) =>
                                        setData('notes', e.target.value)
                                    }
                                    className="border-border bg-background"
                                    rows={3}
                                />
                            </div>
                        </CardContent>
                        <CardFooter className="flex justify-end gap-2 border-t border-border pt-6">
                            <Button
                                variant="ghost"
                                type="button"
                                asChild
                                className="text-muted-foreground hover:bg-foreground/5"
                            >
                                <Link href={freelance.clients.index().url}>
                                    {t('common.cancel')}
                                </Link>
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="bg-primary font-bold text-primary-foreground"
                            >
                                <Save className="mr-2 h-4 w-4" />
                                {isEditing
                                    ? t('freelance.clients.form.update')
                                    : t('freelance.clients.form.save')}
                            </Button>
                        </CardFooter>
                    </Card>
                </form>
            </div>
        </>
    );
}
