import clsx from 'clsx'
import dayjs from 'dayjs'
import { formatDayShort, formatSlotShort, getSlotItems, SLOTS } from '../../lib/mealPlan'
import MealCell from './MealCell'

// "Mercredi 23"
const formatDayTitle = (date) => {
  const text = formatDayShort(date)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Semaine en liste : une carte par jour, le midi et le soir l'un sous l'autre,
// pour que les noms de plats et les notes aient toute la largeur de l'écran
export default function WeekGrid({ days, loading = false, onOpenSlot }) {
  const today = dayjs()

  return (
    <section aria-label="Repas de la semaine" aria-busy={loading} className="flex flex-col gap-2.5 px-4 pt-3">
      {days.map((day) => {
        const date = dayjs(day.date)
        const isToday = date.isSame(today, 'day')
        const isPast = date.isBefore(today, 'day')

        return (
          <section
            key={day.date}
            aria-current={isToday ? 'date' : undefined}
            aria-labelledby={`day-${day.date}`}
            className={clsx(
              'rounded-[18px] border bg-white px-3 pt-2.5 pb-1.5',
              isToday ? 'border-terracotta-300' : 'border-sage-200',
            )}
          >
            <div className="flex items-baseline gap-2 pb-1">
              <h2
                id={`day-${day.date}`}
                className={clsx(
                  'text-[15px] font-semibold',
                  isToday ? 'text-terracotta-700' : isPast ? 'text-sage-500' : 'text-sage-900',
                )}
              >
                {formatDayTitle(day.date)}
              </h2>
              {isToday ? (
                <span className="rounded-full bg-terracotta-100 px-2 py-px text-[11px] font-semibold text-terracotta-700">
                  aujourd'hui
                </span>
              ) : null}
            </div>

            {SLOTS.map((slot) =>
              loading ? (
                <div key={slot.key} aria-hidden="true" className="grid grid-cols-[44px_minmax(0,1fr)] gap-2 border-t border-sage-100 py-1.5">
                  <span className="pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-sage-500">{slot.label}</span>
                  <span className="h-8 animate-pulse rounded-lg bg-sage-100" />
                </div>
              ) : (
                <MealCell
                  key={slot.key}
                  slotLabel={slot.label}
                  items={getSlotItems(day, slot.key)}
                  label={formatSlotShort(day.date, slot.key)}
                  onOpen={() => onOpenSlot(day.date, slot.key)}
                />
              ),
            )}
          </section>
        )
      })}
    </section>
  )
}
