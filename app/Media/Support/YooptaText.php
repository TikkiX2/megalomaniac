<?php

declare(strict_types=1);

namespace App\Media\Support;

class YooptaText
{
    /**
     * Flatten a Yoopta value (plain string, legacy block list or v4 block map)
     * into a single plain-text line.
     *
     * @param  array<mixed>|string|null  $value
     */
    public static function toText(array|string|null $value): string
    {
        if ($value === null) {
            return '';
        }

        if (is_string($value)) {
            return self::strip($value);
        }

        if ($value === []) {
            return '';
        }

        $texts = [];

        foreach (self::orderedBlocks($value) as $block) {
            $text = self::blockText($block);

            if ($text !== '') {
                $texts[] = $text;
            }
        }

        return self::strip(implode(' ', $texts));
    }

    /**
     * @param  array<mixed>  $value
     * @return array<int, array<mixed>>
     */
    private static function orderedBlocks(array $value): array
    {
        $blocks = [];

        foreach ($value as $block) {
            if (is_array($block)) {
                $blocks[] = $block;
            }
        }

        usort($blocks, fn (array $left, array $right): int => self::blockOrder($left) <=> self::blockOrder($right));

        return $blocks;
    }

    /**
     * @param  array<mixed>  $block
     */
    private static function blockOrder(array $block): int
    {
        $order = $block['meta']['order'] ?? null;

        return is_int($order) || is_float($order) ? (int) $order : 0;
    }

    /**
     * Text nodes live under `block.value[].children[]` (Yoopta v4) or
     * directly under `block.children` (legacy/AI-generated blocks).
     *
     * @param  array<mixed>  $block
     */
    private static function blockText(array $block): string
    {
        $texts = [];

        foreach (self::textNodes($block) as $node) {
            $text = $node['text'] ?? null;
            $texts[] = is_scalar($text) ? (string) $text : '';
        }

        return self::strip(implode(' ', $texts));
    }

    /**
     * @param  array<mixed>  $block
     * @return array<int, array<mixed>>
     */
    private static function textNodes(array $block): array
    {
        $nodes = [];

        if (is_array($block['value'] ?? null)) {
            foreach ($block['value'] as $element) {
                if (is_array($element) && is_array($element['children'] ?? null)) {
                    array_push($nodes, ...array_filter($element['children'], 'is_array'));
                }
            }
        }

        if (is_array($block['children'] ?? null)) {
            array_push($nodes, ...array_filter($block['children'], 'is_array'));
        }

        return $nodes;
    }

    private static function strip(string $value): string
    {
        $value = (string) preg_replace('/<[^>]*>/', ' ', $value);

        return trim((string) preg_replace('/[\s\p{Zs}\x{FEFF}]+/u', ' ', $value));
    }
}
