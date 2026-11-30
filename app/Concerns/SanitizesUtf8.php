<?php

namespace App\Concerns;

/**
 * Normalize model-generated text before it reaches a JSON-cast attribute.
 *
 * AI providers can emit lone surrogates or split code points while streaming
 * tool-call arguments. Those bytes make Eloquent's `json_encode()` throw a
 * JsonEncodingException and the whole write fails, even though the rest of the
 * payload is valid. Scrubbing keeps the write alive and preserves every valid
 * multi-byte character (accents, emojis).
 */
trait SanitizesUtf8
{
    public static function sanitizeUtf8(mixed $value): mixed
    {
        if (is_string($value)) {
            return self::sanitizeUtf8String($value);
        }

        if (is_array($value)) {
            return array_map(static fn (mixed $item): mixed => self::sanitizeUtf8($item), $value);
        }

        return $value;
    }

    public static function sanitizeUtf8String(string $value): string
    {
        if (mb_check_encoding($value, 'UTF-8')) {
            return $value;
        }

        $scrubbed = function_exists('mb_scrub')
            ? mb_scrub($value, 'UTF-8')
            : mb_convert_encoding($value, 'UTF-8', 'UTF-8');

        return mb_check_encoding($scrubbed, 'UTF-8') ? $scrubbed : '';
    }
}
