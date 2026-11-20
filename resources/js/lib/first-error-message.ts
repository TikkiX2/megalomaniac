/**
 * Primer mensaje de error de una respuesta JSON de Laravel.
 *
 * Las escrituras de Hoy/Semana usan `fetch` con `redirect: 'manual'` (los
 * endpoints responden `back()`), así que una validación 422 tiene que leerse
 * del cuerpo: `response.ok` nunca describe el resultado real. Si el cuerpo no
 * es JSON (419/500 con HTML), queda el mensaje de respaldo.
 */
export async function firstErrorMessage(
    response: Response,
    fallback: string,
): Promise<string> {
    try {
        const payload = (await response.json()) as {
            message?: string;
            errors?: Record<string, string[] | string>;
        };

        for (const value of Object.values(payload.errors ?? {})) {
            const message = Array.isArray(value) ? value[0] : value;

            if (typeof message === 'string' && message !== '') {
                return message;
            }
        }

        if (typeof payload.message === 'string' && payload.message !== '') {
            return payload.message;
        }
    } catch {
        // Respuesta HTML (por ejemplo, 419): no hay mensaje que mostrar.
    }

    return fallback;
}
