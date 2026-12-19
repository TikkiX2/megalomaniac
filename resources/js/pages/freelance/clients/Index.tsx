import { Head, Link, router } from '@inertiajs/react';
import { Plus, Search, MoreHorizontal, Eye, Pencil, Trash } from 'lucide-react';
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useTranslation } from '@/lib/i18n';
import freelance from '@/routes/freelance';

export default function ClientsIndex({ clients, filters }: any) {
    const { t } = useTranslation();
    const [search, setSearch] = useState(filters.search || '');

    const handleSearch = (value: string) => {
        setSearch(value);
        router.get(
            freelance.clients.index().url,
            { search: value },
            { preserveState: true, replace: true },
        );
    };

    const handleDelete = (id: number) => {
        if (confirm(t('freelance.clients.deleteConfirm'))) {
            router.delete(freelance.clients.destroy(id).url);
        }
    };

    return (
        <>
            <Head title={t('freelance.clients.title')} />

            <div className="flex h-full animate-in flex-col gap-6 p-4 duration-700 fade-in md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            {t('freelance.clients.title')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t('freelance.clients.subtitle')}
                        </p>
                    </div>
                    <Button
                        asChild
                        className="bg-primary font-bold text-primary-foreground"
                    >
                        <Link href={freelance.clients.create().url}>
                            <Plus className="mr-2 h-4 w-4" />{' '}
                            {t('freelance.clients.new')}
                        </Link>
                    </Button>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative flex-1 md:max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t(
                                'freelance.clients.searchPlaceholder',
                            )}
                            className="border-border bg-card pl-8"
                            value={search}
                            onChange={(e) => handleSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader className="bg-background">
                            <TableRow className="border-border hover:bg-transparent">
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.clients.table.name')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.clients.table.company')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.clients.table.email')}
                                </TableHead>
                                <TableHead className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('freelance.clients.table.status')}
                                </TableHead>
                                <TableHead className="w-[80px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {clients.data.length === 0 ? (
                                <TableRow className="border-border hover:bg-transparent">
                                    <TableCell
                                        colSpan={5}
                                        className="h-24 text-center text-muted-foreground italic"
                                    >
                                        {t('freelance.clients.empty')}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                clients.data.map((client: any) => (
                                    <TableRow
                                        key={client.id}
                                        className="border-border hover:bg-foreground/5"
                                    >
                                        <TableCell className="font-bold text-foreground">
                                            {client.name}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {client.company || '-'}
                                        </TableCell>
                                        <TableCell className="text-foreground/80">
                                            {client.email || '-'}
                                        </TableCell>
                                        <TableCell>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[10px] font-black tracking-tighter uppercase ${client.is_active ? 'bg-primary/20 text-primary' : 'bg-rose-500/20 text-rose-500'}`}
                                            >
                                                {client.is_active
                                                    ? t(
                                                          'freelance.clients.active',
                                                      )
                                                    : t(
                                                          'freelance.clients.inactive',
                                                      )}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        className="h-8 w-8 p-0 text-foreground hover:bg-foreground/10"
                                                    >
                                                        <span className="sr-only">
                                                            {t(
                                                                'freelance.clients.openMenu',
                                                            )}
                                                        </span>
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    className="border-border bg-card text-foreground"
                                                >
                                                    <DropdownMenuLabel className="text-[10px] font-black text-muted-foreground uppercase">
                                                        {t(
                                                            'freelance.clients.menuLabel',
                                                        )}
                                                    </DropdownMenuLabel>
                                                    <DropdownMenuItem
                                                        asChild
                                                        className="focus:bg-muted focus:text-foreground"
                                                    >
                                                        <Link
                                                            href={
                                                                freelance.clients.edit(
                                                                    client.id,
                                                                ).url
                                                            }
                                                        >
                                                            <Pencil className="mr-2 h-4 w-4" />{' '}
                                                            {t('common.edit')}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-muted" />
                                                    <DropdownMenuItem
                                                        className="text-rose-400 focus:bg-rose-500/20 focus:text-rose-400"
                                                        onClick={() =>
                                                            handleDelete(
                                                                client.id,
                                                            )
                                                        }
                                                    >
                                                        <Trash className="mr-2 h-4 w-4" />{' '}
                                                        {t('common.delete')}
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </>
    );
}
