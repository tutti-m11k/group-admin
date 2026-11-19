'use client';

import React, { useMemo, useState, useEffect } from 'react';
import Tooltip from '@/components/ui/Tooltip';
import type { CalendarEvent } from '@/types/calendar';
import { eventColor, eventPlace, eventTint, eventTypeLabel, isCancelled, isChanged } from '@/types/calendar';

interface WeekViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
}

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8:00 to 20:00
const HOUR_HEIGHT = 60; // pixels

const cleanTitle = (title: string) => title.replace(/\s*\([\w-]+\)\s*/, '').trim();

export default function WeekView({ date, events, onEventClick }: WeekViewProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Get start of week (Monday)
  const startOfWeek = useMemo(() => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [date]);

  const weekDays = useMemo(() => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push(d);
    }
    return days;
  }, [startOfWeek]);

  const dayNames = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

  const getEventsForDay = (dayDate: Date) => {
    return events.filter(e => {
      const ed = new Date(e.event_date);
      return ed.toDateString() === dayDate.toDateString();
    }).sort((a, b) => a.start_time.localeCompare(b.start_time));
  };

  const getEventPlacement = (event: CalendarEvent, dayEvents: CalendarEvent[]) => {
    const startTimeStr = event.start_time.split(':').map(Number);
    const endTimeStr = event.end_time?.split(':').map(Number) || [startTimeStr[0] + 1, startTimeStr[1]];
    
    const startMins = startTimeStr[0] * 60 + startTimeStr[1];
    const endMins = endTimeStr[0] * 60 + endTimeStr[1];
    
    // Find overlapping events
    const overlaps = dayEvents.filter(e => {
      const s = e.start_time.split(':').map(Number);
      const e_ = e.end_time?.split(':').map(Number) || [s[0] + 1, s[1]];
      const sm = s[0] * 60 + s[1];
      const em = e_[0] * 60 + e_[1];
      return (sm < endMins && em > startMins);
    }).sort((a, b) => a.start_time.localeCompare(b.start_time));

    const index = overlaps.findIndex(e => e.id === event.id);
    const width = 100 / overlaps.length;
    const left = index * width;

    const startOffsetMinutes = (startTimeStr[0] - HOURS[0]) * 60 + startTimeStr[1];
    const durationMinutes = (endTimeStr[0] - startTimeStr[0]) * 60 + (endTimeStr[1] - startTimeStr[1]);

    if (startTimeStr[0] < HOURS[0] || startTimeStr[0] > HOURS[HOURS.length - 1]) return { display: 'none' };

    return {
      top: `${(startOffsetMinutes / 60) * HOUR_HEIGHT}px`,
      height: `${Math.max((durationMinutes / 60) * HOUR_HEIGHT, 35)}px`,
      position: 'absolute' as const,
      left: `${left}%`,
      width: `${width}%`,
      padding: '2px' // Spacing between overlapping events
    };
  };

  if (isMobile) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {weekDays.map((dayDate, idx) => {
          const dayEvents = getEventsForDay(dayDate);
          const isToday = dayDate.toDateString() === new Date().toDateString();
          
          return (
            <div key={idx} className="glass" style={{ padding: '1rem', background: isToday ? 'rgba(37, 99, 235, 0.05)' : 'white' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: dayEvents.length > 0 ? '1rem' : 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, color: isToday ? 'var(--primary-color)' : 'inherit' }}>{dayDate.getDate()}</span>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 800, opacity: 0.5, textTransform: 'uppercase' }}>{dayNames[idx]}</span>
                    {isToday && <span style={{ fontSize: '0.6rem', fontWeight: 800, color: 'var(--primary-color)' }}>DZISIAJ</span>}
                  </div>
                </div>
                <span style={{ fontSize: '0.75rem', opacity: 0.4 }}>{dayEvents.length} wydarzeń</span>
              </div>

              {dayEvents.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {dayEvents.map(event => (
                    <div 
                      key={event.id}
                      onClick={() => onEventClick(event)}
                      style={{
                        padding: '0.75rem',
                        borderRadius: '12px',
                        background: 'rgba(0,0,0,0.02)',
                        borderLeft: `4px solid ${eventColor(event)}`,
                        opacity: isCancelled(event) ? 0.55 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1rem'
                      }}
                    >
                      <span style={{ fontSize: '0.85rem', fontWeight: 800, minWidth: '45px', color: eventColor(event) }}>
                        {event.start_time.substring(0, 5)}
                      </span>
                      <div style={{ flex: 1 }}>
                        <h4 style={{ fontSize: '0.85rem', fontWeight: 800, marginBottom: '2px', textDecoration: isCancelled(event) ? 'line-through' : 'none' }}>{cleanTitle(event.title)}</h4>
                        <p style={{ fontSize: '0.7rem', opacity: 0.5 }}>
                          {eventTypeLabel(event)}{isCancelled(event) ? ' · odwołane' : isChanged(event) ? ' · zmienione' : ''} · {cleanTitle(eventPlace(event))}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="glass" style={{ borderRadius: '24px', overflow: 'hidden' }}>
      <div style={{ overflowX: 'auto', width: '100%', WebkitOverflowScrolling: 'touch' }}>
        <div style={{ minWidth: isMobile ? '900px' : 'auto', display: 'flex', flexDirection: 'column', height: '800px' }}>
          
          {/* Header - Days */}
          <div style={{ display: 'grid', gridTemplateColumns: '80px repeat(7, minmax(0, 1fr))', borderBottom: '1px solid rgba(0,0,0,0.05)', background: '#fcfcfc' }}>
            <div style={{ borderRight: '1px solid rgba(0,0,0,0.05)', background: 'rgba(0,0,0,0.02)' }}></div>
            {weekDays.map((dayDate, idx) => {
              const isToday = new Date().toDateString() === dayDate.toDateString();
              return (
                <div key={idx} style={{ padding: '1rem', textAlign: 'center', borderRight: '1px solid rgba(0,0,0,0.05)', background: isToday ? 'rgba(37, 99, 235, 0.05)' : 'transparent' }}>
                  <p style={{ fontSize: '0.65rem', fontWeight: 800, opacity: 0.4, textTransform: 'uppercase', marginBottom: '4px' }}>
                    {isMobile ? dayNames[idx].substring(0, 1) : dayNames[idx]}
                  </p>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: isToday ? 'var(--primary-color)' : 'inherit' }}>
                    {dayDate.getDate()}
                  </h3>
                </div>
              );
            })}
          </div>

          {/* Scrollable Content */}
          <div style={{ flex: 1, overflowY: 'auto', position: 'relative' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '80px repeat(7, minmax(0, 1fr))', position: 'relative', minHeight: `${HOURS.length * HOUR_HEIGHT}px` }}>
              
              {/* Hour Labels */}
              <div style={{ borderRight: '1px solid rgba(0,0,0,0.05)', background: '#fcfcfc' }}>
                {HOURS.map(hour => (
                  <div key={hour} style={{ height: `${HOUR_HEIGHT}px`, padding: '4px', fontSize: '0.7rem', fontWeight: 700, opacity: 0.4, textAlign: 'right', paddingRight: '12px' }}>
                    {String(hour).padStart(2, '0')}:00
                  </div>
                ))}
              </div>

              {/* Columns & Grid Lines */}
              {weekDays.map((dayDate, colIdx) => {
                 const dayEvents = getEventsForDay(dayDate);
                 const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6;

                 return (
                   <div key={colIdx} style={{ position: 'relative', borderRight: '1px solid rgba(0,0,0,0.05)', background: isWeekend ? 'rgba(0,0,0,0.01)' : 'white' }}>
                      {/* Hour lines */}
                      {HOURS.map(hour => (
                        <div key={hour} style={{ height: `${HOUR_HEIGHT}px`, borderBottom: '1px solid rgba(0,0,0,0.03)' }}></div>
                      ))}

                      {/* Events */}
                      {dayEvents.map(event => (
                        <div key={event.id} style={getEventPlacement(event, dayEvents)}>
                          <Tooltip block content={`${eventTypeLabel(event)}${isCancelled(event) ? ' · odwołane' : isChanged(event) ? ' · zmienione' : ''} · ${cleanTitle(eventPlace(event))}`}>
                            <div 
                              onClick={() => onEventClick(event)}
                              style={{
                                padding: '6px 8px',
                                borderRadius: '8px',
                                background: eventTint(event),
                                borderLeft: `4px solid ${eventColor(event)}`,
                                opacity: isCancelled(event) ? 0.5 : 1,
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                zIndex: 10,
                                boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                                overflow: 'hidden',
                                height: '100%',
                                width: '100%'
                              }}
                              onMouseEnter={(e) => {
                                  if(!isMobile) {
                                    e.currentTarget.style.transform = 'scale(1.02)';
                                    e.currentTarget.style.zIndex = '20';
                                    e.currentTarget.style.boxShadow = '0 6px 15px rgba(0,0,0,0.1)';
                                  }
                              }}
                              onMouseLeave={(e) => {
                                  if(!isMobile) {
                                    e.currentTarget.style.transform = 'scale(1)';
                                    e.currentTarget.style.zIndex = '10';
                                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)';
                                  }
                              }}
                            >
                              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                                <p style={{ 
                                    fontSize: '0.6rem', 
                                    fontWeight: 800, 
                                    color: eventColor(event),
                                    marginBottom: '2px'
                                }}>
                                    {event.start_time.substring(0, 5)}{event.end_time ? `–${event.end_time.substring(0, 5)}` : ''}
                                    {isChanged(event) && <span title="Zmienione po publikacji"> ●</span>}
                                </p>
                                <h4 style={{ fontSize: '0.75rem', fontWeight: 800, lineHeight: 1.1, color: '#333', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', textDecoration: isCancelled(event) ? 'line-through' : 'none' }}>
                                  {cleanTitle(event.title)}
                                </h4>
                              </div>
                            </div>
                          </Tooltip>
                        </div>
                      ))}
                   </div>
                 );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
