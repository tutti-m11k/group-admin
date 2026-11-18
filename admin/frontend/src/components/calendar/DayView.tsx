import React, { useState, useEffect } from 'react';
import type { CalendarEvent } from '@/types/calendar';
import { eventColor, eventPlace, eventTint, eventTypeLabel, isCancelled, isChanged } from '@/types/calendar';

interface DayViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
}

const cleanTitle = (title: string) => title.replace(/\s*\([\w-]+\)\s*/, '').trim();

export default function DayView({ date, events, onEventClick }: DayViewProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const dayEvents = events.filter(e => {
    const ed = new Date(e.event_date);
    return ed.toDateString() === date.toDateString();
  }).sort((a, b) => a.start_time.localeCompare(b.start_time));

  return (
    <div className="glass" style={{ padding: isMobile ? '1rem' : '2rem', background: 'white', borderRadius: '24px' }}>
      {dayEvents.length === 0 ? (
        <div style={{ padding: '4rem', textAlign: 'center', opacity: 0.3 }}>
          <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '1rem' }}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          <p style={{ fontSize: '1.2rem', fontWeight: 600 }}>Brak zaplanowanych wydarzeń na ten dzień</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {dayEvents.map(event => {
            const locationName = cleanTitle(eventPlace(event));
            const title = cleanTitle(event.title);
            
            // Check if description is just the standard boilerplate duplicating the location
            const standardBoilerplate = `Standardowe warsztaty edukacyjne dla uczniów ${locationName}.`;
            const isRedundantDescription = event.description?.trim() === standardBoilerplate.trim();
            
            // Check if location is already in the title
            const isLocationInTitle = title.toLowerCase().includes(locationName.toLowerCase());

            return (
              <div 
                key={event.id}
                onClick={() => onEventClick(event)}
                style={{
                  display: 'flex',
                  flexDirection: isMobile ? 'column' : 'row',
                  gap: isMobile ? '0.75rem' : '2rem',
                  padding: isMobile ? '1.25rem' : '1.5rem',
                  borderRadius: '18px',
                  background: 'rgba(0,0,0,0.02)',
                  border: '1px solid rgba(0,0,0,0.05)',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  position: 'relative',
                  opacity: isCancelled(event) ? 0.55 : 1
                }}
                onMouseEnter={(e) => {
                  if(!isMobile) {
                    e.currentTarget.style.background = 'rgba(0,0,0,0.04)';
                    e.currentTarget.style.transform = 'scale(1.01)';
                  }
                }}
                onMouseLeave={(e) => {
                  if(!isMobile) {
                    e.currentTarget.style.background = 'rgba(0,0,0,0.02)';
                    e.currentTarget.style.transform = 'scale(1)';
                   }
                }}
              >
                <div style={{ minWidth: isMobile ? 'auto' : '100px', textAlign: isMobile ? 'left' : 'right' }}>
                  <p style={{ fontSize: isMobile ? '1.4rem' : '1.25rem', fontWeight: 800, color: eventColor(event) }}>
                    {event.start_time.substring(0, 5)}
                  </p>
                  {event.end_time && <p style={{ fontSize: '0.85rem', opacity: 0.55 }}>do {event.end_time.substring(0, 5)}</p>}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ 
                      padding: '0.25rem 0.75rem', 
                      borderRadius: '20px', 
                      fontSize: '0.7rem', 
                      fontWeight: 800, 
                      textTransform: 'uppercase',
                      background: eventTint(event),
                      color: eventColor(event)
                    }}>
                      {eventTypeLabel(event)}
                    </span>
                    {isCancelled(event) && <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--error)' }}>Odwołane</span>}
                    {isChanged(event) && <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: '#b45309' }}>Zmienione</span>}
                    <h3 style={{ fontSize: isMobile ? '1.1rem' : '1.2rem', fontWeight: 800, textDecoration: isCancelled(event) ? 'line-through' : 'none' }}>{title}</h3>
                  </div>

                  {/* Only show location info if it's NOT in the title */}
                  {!isLocationInTitle && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', opacity: 0.7, marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        <span>{locationName}</span>
                      </div>
                    </div>
                  )}

                  {/* Only show description if it's NOT the standard redundant boilerplate */}
                  {event.description && !isRedundantDescription && (
                    <p style={{ marginTop: '0.5rem', fontSize: '0.9rem', opacity: 0.6, lineHeight: 1.5 }}>
                      {event.description}
                    </p>
                  )}
                </div>

                {event.link && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: isMobile ? 'flex-end' : 'center' }}>
                    <a href={event.link} target="_blank" rel="noopener noreferrer" className="btn-icon" style={{ background: 'var(--primary-color)', color: 'white', width: isMobile ? '40px' : '36px', height: isMobile ? '40px' : '36px' }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
