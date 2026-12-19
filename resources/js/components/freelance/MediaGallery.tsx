import { router } from '@inertiajs/react';
import { FileIcon, UploadCloud, X, Download } from 'lucide-react';
import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface MediaGalleryProps {
    files?: any[]; // Spatie Media objects
    onUpload?: (files: File[]) => void; // If handled locally or directly
    uploadUrl?: string; // If using Inertia manual post — Wayfinder: freelance.projects.media.upload(project.id).url
    deleteUrl?: string; // Route pattern for deletion — Wayfinder: freelance.media.delete('__ID__').url
    downloadUrl?: string; // Route pattern for download — Wayfinder: freelance.media.download('__ID__').url
    readOnly?: boolean;
}

export default function MediaGallery({
    files = [],
    onUpload,
    uploadUrl,
    deleteUrl,
    downloadUrl,
    readOnly = false,
}: MediaGalleryProps) {
    const { t } = useTranslation();
    const [uploading, setUploading] = useState(false);

    const onDrop = useCallback(
        (acceptedFiles: File[]) => {
            if (!acceptedFiles.length) return;

            if (onUpload) {
                onUpload(acceptedFiles);
                return;
            }

            if (!uploadUrl) return;

            setUploading(true);

            // Backend ProjectController@uploadFile espera 'file' singular con addMediaFromRequest('file')
            // No 'files[]' plural. Para múltiples archivos, enviamos 1 request por archivo con key 'file' singular.
            // Esto mantiene consistencia con la validación 'file' => required|file|max:10240 y Wayfinder freelance.projects.media.upload
            let remaining = acceptedFiles.length;

            const onFinishOne = () => {
                remaining -= 1;
                if (remaining <= 0) setUploading(false);
            };

            acceptedFiles.forEach((file) => {
                const formData = new FormData();
                formData.append('file', file);

                router.post(uploadUrl, formData, {
                    preserveScroll: true,
                    forceFormData: true,
                    onFinish: onFinishOne,
                });
            });
        },
        [onUpload, uploadUrl],
    );

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        disabled: readOnly,
    });

    const handleDelete = (file: any) => {
        if (!deleteUrl) return;
        if (confirm(t('freelance.media.deleteConfirm'))) {
            router.delete(deleteUrl.replace('__ID__', String(file.id)), {
                preserveScroll: true,
            });
        }
    };

    const handleDownload = (file: any) => {
        if (!downloadUrl) return;
        window.open(downloadUrl.replace('__ID__', String(file.id)), '_blank');
    };

    return (
        <div className="space-y-4">
            {!readOnly && (
                <div
                    {...getRootProps()}
                    className={cn(
                        'group relative grid w-full cursor-pointer place-items-center rounded-lg border-2 border-dashed border-border bg-background px-5 py-10 text-center transition hover:border-primary/30 hover:bg-card/50',
                        isDragActive && 'border-primary/50 bg-card',
                        uploading && 'pointer-events-none opacity-60',
                    )}
                >
                    <input {...getInputProps()} />
                    <UploadCloud className="mb-2 h-7 w-7 text-muted-foreground" />
                    <div className="text-sm font-medium text-muted-foreground">
                        {uploading
                            ? t('freelance.media.uploading')
                            : isDragActive
                              ? t('freelance.media.dropActive')
                              : t('freelance.media.dropPrompt')}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground/60">
                        {t('freelance.media.backendNote')}
                    </p>
                </div>
            )}

            {files.length > 0 && (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {files.map((file) => (
                        <div
                            key={file.id}
                            className="group relative aspect-square overflow-hidden rounded-md border border-border bg-card p-2"
                        >
                            <div className="flex h-full w-full flex-col items-center justify-center gap-2">
                                {file.mime_type?.startsWith('image/') ? (
                                    <img
                                        src={file.original_url}
                                        alt={file.file_name}
                                        className="absolute inset-0 z-0 h-full w-full rounded-sm object-cover opacity-80 transition-opacity group-hover:opacity-100"
                                    />
                                ) : (
                                    <FileIcon className="z-10 h-8 w-8 text-muted-foreground" />
                                )}
                                <div className="z-10 w-full truncate rounded border border-border bg-background/80 p-1 text-center text-xs font-medium text-foreground">
                                    {file.file_name}
                                </div>
                            </div>

                            <div className="absolute top-1 right-1 z-20 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                                <Button
                                    variant="secondary"
                                    size="icon"
                                    className="h-6 w-6 border border-border bg-background text-foreground hover:bg-foreground/10"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDownload(file);
                                    }}
                                >
                                    <Download className="h-3 w-3" />
                                </Button>
                                {!readOnly && (
                                    <Button
                                        variant="destructive"
                                        size="icon"
                                        className="h-6 w-6"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDelete(file);
                                        }}
                                    >
                                        <X className="h-3 w-3" />
                                    </Button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
