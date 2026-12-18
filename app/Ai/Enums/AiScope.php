<?php

declare(strict_types=1);

namespace App\Ai\Enums;

enum AiScope: string
{
    case Global = 'global';
    case SurfaceChat = 'surface:chat';
    case SurfaceAgents = 'surface:agents';
    case SurfaceInsights = 'surface:insights';
    case SurfaceFeed = 'surface:feed';
    case SurfaceEmbeddings = 'surface:embeddings';
    case SurfaceFiles = 'surface:files';
    case ModuleGym = 'module:gym';
    case ModuleNutrition = 'module:nutrition';
    case ModuleGrocery = 'module:grocery';
    case ModuleFinance = 'module:finance';
    case ModuleFreelance = 'module:freelance';
    case ModuleHealth = 'module:health';
    case ModulePeople = 'module:people';
    case ModuleJournal = 'module:journal';

    public function label(): string
    {
        $key = match ($this) {
            self::Global => 'global',
            self::SurfaceChat => 'surface_chat',
            self::SurfaceAgents => 'surface_agents',
            self::SurfaceInsights => 'surface_insights',
            self::SurfaceFeed => 'surface_feed',
            self::SurfaceEmbeddings => 'surface_embeddings',
            self::SurfaceFiles => 'surface_files',
            self::ModuleGym => 'module_gym',
            self::ModuleNutrition => 'module_nutrition',
            self::ModuleGrocery => 'module_grocery',
            self::ModuleFinance => 'module_finance',
            self::ModuleFreelance => 'module_freelance',
            self::ModuleHealth => 'module_health',
            self::ModulePeople => 'module_people',
            self::ModuleJournal => 'module_journal',
        };

        return __('settings.ai.scopes.'.$key);
    }

    /** @return 'global'|'surface'|'module' */
    public function section(): string
    {
        return match ($this) {
            self::Global => 'global',
            self::SurfaceChat, self::SurfaceAgents, self::SurfaceInsights, self::SurfaceFeed, self::SurfaceEmbeddings, self::SurfaceFiles => 'surface',
            self::ModuleGym, self::ModuleNutrition, self::ModuleGrocery, self::ModuleFinance, self::ModuleFreelance, self::ModuleHealth, self::ModulePeople, self::ModuleJournal => 'module',
        };
    }

    /** Clave del módulo para scopes `module:*`; `null` en los demás. */
    public function moduleKey(): ?string
    {
        return $this->section() === 'module'
            ? substr($this->value, strlen('module:'))
            : null;
    }

    public static function fromModuleKey(string $key): self
    {
        return self::from('module:'.$key);
    }

    /**
     * Los keys de módulo (`gym`, `nutrition`, …) en orden de declaración.
     *
     * @return array<int, string>
     */
    public static function moduleKeys(): array
    {
        $keys = [];

        foreach (self::cases() as $case) {
            if ($case->moduleKey() !== null) {
                $keys[] = $case->moduleKey();
            }
        }

        return $keys;
    }

    /**
     * Los tres chips de sugerencia del empty state del asistente de cada
     * módulo, en el orden en que se muestran. Un módulo desconocido (o una
     * superficie que no es módulo) devuelve `[]` y el frontend no dibuja
     * chips en vez de inventar textos.
     *
     * `people` usa el chip genérico de contactos: el nombre de una persona
     * concreta depende del usuario, y este mapa es estático por módulo (no
     * recibe ni el usuario ni su agenda).
     *
     * @return array<int, string>
     */
    public static function moduleSuggestions(string $module): array
    {
        return match ($module) {
            'gym' => ['¿Cómo va mi semana?', 'Sugerí un ejercicio para pecho', 'Compará mi último PR'],
            'nutrition' => ['¿Cómo voy en proteína?', 'Armame un menú para mañana', '¿Qué comí esta semana?'],
            'grocery' => ['¿Qué me falta comprar?', 'Armame la lista del súper', '¿Venció algo?'],
            'finance' => ['¿Cómo voy este mes?', '¿Cuánto gasté en ocio?', '¿Qué deudas tengo?'],
            'freelance' => ['¿Qué proyectos tengo activos?', 'Redactá una cotización', '¿Qué tareas vencen?'],
            'health' => ['¿Cómo están mis mediciones?', '¿Qué medicamento me queda?', 'Resumí mis síntomas'],
            'people' => ['¿Con quién hablé hace días?', '¿Qué fechas tengo próximas?', '¿Quiénes son mis contactos frecuentes?'],
            'journal' => ['¿Cómo fue mi diario esta semana?', 'Resumí mi diario', '¿Qué escribí en el diario estos días?'],
            default => [],
        };
    }

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_map(fn (self $case): string => $case->value, self::cases());
    }
}
