<?php

namespace App\Http\Requests\Today;

use App\Models\DayItem;
use App\Models\PlanRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePlanRuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $userId = $this->user()->id;

        return [
            'title' => ['sometimes', 'required', 'string', 'max:160'],
            'kind' => ['sometimes', 'required', 'in:'.implode(',', PlanRule::KINDS)],
            'task_id' => [
                'sometimes',
                'nullable',
                'required_if:kind,task',
                'integer',
                Rule::exists('project_tasks', 'id')->where('user_id', $userId),
            ],
            'media_entry_id' => [
                'sometimes',
                'nullable',
                'required_if:kind,media',
                'integer',
                Rule::exists('media_entries', 'id')->where('user_id', $userId),
            ],
            'weekdays' => ['sometimes', 'required', 'array', 'min:1', 'max:7'],
            'weekdays.*' => ['required', 'integer', 'distinct', 'min:0', 'max:6'],
            'anchor' => ['sometimes', 'nullable', 'in:'.implode(',', DayItem::ANCHORS)],
            'after_rule_id' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::exists('plan_rules', 'id')->where('user_id', $userId),
            ],
            'start_time' => ['sometimes', 'nullable', 'date_format:H:i'],
            'duration_min' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1440'],
            'position' => ['sometimes', 'integer', 'min:0'],
            'active' => ['sometimes', 'boolean'],
        ];
    }
}
