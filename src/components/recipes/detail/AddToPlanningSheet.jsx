import { useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import clsx from 'clsx'
import dayjs from 'dayjs'
import { Sheet } from '../../ui'
import { findSlotItems, getItemLabel, getSlotLabel, mealPlanQueryOptions, SLOTS } from '../../../lib/mealPlan'
import { getDayLabel, getWeekKey } from '../../../lib/week'

const DAY_COUNT = 7
// Heure à partir de laquelle le repas du jour est passé
const PAST_HOUR = { lunch: 14, dinner: 21 }

const SURFACE = 'max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-white shadow-[0_-30px_80px_rgba(15,23,42,0.18)]'

function isPastSlot(date, slot, now) {
  const day = dayjs(date)
  if (day.isBefore(now, 'day')) return true
  return day.isSame(now, 'day') && now.hour() >= PAST_HOUR[slot]
}

const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1)

function getSlotState({ isPast, isSelected, items }) {
  if (isSelected) return 'selected'
  if (isPast) return 'past'
  return items.length ? 'busy' : 'free'
}

const SLOT_STYLES = {
  past: 'border border-sage-200 bg-sage-50 text-sage-500',
  busy: 'border border-sage-200 bg-white text-sage-700 hover:border-sage-300',
  free: 'border-[1.5px] border-dashed border-sage-300 bg-white text-sage-500 hover:border-sage-500',
  selected: 'border-2 border-terracotta-700 bg-terracotta-50 text-terracotta-800',
}

// Choix du repas où ajouter la recette, avec ce qui est déjà prévu les 7 prochains jours
export default function AddToPlanningSheet({ opened, recipe, onClose, onConfirm }) {
  const [now] = useState(() => dayjs())
  const days = useMemo(
    () => Array.from({ length: DAY_COUNT }, (_, index) => now.add(index, 'day').format('YYYY-MM-DD')),
    [now],
  )
  // Les 7 jours peuvent tomber sur deux semaines du planning
  const weekDates = useMemo(() => {
    const byWeek = new Map(days.map((date) => [getWeekKey(date), date]))
    return [...byWeek.values()]
  }, [days])
  const weekQueries = useQueries({
    queries: weekDates.map((date) => ({ ...mealPlanQueryOptions(date), enabled: opened })),
  })
  const weekData = new Map(weekDates.map((date, index) => [getWeekKey(date), weekQueries[index]?.data]))

  const getItems = (date, slot) => findSlotItems(weekData.get(getWeekKey(date)), date, slot)

  const firstFree = days
    .flatMap((date) => SLOTS.map((slot) => ({ date, slot: slot.key })))
    .find(({ date, slot }) => !isPastSlot(date, slot, now) && getItems(date, slot).length === 0)
  const [picked, setPicked] = useState(null)
  const selected = picked ?? firstFree ?? null
  const [withLeftovers, setWithLeftovers] = useState(true)

  const leftoversDate = selected ? dayjs(selected.date).add(1, 'day') : null

  const confirm = () => {
    if (!selected) return
    onConfirm({
      ...selected,
      leftovers: withLeftovers
        ? { date: leftoversDate.format('YYYY-MM-DD'), slot: 'lunch', note: `Restes de ${lowerFirst(recipe.title)}` }
        : null,
    })
    setPicked(null)
  }

  const close = () => {
    setPicked(null)
    onClose()
  }

  return (
    <Sheet opened={opened} onBackdropClick={close} title="Ajouter au planning" surfaceClassName={SURFACE}>
      <div className="px-[18px] pt-2.5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-sage-300" />
        <h2 className="text-lg font-semibold text-sage-900">Ajouter au planning</h2>
        <p className="mt-0.5 text-[13px] text-sage-500">{recipe.title}</p>

        <div className="mt-3 flex flex-col gap-1.5">
          {days.map((date) => (
            <div key={date} className="grid grid-cols-[58px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1.5">
              <span
                className={clsx(
                  'text-[13px] font-semibold',
                  isPastSlot(date, 'dinner', now) ? 'text-sage-500' : 'text-sage-900',
                )}
              >
                {getDayLabel(date)} {dayjs(date).format('D')}
              </span>
              {SLOTS.map(({ key, label }) => {
                const items = getItems(date, key)
                const isPast = isPastSlot(date, key, now)
                const isSelected = selected?.date === date && selected?.slot === key
                const state = getSlotState({ isPast, isSelected, items })
                const content = items.length ? items.map(getItemLabel).join(', ') : 'Libre'
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isPast}
                    aria-label={`${dayjs(date).format('dddd D')}, ${label.toLowerCase()} : ${content}`}
                    onClick={() => setPicked({ date, slot: key })}
                    className={clsx(
                      'min-h-12 min-w-0 rounded-xl px-[9px] py-[5px] text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 focus-visible:ring-offset-1',
                      SLOT_STYLES[state],
                    )}
                  >
                    <span className="block text-[10px] font-semibold tracking-[0.06em] uppercase opacity-80">{label}</span>
                    <span className={clsx('block truncate text-xs/4', isSelected ? 'font-semibold' : 'font-normal')}>
                      {content}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        {leftoversDate ? (
          <label className="mt-3.5 flex min-h-11 items-center gap-2.5 rounded-xl bg-sage-50 px-3 text-[13px] text-sage-900">
            <input
              type="checkbox"
              checked={withLeftovers}
              onChange={(event) => setWithLeftovers(event.target.checked)}
              className="size-[18px] accent-terracotta-700"
            />
            Prévoir les restes {leftoversDate.format('dddd D')} midi
          </label>
        ) : null}

        <div className="mt-3.5 grid grid-cols-[1fr_2fr] gap-2">
          <button
            type="button"
            onClick={close}
            className="h-[50px] rounded-2xl border border-sage-200 bg-white text-[15px] font-medium text-sage-700 transition hover:bg-sage-50"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={confirm}
            className="h-[50px] rounded-2xl bg-terracotta-700 text-[15px] font-semibold text-white transition hover:bg-terracotta-800 disabled:opacity-50"
          >
            {selected
              ? `Ajouter ${dayjs(selected.date).format('dddd')} ${getSlotLabel(selected.slot).toLowerCase()}`
              : 'Choisir un repas'}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
