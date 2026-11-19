import React, { useState, useEffect } from 'react';
import Tooltip from '@/components/ui/Tooltip';
import type { CalendarEvent } from '@/types/calendar';
import { eventColor, eventPlace, eventTint, eventTypeLabel, isCancelled, isChanged } from '@/types/calendar';

interface MonthViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
  onDayClick?: (dateStr: string) => void;
}

const cleanTitle = (title: string) => title.replace(/\s*\([\w-]+\)\s*/, '').trim();

export default function MonthView({ date, events, onEventClick, onDayClick }: MonthViewProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [selectedDayEvents, setSelectedDayEvents] = useState<CalendarEvent[] | null>(null);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const year = date.getFullYear();
  const month = date.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  
  let firstDayIdx = firstDayOfMonth.getDay() - 1;
  if (firstDayIdx === -1) firstDayIdx = 6;

  const daysInMonth = lastDayOfMonth.getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const calendarDays = [];

  for (let i = firstDayIdx - 1; i >= 0; i--) {
    calendarDays.push({
      day: daysInPrevMonth - i,
      month: month - 1,
      year: year,
      isCurrentMonth: false
    });
  }

  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push({
      day: i,
      month: month,
      year: year,
      isCurrentMonth: true
    });
  }

  const remaining = 42 - calendarDays.length;
  for (let i = 1; i <= remaining; i++) {
    calendarDays.push({
      day: i,
      month: month + 1,
      year: year,
      isCurrentMonth: false
    });
  }

  const getEventsForDay = (d: number, m: number, y: number) => {
    return events.filter(e => {
      const ed = new Date(e.event_date);
      return ed.getDate() === d && ed.getMonth() === m && ed.getFullYear() === y;
    }).sort((a, b) => a.start_time.localeCompare(b.start_time));
  };

  const dayNames = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Ndz'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="glass" style={{ padding: isMobile ? '0.5rem' : '1rem', borderRadius: '24px', width: '100%' }}>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', 
          gap: '1px', 
          background: 'rgba(0,0,0,0.05)', 
          border: '1px solid rgba(0,0,0,0.05)', 
          borderRadius: '16px',
          width: '100%',
          boxSizing: 'border-box'
        }}>
          {dayNames.map(name => (
            <div key={name} style={{ background: 'rgba(255,255,255,0.5)', padding: isMobile ? '0.5rem' : '1rem', textAlign: 'center', fontWeight: 700, fontSize: '0.7rem', opacity: 0.6, textTransform: 'uppercase' }}>
              {isMobile ? name.substring(0, 1) : name}
            </div>
          ))}
          
          {calendarDays.map((dateObj, idx) => {
            const dayEvents = getEventsForDay(dateObj.day, dateObj.month, dateObj.year);
            const isToday = new Date().toDateString() === new Date(dateObj.year, dateObj.month, dateObj.day).toDateString();
            const isSelected = selectedDayEvents && selectedDayEvents.length > 0 && 
                              new Date(selectedDayEvents[0].event_date).getDate() === dateObj.day &&
                              new Date(selectedDayEvents[0].event_date).getMonth() === dateObj.month;

            return (
              <div 
                key={idx} 
                onClick={() => {
                   if (isMobile) {
                     setSelectedDayEvents(dayEvents);
                   } else if(onDayClick) {
                      const dStr = new Date(dateObj.year, dateObj.month, dateObj.day + 1).toISOString().split('T')[0];
                      onDayClick(dStr);
                   }
                }}
                style={{ 
                  minHeight: isMobile ? '60px' : '80px', 
                  background: dateObj.isCurrentMonth ? (isSelected ? 'rgba(37, 99, 235, 0.05)' : 'white') : 'rgba(0,0,0,0.01)', 
                  padding: isMobile ? '0.4rem' : '0.75rem',
                  border: isToday ? '2px solid var(--primary-color)' : (isSelected ? '1px solid var(--primary-color)' : 'none'),
                  position: 'relative',
                  cursor: 'pointer',
                  transition: 'background 0.2s ease',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
                onMouseEnter={(e) => { if(!isMobile) e.currentTarget.style.background = dateObj.isCurrentMonth ? '#f9fcfd' : 'rgba(0,0,0,0.05)'; }}
                onMouseLeave={(e) => { if(!isMobile) e.currentTarget.style.background = dateObj.isCurrentMonth ? 'white' : 'rgba(0,0,0,0.02)'; }}
              >
                <span style={{ 
                  fontSize: '0.8rem', 
                  fontWeight: 700, 
                  opacity: dateObj.isCurrentMonth ? 0.8 : 0.2,
                  marginBottom: '0.4rem',
                  display: 'block',
                  textAlign: isMobile ? 'center' : 'left'
                }}>
                  {dateObj.day}
                </span>

                <div style={{ display: 'flex', flexDirection: isMobile ? 'row' : 'column', flexWrap: 'wrap', gap: isMobile ? '2px' : '4px', justifyContent: isMobile ? 'center' : 'flex-start' }}>
                  {dayEvents.map(event => (
                    isMobile ? (
                      <div 
                        key={event.id}
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          background: eventColor(event),
                          opacity: isCancelled(event) ? 0.35 : 1
                        }}
                      />
                    ) : (
                      <Tooltip key={event.id} block content={`${eventTypeLabel(event)}${isCancelled(event) ? ' · odwołane' : isChanged(event) ? ' · zmienione' : ''} · ${cleanTitle(eventPlace(event))}`}>
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            onEventClick(event);
                          }}
                          style={{
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            background: eventTint(event),
                            color: eventColor(event),
                            borderLeft: `3px solid ${eventColor(event)}`,
                            opacity: isCancelled(event) ? 0.5 : 1,
                            textDecoration: isCancelled(event) ? 'line-through' : 'none',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            transition: 'transform 0.2s'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                        >
                          {isChanged(event) && <span title="Zmienione po publikacji">● </span>}
                          {event.start_time.substring(0, 5)} {cleanTitle(event.title)}
                        </div>
                      </Tooltip>
                    )
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {isMobile && selectedDayEvents && selectedDayEvents.length > 0 && (
        <div className="glass" style={{ padding: '1.25rem', borderRadius: '20px', animation: 'fadeInUp 0.3s ease' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
             <h3 style={{ fontSize: '1rem', fontWeight: 800 }}>Wydarzenia ({selectedDayEvents.length})</h3>
             <button onClick={() => setSelectedDayEvents(null)} style={{ border: 'none', background: 'none', fontSize: '1.2rem', opacity: 0.5 }}>&times;</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {selectedDayEvents.map(event => (
              <div 
                key={event.id} 
                onClick={() => onEventClick(event)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  padding: '1rem',
                  background: 'rgba(0,0,0,0.03)',
                  borderRadius: '14px',
                  borderLeft: `4px solid ${eventColor(event)}`,
                  opacity: isCancelled(event) ? 0.55 : 1
                }}
              >
                <span style={{ fontWeight: 800, color: eventColor(event), minWidth: '50px' }}>
                  {event.start_time.substring(0, 5)}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', textDecoration: isCancelled(event) ? 'line-through' : 'none' }}>{cleanTitle(event.title)}</div>
                  <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>
                    {eventTypeLabel(event)}{isCancelled(event) ? ' · odwołane' : isChanged(event) ? ' · zmienione' : ''} · {cleanTitle(eventPlace(event))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
