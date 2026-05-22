'use client';

import type { MealPlanAIDayOutput, DayOfWeek, PrepComplexity } from '@/shared';

const COMPLEXITY_COLORS: Record<PrepComplexity, string> = {
  Easy: 'bg-green-100 text-green-800',
  Medium: 'bg-amber-100 text-amber-800',
  Involved: 'bg-red-100 text-red-800',
};

const DAY_ORDER: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export interface DayEntry {
  day: DayOfWeek;
  meal_name: string;
  complexity?: PrepComplexity;
  note?: string | null;
  key_inventory_items_used?: string[];
  from_library?: boolean;
  recipe_id?: string | null;
  day_id?: string;
  cooked_at?: string | null;
}

interface Props {
  days: DayEntry[];
  onToggleCooked?: (dayId: string, recipeId: string | null | undefined, cooked: boolean) => void;
  onRequestSwap?: (day: DayOfWeek) => void;
  swappingDay?: DayOfWeek | null;
}

export default function WeekPlan({ days, onToggleCooked, onRequestSwap, swappingDay }: Props) {
  const byDay = new Map(days.map((d) => [d.day, d]));

  return (
    <ol className="space-y-3">
      {DAY_ORDER.map((dayName) => {
        const entry = byDay.get(dayName);
        return (
          <li
            key={dayName}
            className={`border rounded-xl p-4 flex gap-4 items-start transition-colors ${
              entry?.cooked_at
                ? 'bg-sage-50 border-sage-200'
                : 'bg-white border-gray-200'
            }`}
          >
            <div className="w-20 flex-shrink-0">
              <p className="text-xs uppercase tracking-wide text-gray-400 font-medium">
                {dayName.slice(0, 3)}
              </p>
              <p className="text-lg font-semibold text-sage-800">{dayName.slice(3)}</p>
            </div>
            <div className="flex-1 min-w-0">
              {entry ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3
                        className={`font-semibold ${
                          entry.cooked_at ? 'text-gray-500 line-through' : 'text-gray-900'
                        }`}
                      >
                        {entry.meal_name}
                      </h3>
                      {entry.from_library === false && !entry.cooked_at && (
                        <span className="text-xs text-gray-400">Quick suggestion</span>
                      )}
                    </div>
                    {entry.complexity && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${
                          COMPLEXITY_COLORS[entry.complexity]
                        }`}
                      >
                        {entry.complexity}
                      </span>
                    )}
                  </div>
                  {entry.note && !entry.cooked_at && (
                    <p className="text-sm text-gray-500 mt-1 italic">{entry.note}</p>
                  )}
                  {entry.key_inventory_items_used && entry.key_inventory_items_used.length > 0 && !entry.cooked_at && (
                    <p className="text-xs text-sage-600 mt-2">
                      Uses: {entry.key_inventory_items_used.join(', ')}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-2 print-hide">
                    {onToggleCooked && entry.day_id && (
                      <button
                        onClick={() =>
                          onToggleCooked(entry.day_id!, entry.recipe_id, !entry.cooked_at)
                        }
                        className={`text-xs font-medium transition-colors ${
                          entry.cooked_at
                            ? 'text-sage-700 hover:text-sage-800'
                            : 'text-gray-400 hover:text-sage-700'
                        }`}
                      >
                        {entry.cooked_at ? '✓ Cooked — undo' : 'Mark as cooked'}
                      </button>
                    )}
                    {onRequestSwap && !entry.cooked_at && swappingDay !== entry.day && (
                      <button
                        onClick={() => onRequestSwap(entry.day)}
                        className="text-xs font-medium text-gray-400 hover:text-peach-600"
                      >
                        Swap
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-gray-300">No meal assigned</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
