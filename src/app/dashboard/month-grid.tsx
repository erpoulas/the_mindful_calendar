import { getMonthGrid } from "@/lib/calendar-month";
import { MonthDayCell, type MonthEvent } from "./month-day-cell";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toDateParam(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function MonthGrid({
  referenceDate,
  events,
}: {
  referenceDate: Date;
  events: MonthEvent[];
}) {
  const { monthStart, monthEnd, gridStart, gridEnd } = getMonthGrid(referenceDate);

  const totalDays = (gridEnd.getTime() - gridStart.getTime()) / MS_PER_DAY;
  const weekRows = totalDays / 7;
  const days = Array.from({ length: totalDays }, (_, i) => {
    const date = new Date(gridStart.getTime() + i * MS_PER_DAY);
    const nextDate = new Date(date.getTime() + MS_PER_DAY);
    const dayEvents = events.filter(
      (event) => event.startAt && event.startAt >= date && event.startAt < nextDate,
    );
    return {
      date,
      inMonth: date >= monthStart && date < monthEnd,
      events: dayEvents,
    };
  });

  return (
    <div
      // The box's frame draws the outer edge, so Sunday's right line and the
      // last week's bottom line would double it.
      className="grid h-full grid-cols-7 overflow-hidden text-xs [&>*:nth-child(7n)]:border-r-0 [&>*:nth-last-child(-n+7)]:border-b-0"
      style={{ gridTemplateRows: `auto repeat(${weekRows}, 1fr)` }}
    >
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
        <div
          key={label}
          className="border-r border-b border-border px-2 py-1 text-center font-medium text-foreground"
        >
          {label}
        </div>
      ))}
      {days.map(({ date, inMonth, events: dayEvents }) => {
        const weekStartParam = toDateParam(date);

        return (
          <MonthDayCell
            key={date.toISOString()}
            dayKey={weekStartParam}
            dayNumber={date.getUTCDate()}
            inMonth={inMonth}
            week={{ mode: "week", start: weekStartParam }}
            // All of them: each day measures how many fit (MonthDayCell).
            events={dayEvents}
          />
        );
      })}
    </div>
  );
}
