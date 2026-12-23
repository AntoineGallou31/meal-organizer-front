import clsx from 'clsx'
import dayjs from 'dayjs'
import { formatDayShort, getSlotItems, SLOTS } from '../../lib/mealPlan'
import { getDayLabel } from '../../lib/week'
import MealCell from './MealCell'

const ROW_GRID = 'grid grid-cols-[34px_minmax(0,1fr)_minmax(0,1fr)] gap-1.5'

export default function WeekGrid({ days, loading = false, onOpenSlot }) {
  const today = dayjs()

  return (
    <section aria-label="Repas de la semaine" aria-busy={loading} className="flex flex-col gap-1 px-2.5 pt-3">
      <div className={clsx(ROW_GRID, 'px-1 pb-0.5')}>
        <span />
        {SLOTS.map((slot) => (
          <span key={slot.key} className="text-xs/4 font-semibold uppercase tracking-[0.06em] text-sage-500">
            {slot.label}
          </span>
        ))}
      </div>

      {days.map((day) => {
        const date = dayjs(day.date)
        const isToday = date.isSame(today, 'day')
        const isPast = date.isBefore(today, 'day')

        return (
          <div
            key={day.date}
            aria-current={isToday ? 'date' : undefined}
            className={clsx(ROW_GRID, 'items-stretch rounded-2xl px-1 py-1', isToday && 'bg-terracotta-50')}
          >
            <div className="flex flex-col items-center justify-center gap-0.5">
              <span className={clsx('text-xs/[15px] font-medium', isToday ? 'text-terracotta-700' : 'text-sage-500')}>
                {getDayLabel(day.date)}
              </span>
              {isToday ? (
                <span className="flex size-[30px] items-center justify-center rounded-full bg-terracotta-700 text-base font-semibold text-white">
                  {date.format('D')}
                </span>
              ) : (
                <span className={clsx('flex h-[30px] items-center text-lg font-semibold', isPast ? 'text-sage-500' : 'text-sage-900')}>
                  {date.format('D')}
                </span>
              )}
            </div>

            {SLOTS.map((slot) => (
              <div key={slot.key} className="flex min-w-0">
                {loading ? (
                  <div aria-hidden="true" className="min-h-14 w-full animate-pulse rounded-[14px] bg-sage-100" />
                ) : (
                  <MealCell
                    items={getSlotItems(day, slot.key)}
                    label={`${formatDayShort(day.date)}, ${slot.label.toLowerCase()}`}
                    onOpen={() => onOpenSlot(day.date, slot.key)}
                  />
                )}
              </div>
            ))}
          </div>
        )
      })}
    </section>
  )
}
