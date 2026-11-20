'use client';

import { useEffect, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import type { EventLineups, LineupPerson, LineupSectionDetail, LineupStatus } from '@/types/lineups';
import { LINEUP_STATUS_COLORS, LINEUP_STATUS_LABELS } from '@/types/lineups';
import { api } from '@/utils/api';

const POSITION_LABELS: Record<string, string> = {
  concertmaster: 'koncertmistrz',
  assistant_concertmaster: 'z-ca koncertmistrza',
  principal: 'prowadzący',
  tutti: 'tutti',
};

export function LineupStatusBadge({ status }: { status: LineupStatus }) {
  const colors = LINEUP_STATUS_COLORS[status];
  return (
    <span style={{ ...colors, fontSize: '0.72rem', fontWeight: 700, padding: '0.18rem 0.55rem', borderRadius: '999px', whiteSpace: 'nowrap' }}>
      {LINEUP_STATUS_LABELS[status]}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'long' });
}

function PersonRow({ person, seat, actions }: { person: LineupPerson; seat?: number; actions?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.4rem 0.2rem', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
      {seat !== undefined && <span style={{ width: '1.4rem', textAlign: 'right', fontSize: '0.78rem', opacity: 0.5 }}>{seat}.</span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{person.full_name}</div>
        <div style={{ fontSize: '0.74rem', opacity: 0.6 }}>
          {[person.position_in_section && (POSITION_LABELS[person.position_in_section] ?? person.position_in_section), person.main_instrument].filter(Boolean).join(' · ') || ' '}
        </div>
      </div>
      {person.absent && (
        <span title="Zgłoszona nieobecność w terminie wydarzenia" style={{ fontSize: '0.7rem', fontWeight: 700, color: '#9a4f00', background: 'rgba(245,158,11,0.15)', padding: '0.15rem 0.45rem', borderRadius: '6px' }}>
          nieobecność
        </span>
      )}
      {actions}
    </div>
  );
}

const iconButton: React.CSSProperties = {
  width: '28px', height: '28px', borderRadius: '8px', border: '1px solid rgba(0,0,0,0.1)', background: 'white', cursor: 'pointer', fontSize: '0.85rem', lineHeight: 1,
};

interface Props {
  eventId: number;
  sectionId: number | null;
  onSelectSection: (sectionId: number) => void;
  onChanged: () => void;
  onClose: () => void;
}

export default function LineupEditor({ eventId, sectionId, onSelectSection, onChanged, onClose }: Props) {
  const { showToast } = useToast();
  const [data, setData] = useState<EventLineups | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [returnNote, setReturnNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.lineups.event(eventId)
      .then(result => { if (!cancelled) setData(result); })
      .catch(err => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [eventId]);

  if (error) return <div className="glass" style={{ padding: '1.25rem' }}><p style={{ color: 'var(--error)' }}>{error}</p></div>;
  if (!data) return <div className="glass" style={{ padding: '1.25rem' }}><p style={{ opacity: 0.6 }}>Wczytywanie składu…</p></div>;

  const section: LineupSectionDetail | undefined = data.sections.find(item => item.section_id === sectionId) ?? data.sections[0];
  const people = section ? [...section.members, ...section.candidates] : [];
  const byId = new Map(people.map(person => [person.staff_id, person]));
  const chosenIds = draft ?? section?.members.map(member => member.staff_id) ?? [];
  const chosen = chosenIds.map(id => byId.get(id)).filter((person): person is LineupPerson => Boolean(person));
  const available = people.filter(person => !chosenIds.includes(person.staff_id)).sort((a, b) => a.full_name.localeCompare(b.full_name, 'pl'));
  const dirty = draft !== null;
  const absentChosen = chosen.filter(person => person.absent).length;

  const run = async (action: () => Promise<EventLineups>, message: string) => {
    setBusy(true);
    try {
      const result = await action();
      setData(result);
      setDraft(null);
      setReturnNote(null);
      onChanged();
      showToast(message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Operacja nie powiodła się', 'error');
    } finally {
      setBusy(false);
    }
  };

  const save = () => section && run(() => api.lineups.saveMembers(eventId, section.section_id, chosenIds), 'Skład zapisany');
  const submit = () => section && run(async () => {
    if (dirty) await api.lineups.saveMembers(eventId, section.section_id, chosenIds);
    return api.lineups.transition(eventId, section.section_id, 'submit');
  }, 'Skład zgłoszony do inspektora');

  const move = (index: number, delta: number) => {
    const next = [...chosenIds];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setDraft(next);
  };

  const event = data.event;

  return (
    <div className="glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800 }}>{event.title}</h2>
          <p style={{ fontSize: '0.84rem', opacity: 0.65, marginTop: '0.2rem' }}>
            {formatDate(event.event_date)}{event.start_time ? `, ${event.start_time}` : ''}{event.end_time ? `–${event.end_time}` : ''}
            {event.season_status === 'draft' ? ' · sezon w szkicu, muzycy zobaczą skład po publikacji sezonu' : ''}
          </p>
        </div>
        <button type="button" className="btn" onClick={onClose} style={{ background: 'rgba(0,0,0,0.05)' }}>Zamknij</button>
      </div>

      {data.sections.length === 0 ? (
        <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>To wydarzenie nie ma jeszcze wymagań składu. Ustal je w kalendarzu, w zakładce „Wymagania składu”.</p>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }} role="tablist" aria-label="Sekcje">
            {data.sections.map(item => {
              const active = item.section_id === section?.section_id;
              return (
                <button
                  key={item.section_id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => { if (!active) { setDraft(null); setReturnNote(null); onSelectSection(item.section_id); } }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.35rem 0.7rem', borderRadius: '10px', cursor: 'pointer', fontSize: '0.82rem',
                    border: active ? '1.5px solid var(--primary-color)' : '1px solid rgba(0,0,0,0.1)', background: active ? 'rgba(37,99,235,0.06)' : 'white', fontWeight: active ? 700 : 500,
                  }}
                >
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: LINEUP_STATUS_COLORS[item.status].color }} />
                  {item.section_name}
                  <span style={{ opacity: 0.55 }}>{active ? chosen.length : item.members.length}/{item.required_count}</span>
                </button>
              );
            })}
          </div>

          {section && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' }}>
                <LineupStatusBadge status={section.status} />
                <span style={{ fontSize: '0.84rem' }}>
                  Wymagane: <strong>{section.required_count}</strong> · w składzie: <strong>{chosen.length}</strong>
                </span>
                {chosen.length < section.required_count && <span style={{ fontSize: '0.8rem', color: '#9a4f00' }}>brakuje {section.required_count - chosen.length}</span>}
                {chosen.length > section.required_count && <span style={{ fontSize: '0.8rem', color: '#9a4f00' }}>o {chosen.length - section.required_count} więcej niż wymagane</span>}
              </div>

              {section.note && section.status === 'draft' && (
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', background: 'rgba(245,158,11,0.12)', fontSize: '0.85rem' }}>
                  <strong>Do poprawy:</strong> {section.note}
                </div>
              )}
              {absentChosen > 0 && (
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', background: 'rgba(245,158,11,0.08)', fontSize: '0.82rem' }}>
                  {absentChosen === 1 ? '1 osoba ze składu ma' : `${absentChosen} osoby ze składu mają`} zgłoszoną nieobecność w tym terminie. Skład można zgłosić, inspektor zobaczy to ostrzeżenie.
                </div>
              )}
              {section.status === 'published' && section.can_edit && (
                <p style={{ fontSize: '0.8rem', opacity: 0.65 }}>Zmiana osób cofa skład do przygotowania. Muzycy zobaczą nowy skład po ponownym zgłoszeniu i publikacji.</p>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: section.can_edit ? 'repeat(auto-fit, minmax(260px, 1fr))' : '1fr', gap: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.55, marginBottom: '0.35rem' }}>W składzie</h3>
                  {chosen.length === 0 && <p style={{ fontSize: '0.85rem', opacity: 0.55, padding: '0.4rem 0' }}>Nikt nie jest jeszcze przypisany.</p>}
                  {chosen.map((person, index) => (
                    <PersonRow
                      key={person.staff_id}
                      person={person}
                      seat={index + 1}
                      actions={section.can_edit && (
                        <div style={{ display: 'flex', gap: '0.25rem' }}>
                          <button type="button" style={iconButton} aria-label={`Wyżej: ${person.full_name}`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                          <button type="button" style={iconButton} aria-label={`Niżej: ${person.full_name}`} disabled={index === chosen.length - 1} onClick={() => move(index, 1)}>↓</button>
                          <button type="button" style={{ ...iconButton, color: 'var(--error)' }} aria-label={`Usuń ze składu: ${person.full_name}`} onClick={() => setDraft(chosenIds.filter(id => id !== person.staff_id))}>✕</button>
                        </div>
                      )}
                    />
                  ))}
                </div>
                {section.can_edit && (
                  <div>
                    <h3 style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.55, marginBottom: '0.35rem' }}>Dostępni w sekcji</h3>
                    {available.length === 0 && <p style={{ fontSize: '0.85rem', opacity: 0.55, padding: '0.4rem 0' }}>Wszyscy z sekcji są w składzie.</p>}
                    {available.map(person => (
                      <PersonRow
                        key={person.staff_id}
                        person={person}
                        actions={<button type="button" style={iconButton} aria-label={`Dodaj do składu: ${person.full_name}`} onClick={() => setDraft([...chosenIds, person.staff_id])}>+</button>}
                      />
                    ))}
                  </div>
                )}
              </div>

              {returnNote !== null && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label htmlFor="lineup-return-note" style={{ fontSize: '0.84rem', fontWeight: 600 }}>Co trzeba poprawić?</label>
                  <textarea id="lineup-return-note" className="input" rows={3} maxLength={2000} value={returnNote} onChange={change => setReturnNote(change.target.value)} placeholder="np. Zamień drugi pulpit, pani Nowak gra tego dnia w kwintecie" />
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    <button type="button" className="btn" style={{ background: 'rgba(0,0,0,0.05)' }} onClick={() => setReturnNote(null)} disabled={busy}>Anuluj</button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy || !returnNote.trim()}
                      onClick={() => run(() => api.lineups.returnForChanges(eventId, section.section_id, returnNote.trim()), 'Skład zwrócony do poprawy')}
                    >
                      Wyślij do poprawy
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-end', paddingTop: '0.75rem', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
                {dirty && <button type="button" className="btn" style={{ background: 'rgba(0,0,0,0.05)' }} onClick={() => setDraft(null)} disabled={busy}>Cofnij zmiany</button>}
                {section.can_edit && dirty && <button type="button" className="btn" onClick={save} disabled={busy} style={{ background: 'rgba(37,99,235,0.1)', color: 'var(--primary-hover)' }}>Zapisz skład</button>}
                {section.can_submit && <button type="button" className="btn btn-primary" onClick={submit} disabled={busy || chosen.length === 0}>Zgłoś skład</button>}
                {section.can_review && (section.status === 'submitted' || section.status === 'approved') && returnNote === null && (
                  <button type="button" className="btn" style={{ background: 'rgba(245,158,11,0.14)', color: '#9a5b00' }} onClick={() => setReturnNote('')} disabled={busy}>Zwróć do poprawy</button>
                )}
                {section.can_review && section.status === 'submitted' && returnNote === null && (
                  <button type="button" className="btn btn-primary" onClick={() => run(() => api.lineups.transition(eventId, section.section_id, 'approve'), 'Skład zatwierdzony')} disabled={busy}>Zatwierdź</button>
                )}
                {section.can_review && section.status === 'approved' && returnNote === null && (
                  <button type="button" className="btn btn-primary" onClick={() => run(() => api.lineups.transition(eventId, section.section_id, 'publish'), 'Skład opublikowany')} disabled={busy}>Opublikuj</button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
