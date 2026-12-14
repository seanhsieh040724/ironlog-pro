import React, { useMemo } from 'react';
import { eachDayOfInterval, endOfWeek, format, isSameDay, startOfWeek } from 'date-fns';

interface WeekDateStripProps {
  selectedDate: Date;
  onSelect: (date: Date) => void;
  markedDates?: Date[];
}

const dayNames = ['日', '一', '二', '三', '四', '五', '六'];

export const WeekDateStrip: React.FC<WeekDateStripProps> = ({ selectedDate, onSelect, markedDates = [] }) => {
  const days = useMemo(() => {
    const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end: endOfWeek(start, { weekStartsOn: 1 }) });
  }, [selectedDate]);

  return (
    <div className="grid grid-cols-7 gap-1 px-1">
      {days.map(day => {
        const selected = isSameDay(day, selectedDate);
        const marked = markedDates.some(item => isSameDay(item, day));
        return (
          <button
            key={format(day, 'yyyy-MM-dd')}
            type="button"
            onClick={() => onSelect(day)}
            className="flex flex-col items-center gap-1"
          >
            <span className="text-[11px] font-bold text-stone-400">{dayNames[day.getDay()]}</span>
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black ${
                marked
                  ? 'bg-[#CCFF00] text-black'
                  : selected
                    ? 'bg-black text-white'
                    : 'text-slate-800'
              } ${selected && marked ? 'ring-2 ring-black ring-offset-2' : ''}`}
            >
              {format(day, 'd')}
            </span>
          </button>
        );
      })}
    </div>
  );
};
