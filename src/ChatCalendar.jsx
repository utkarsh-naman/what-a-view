import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog, IconButton } from "./Controls";

const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const weekdays = Array.from({ length: 7 }, (_, index) => weekdayFormat.format(new Date(2024, 0, 7 + index)));
const monthNumber = date => date.getFullYear() * 12 + date.getMonth();
const dateInMonth = (month, day) => new Date(Math.floor(month / 12), month % 12, day);

export function indexMessagesByDate(messages) {
  const dates = new Map();
  for (const message of messages) {
    const date = message.timestamp;
    if (!date || !Number.isFinite(date.getTime())) continue;
    const month = monthNumber(date);
    if (!dates.has(month)) dates.set(month, new Map());
    const days = dates.get(month);
    if (!days.has(date.getDate())) days.set(date.getDate(), message.id);
  }
  return dates;
}

export default function ChatCalendar({ messages, initialDate, onClose, onSelect }) {
  const dates = useMemo(() => indexMessagesByDate(messages), [messages]);
  const months = useMemo(() => [...dates.keys()].sort((a, b) => a - b), [dates]);
  const [selectedMonth, setMonth] = useState(() => initialDate ? monthNumber(initialDate) : months.at(-1));
  const month = dates.has(selectedMonth) ? selectedMonth : months.at(-1);
  const index = months.indexOf(month);
  const days = dates.get(month);
  const firstDay = days ? dateInMonth(month, 1).getDay() : 0;
  const dayCount = days ? dateInMonth(month + 1, 0).getDate() : 0;

  return (
    <Dialog label="Go to date" onClose={onClose} className="chat-calendar">
      <div className="dialog-content">
        <div className="dialog-heading"><h2>Go to date</h2><IconButton label="Close calendar" onClick={onClose}><X size={19} /></IconButton></div>
        {days ? <>
          <div className="calendar-navigation">
            <IconButton label="Previous month with messages" disabled={index === 0} onClick={() => setMonth(months[index - 1])}><ChevronLeft size={19} /></IconButton>
            <select aria-label="Calendar month" value={month} onChange={event => setMonth(Number(event.target.value))}>
              {months.map(value => <option key={value} value={value}>{monthFormat.format(dateInMonth(value, 1))}</option>)}
            </select>
            <IconButton label="Next month with messages" disabled={index === months.length - 1} onClick={() => setMonth(months[index + 1])}><ChevronRight size={19} /></IconButton>
          </div>
          <div className="calendar-grid">
            {weekdays.map((day, index) => <span className="calendar-weekday" key={index}>{day}</span>)}
            {Array.from({ length: firstDay }, (_, index) => <span aria-hidden="true" key={`blank-${index}`} />)}
            {Array.from({ length: dayCount }, (_, index) => {
              const day = index + 1;
              const highlighted = initialDate && month === monthNumber(initialDate) && day === initialDate.getDate();
              return <button type="button" key={day} className={highlighted ? "calendar-highlight" : undefined}
                aria-label={dayFormat.format(dateInMonth(month, day))} disabled={!days.has(day)} onClick={() => onSelect(days.get(day))}>{day}</button>;
            })}
          </div>
        </> : <p className="dialog-copy">This chat has no dated messages.</p>}
      </div>
    </Dialog>
  );
}
