'use client';

import { useState, useEffect } from 'react';

interface FacilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  initialData?: any;
  isSuperadmin?: boolean;
}

export default function FacilityModal({ isOpen, onClose, onSave, initialData, isSuperadmin = true }: FacilityModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    city: '',
    address: '',
    email: '',
    coordinator_name: '',
    coordinator_phone: '',
    region: '',
    funnel_status: 'green',
    notes: '',
    stage_dimensions: '',
    loading_dock_info: '',
    curfew: '',
    house_tech_contact: '',
    dressing_rooms: '',
    piano_info: '',
    unit_price: '',
    total_price: '',
    payment_plan: '',
    payment_method: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        code: initialData.code || '',
        city: initialData.city || '',
        address: initialData.address || '',
        email: initialData.email || '',
        coordinator_name: initialData.coordinator_name || '',
        coordinator_phone: initialData.coordinator_phone || '',
        region: initialData.region || '',
        funnel_status: initialData.funnel_status || 'green',
        notes: initialData.notes || '',
        stage_dimensions: initialData.stage_dimensions || '',
        loading_dock_info: initialData.loading_dock_info || '',
        curfew: initialData.curfew || '',
        house_tech_contact: initialData.house_tech_contact || '',
        dressing_rooms: initialData.dressing_rooms || '',
        piano_info: initialData.piano_info || '',
        unit_price: initialData.unit_price ?? '',
        total_price: initialData.total_price ?? '',
        payment_plan: initialData.payment_plan || '',
        payment_method: initialData.payment_method || ''
      });
    } else {
      setFormData({
        name: '', code: '', city: '', address: '', email: '',
        coordinator_name: '', coordinator_phone: '', region: '',
        funnel_status: 'green', notes: '',
        stage_dimensions: '', loading_dock_info: '', curfew: '',
        house_tech_contact: '', dressing_rooms: '', piano_info: '',
        unit_price: '', total_price: '',
        payment_plan: '', payment_method: ''
      });
    }
    setError(null);
  }, [initialData, isOpen]);

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (val.length > 8) val = val.substring(0, 8);
    
    if (val.length > 4) {
      val = val.substring(0, 4) + '-' + val.substring(4);
    }
    setFormData({ ...formData, code: val });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload: any = {
        name: formData.name,
        code: formData.code,
        city: formData.city,
        address: formData.address,
        email: formData.email,
        coordinator_name: formData.coordinator_name || null,
        coordinator_phone: formData.coordinator_phone || null,
        region: formData.region || null,
        funnel_status: formData.funnel_status,
        notes: formData.notes || null,
        stage_dimensions: formData.stage_dimensions || null,
        loading_dock_info: formData.loading_dock_info || null,
        curfew: formData.curfew || null,
        house_tech_contact: formData.house_tech_contact || null,
        dressing_rooms: formData.dressing_rooms || null,
        piano_info: formData.piano_info || null,
      };

      if (isSuperadmin) {
        payload.unit_price = formData.unit_price ? parseFloat(formData.unit_price.toString()) : null;
        payload.total_price = formData.total_price ? parseFloat(formData.total_price.toString()) : null;
        payload.payment_plan = formData.payment_plan || null;
        payload.payment_method = formData.payment_method || null;
      }

      await onSave(payload);
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Wystąpił błąd podczas zapisywania obiektu.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '720px', padding: '2rem', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', opacity: 0.5 }}>&times;</button>
        
        <h2 style={{ marginBottom: '1.5rem', fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)' }}>
          {initialData ? 'Edytuj Kartę Sali Koncertowej' : 'Dodaj Nową Salę Koncertową / Obiekt'}
        </h2>
        
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--error)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', marginBottom: '1.25rem', fontSize: '0.85rem', fontWeight: 600, border: '1px solid rgba(239,68,68,0.2)' }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Nazwa Obiektu / Sali Koncertowej</label>
            <input 
              type="text" 
              value={formData.name} 
              onChange={(e) => setFormData({ ...formData, name: e.target.value })} 
              required 
              placeholder="np. Narodowe Forum Muzyki, Sala Główna"
            />
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Kod obiektu</label>
              <input 
                type="text" 
                value={formData.code} 
                onChange={handleCodeChange} 
                required 
                placeholder="WRO-NFM1"
              />
            </div>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Miasto</label>
              <input 
                type="text" 
                value={formData.city} 
                onChange={(e) => setFormData({ ...formData, city: e.target.value })} 
                required 
                placeholder="np. Wrocław"
              />
            </div>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Kraj / Województwo</label>
              <input 
                type="text" 
                value={formData.region} 
                onChange={(e) => setFormData({ ...formData, region: e.target.value })} 
                placeholder="np. Polska / Dolnośląskie"
              />
            </div>
          </div>

          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Dokładny adres dla busa / TIR</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="np. pl. Wolności 1, 50-071 Wrocław (wjazd techniczny od ul. Heleny Modrzejewskiej)"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Inspicjent / Koordynator sali</label>
              <input
                type="text"
                value={formData.coordinator_name}
                onChange={(e) => setFormData({ ...formData, coordinator_name: e.target.value })}
                placeholder="np. Jan Kowalski"
              />
            </div>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Telefon koordynatora</label>
              <input
                type="tel"
                value={formData.coordinator_phone}
                onChange={(e) => setFormData({ ...formData, coordinator_phone: e.target.value })}
                placeholder="+48 600 000 000"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>E-mail Produkcyjny / Obiektu</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                placeholder="produkcja@nfm.wroclaw.pl"
              />
            </div>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Status weryfikacji ridera</label>
              <select
                value={formData.funnel_status}
                onChange={(e) => setFormData({ ...formData, funnel_status: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                <option value="green">🟢 Rider zaakceptowany / Sala aktywna</option>
                <option value="yellow">🟡 Wymaga uzgodnień technicznych</option>
                <option value="red">🔴 Rider odrzucony / Brak terminu</option>
                <option value="black">⚫ Obiekt niedostępny</option>
              </select>
            </div>
          </div>

          {/* Dane techniczne sceny i obiektu */}
          <div style={{ padding: '1.25rem', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Specyfikacja Techniczna & Logistyka Obiektu
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="field">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Wymiary sceny</label>
                <input
                  type="text"
                  value={formData.stage_dimensions}
                  onChange={(e) => setFormData({ ...formData, stage_dimensions: e.target.value })}
                  placeholder="np. 16m szerokość x 12m głębokość"
                />
              </div>
              <div className="field">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Curfew (godzina ciszy / opuszczenia)</label>
                <input
                  type="text"
                  value={formData.curfew}
                  onChange={(e) => setFormData({ ...formData, curfew: e.target.value })}
                  placeholder="np. 23:00 (nadgodziny płatne 150 EUR/h)"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="field">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Rampa / Wjazd TIR & Busa</label>
                <input
                  type="text"
                  value={formData.loading_dock_info}
                  onChange={(e) => setFormData({ ...formData, loading_dock_info: e.target.value })}
                  placeholder="np. Brama H: 4.1m, winda towarowa 2500kg, 12m od sceny"
                />
              </div>
              <div className="field">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Dyżurny akustyk / oświetleniowiec</label>
                <input
                  type="text"
                  value={formData.house_tech_contact}
                  onChange={(e) => setFormData({ ...formData, house_tech_contact: e.target.value })}
                  placeholder="np. Marek Nowak tel. +48 501 000 111"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="field">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Garderoby dla orkiestry</label>
                <input
                  type="text"
                  value={formData.dressing_rooms}
                  onChange={(e) => setFormData({ ...formData, dressing_rooms: e.target.value })}
                  placeholder="np. 4 duże garderoby, żelazko, lustra charakteryzatorskie"
                />
              </div>
              <div className="field">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Fortepian na miejscu</label>
                <input
                  type="text"
                  value={formData.piano_info}
                  onChange={(e) => setFormData({ ...formData, piano_info: e.target.value })}
                  placeholder="np. Steinway D-274, strój 442 Hz"
                />
              </div>
            </div>
          </div>

          {/* Sekcja finansowa wynajmu obiektu */}
          {isSuperadmin && (
            <div style={{ padding: '1.25rem', background: 'rgba(37, 99, 235, 0.05)', borderRadius: '12px', border: '1px solid rgba(37, 99, 235, 0.2)' }}>
              <h3 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary)', marginBottom: '0.75rem', textTransform: 'uppercase' }}>
                Koszty Wynajmu Obiektu
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="field">
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Stawka dobowa sali (EUR / PLN)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.unit_price}
                    onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                    placeholder="np. 2500"
                  />
                </div>
                <div className="field">
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.3rem' }}>Łączny koszt wynajmu (z obsługą)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.total_price}
                    onChange={(e) => setFormData({ ...formData, total_price: e.target.value })}
                    placeholder="np. 3200"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="btn-group" style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
            <button type="button" onClick={onClose} className="btn" style={{ flex: 1, background: 'rgba(255,255,255,0.05)' }}>Anuluj</button>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 2, justifyContent: 'center' }}>
              {loading ? 'Zapisywanie...' : 'Zapisz Kartę Sali'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
