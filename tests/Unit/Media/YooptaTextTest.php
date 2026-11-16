<?php

use App\Media\Support\YooptaText;

it('returns an empty string for null or empty values', function () {
    expect(YooptaText::toText(null))->toBe('')
        ->and(YooptaText::toText(''))->toBe('')
        ->and(YooptaText::toText([]))->toBe('');
});

it('accepts a plain string and strips its html', function () {
    expect(YooptaText::toText('Muy <strong>buena</strong> película'))->toBe('Muy buena película');
});

it('reads the legacy block list shape', function () {
    $value = [
        ['id' => 'a', 'type' => 'paragraph', 'children' => [['text' => 'Primero']]],
        ['id' => 'b', 'type' => 'paragraph', 'children' => [['text' => 'Segundo']]],
    ];

    expect(YooptaText::toText($value))->toBe('Primero Segundo');
});

it('reads and orders the yoopta v4 block map', function () {
    $value = [
        'block-2' => [
            'id' => 'block-2',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => 'Segundo']]]],
            'meta' => ['order' => 1],
        ],
        'block-1' => [
            'id' => 'block-1',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => 'Primero']]]],
            'meta' => ['order' => 0],
        ],
    ];

    expect(YooptaText::toText($value))->toBe('Primero Segundo');
});

it('collapses whitespace and drops blocks without text', function () {
    $value = [
        ['id' => 'a', 'type' => 'Paragraph', 'value' => [['children' => [['text' => "  Mucho\n\n espacio  "]]]]],
        ['id' => 'b', 'type' => 'Paragraph', 'value' => [['children' => [['text' => '   ']]]]],
        ['id' => 'c', 'type' => 'Paragraph', 'value' => [['children' => [['text' => '<em>y</em>  más']]]]],
    ];

    expect(YooptaText::toText($value))->toBe('Mucho espacio y más');
});
