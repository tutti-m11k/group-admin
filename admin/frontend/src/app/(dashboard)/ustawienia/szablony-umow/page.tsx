'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import { formatDateTime } from '@/utils/format';

type Organization = {
  id: number;
  name: string;
  slug: string;
  city?: string | null;
  contact_name?: string | null;
  legal_name?: string | null;
  tax_id?: string | null;
  address_line?: string | null;
  postal_code?: string | null;
};
type VariableSpec = { label?: string | null; required: boolean };
type Template = {
  id: number;
  family_id: string;
  version: number;
  is_current: boolean;
  name: string;
  body_markdown: string;
  variables_schema: Record<string, VariableSpec>;
  variables_used: string[];
  is_active: boolean;
  is_draft_seed: boolean;
  contracts_count: number;
  updated_at: string;
};
type Variable = { key: string; label: string; group: string; sensitive: boolean; example?: string | null };
type Preview = { body_html: string; text: string; missing: string[] };

const VARIABLE_RE = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)\s*\}\}/g;
const EMPTY_FORM = { name: '', body: '', optional: [] as string[], isActive: true };

const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.7rem 0.85rem',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-bg)',
  color: 'inherit',
};
const cardStyle: React.CSSProperties = { padding: '1.35rem', borderRadius: '16px' };
const labelStyle: React.CSSProperties = { display: 'grid', gap: '.3rem', fontSize: '.82rem', fontWeight: 600 };

function usedVariables(body: string) {
  return Array.from(new Set(Array.from(body.matchAll(VARIABLE_RE), match => match[1])));
}

export default function ContractTemplatesPage() {
  const { showToast } = useToast();
  const editor = useRef<HTMLTextAreaElement>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState<number | null>(null);
  const [variables, setVariables] = useState<Variable[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selected, setSelected] = useState<Template | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [versions, setVersions] = useState<Template[]>([]);
  const [viewingVersion, setViewingVersion] = useState<Template | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [legal, setLegal] = useState({ legal_name: '', tax_id: '', address_line: '', postal_code: '', city: '', contact_name: '' });
  const [saving, setSaving] = useState(false);

  const organization = useMemo(() => organizations.find(row => row.id === organizationId) || null, [organizations, organizationId]);
  const variableLabels = useMemo(() => Object.fromEntries(variables.map(row => [row.key, row.label])), [variables]);
  const groups = useMemo(() => {
    const result: Record<string, Variable[]> = {};
    variables.forEach(row => { (result[row.group] ||= []).push(row); });
    return result;
  }, [variables]);
  const used = useMemo(() => usedVariables(form.body), [form.body]);
  const editing = creating || !!selected;

  useEffect(() => {
    Promise.all([api.workforce.organizations.list(), api.workforce.contractTemplates.variables()])
      .then(([rows, catalog]: [Organization[], Variable[]]) => {
        setOrganizations(rows);
        setVariables(catalog);
        setOrganizationId(current => current || rows[0]?.id || null);
      })
      .catch(error => showToast(error instanceof Error ? error.message : 'Nie udało się wczytać danych.', 'error'));
  }, [showToast]);

  useEffect(() => {
    if (!organization) return;
    setLegal({
      legal_name: organization.legal_name || '',
      tax_id: organization.tax_id || '',
      address_line: organization.address_line || '',
      postal_code: organization.postal_code || '',
      city: organization.city || '',
      contact_name: organization.contact_name || '',
    });
  }, [organization]);

  const loadTemplates = useCallback(async () => {
    if (!organizationId) return;
    try {
      setTemplates(await api.workforce.contractTemplates.list(organizationId));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać szablonów.', 'error');
    }
  }, [organizationId, showToast]);

  useEffect(() => { loadTemplates(); }, [loadTemplates]);

  const openTemplate = async (row: Template) => {
    setCreating(false);
    setSelected(row);
    setViewingVersion(null);
    setPreview(null);
    setForm({
      name: row.name,
      body: row.body_markdown,
      optional: Object.entries(row.variables_schema).filter(([, spec]) => spec.required === false).map(([key]) => key),
      isActive: row.is_active,
    });
    if (organizationId) {
      api.workforce.contractTemplates.versions(organizationId, row.id).then(setVersions).catch(() => setVersions([]));
    }
  };

  const startNew = () => {
    setSelected(null);
    setCreating(true);
    setVersions([]);
    setViewingVersion(null);
    setPreview(null);
    setForm({ ...EMPTY_FORM, body: '# Umowa\n\nzawarta w dniu {{today}} pomiędzy **{{organization.legal_name}}** a **{{performer.full_name}}**.\n' });
  };

  const insertVariable = (key: string) => {
    if (!key) return;
    const textarea = editor.current;
    const token = `{{${key}}}`;
    const start = textarea?.selectionStart ?? form.body.length;
    const end = textarea?.selectionEnd ?? form.body.length;
    const body = `${form.body.slice(0, start)}${token}${form.body.slice(end)}`;
    setForm(value => ({ ...value, body }));
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const schemaFromForm = () =>
    Object.fromEntries(form.optional.filter(key => used.includes(key)).map(key => [key, { label: variableLabels[key] || key, required: false }]));

  const runPreview = async () => {
    if (!organizationId) return;
    try {
      setPreview(await api.workforce.contractTemplates.preview(organizationId, { body_markdown: form.body, variables_schema: schemaFromForm() }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się przygotować podglądu.', 'error');
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!organizationId) return;
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), body_markdown: form.body, variables_schema: schemaFromForm(), is_active: form.isActive };
      const row: Template = creating
        ? await api.workforce.contractTemplates.create(organizationId, payload)
        : await api.workforce.contractTemplates.update(organizationId, (selected as Template).id, payload);
      showToast(!creating && selected && row.id !== selected.id ? `Zapisano jako wersję ${row.version} (poprzednia została użyta w umowach).` : 'Szablon zapisany.', 'success');
      await loadTemplates();
      await openTemplate(row);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się zapisać szablonu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveLegal = async (event: FormEvent) => {
    event.preventDefault();
    if (!organization) return;
    setSaving(true);
    try {
      const row = await api.workforce.organizations.update(organization.id, {
        name: organization.name,
        slug: organization.slug,
        ...Object.fromEntries(Object.entries(legal).map(([key, value]) => [key, value.trim() || null])),
      });
      setOrganizations(previous => previous.map(item => (item.id === row.id ? row : item)));
      showToast('Dane do umów zapisane.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się zapisać danych organizacji.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="container" style={{ paddingBottom: '5rem' }}>
      <header className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Szablony <span style={{ color: 'var(--primary-color)' }}>umów</span></h1>
          <p style={{ opacity: .65 }}>Treść umów z muzykami ze zmiennymi uzupełnianymi z angażu. Szkice startowe wymagają weryfikacji prawnej.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={startNew} disabled={!organizationId}>+ Nowy szablon</button>
      </header>

      {organizations.length > 1 && (
        <label style={{ ...labelStyle, maxWidth: '420px', marginBottom: '1.25rem' }}>
          Organizacja
          <select style={fieldStyle} value={organizationId || ''} onChange={event => { setOrganizationId(Number(event.target.value) || null); setSelected(null); setCreating(false); }}>
            {organizations.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
      )}

      {organization && (
        <details className="glass" style={{ ...cardStyle, marginBottom: '1.5rem' }} open={!organization.legal_name || !organization.tax_id}>
          <summary style={{ cursor: 'pointer', fontWeight: 800 }}>Dane organizacji do umów{organization.legal_name && organization.tax_id ? ' ✓' : ' – uzupełnij'}</summary>
          <form onSubmit={saveLegal} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '.75rem', marginTop: '1rem', alignItems: 'end' }}>
            <label style={labelStyle}>Pełna nazwa prawna<input style={fieldStyle} value={legal.legal_name} onChange={e => setLegal(v => ({ ...v, legal_name: e.target.value }))} /></label>
            <label style={labelStyle}>NIP<input style={fieldStyle} value={legal.tax_id} onChange={e => setLegal(v => ({ ...v, tax_id: e.target.value }))} /></label>
            <label style={labelStyle}>Ulica i numer<input style={fieldStyle} value={legal.address_line} onChange={e => setLegal(v => ({ ...v, address_line: e.target.value }))} /></label>
            <label style={labelStyle}>Kod pocztowy<input style={fieldStyle} placeholder="00-000" value={legal.postal_code} onChange={e => setLegal(v => ({ ...v, postal_code: e.target.value }))} /></label>
            <label style={labelStyle}>Miejscowość<input style={fieldStyle} value={legal.city} onChange={e => setLegal(v => ({ ...v, city: e.target.value }))} /></label>
            <label style={labelStyle}>Osoba reprezentująca<input style={fieldStyle} value={legal.contact_name} onChange={e => setLegal(v => ({ ...v, contact_name: e.target.value }))} /></label>
            <button disabled={saving} className="btn btn-primary">Zapisz dane</button>
          </form>
        </details>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        <section className="glass" style={cardStyle}>
          <h2 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Szablony organizacji</h2>
          <div style={{ display: 'grid', gap: '.6rem' }}>
            {templates.map(row => (
              <button key={row.id} type="button" onClick={() => openTemplate(row)} className="btn"
                style={{ display: 'block', textAlign: 'left', width: '100%', padding: '.8rem 1rem', background: selected?.family_id === row.family_id ? 'rgba(37, 99, 235,.12)' : 'rgba(0,0,0,.03)', border: selected?.family_id === row.family_id ? '1px solid var(--primary-color)' : '1px solid transparent', opacity: row.is_active ? 1 : .55 }}>
                <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{row.name}</strong>
                <span style={{ fontSize: '.76rem', opacity: .65 }}>
                  wersja {row.version} · {row.contracts_count} {row.contracts_count === 1 ? 'umowa' : 'umów'}{row.is_active ? '' : ' · nieaktywny'}{row.is_draft_seed ? ' · szkic startowy' : ''}
                </span>
              </button>
            ))}
            {templates.length === 0 && <p style={{ opacity: .6 }}>Brak szablonów.</p>}
          </div>
        </section>

        {editing ? (
          <section className="glass" style={{ ...cardStyle, gridColumn: 'span 2', minWidth: 0 }}>
            <form onSubmit={save} style={{ display: 'grid', gap: '.8rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'baseline' }}>
                <h2 style={{ fontSize: '1.1rem' }}>{creating ? 'Nowy szablon' : `Edycja · wersja ${selected?.version}`}</h2>
                {selected && selected.contracts_count > 0 && <span style={{ fontSize: '.78rem', opacity: .7 }}>Zmiana treści utworzy nową wersję – wygenerowane umowy się nie zmienią.</span>}
              </div>
              <input required minLength={2} maxLength={255} style={fieldStyle} placeholder="Nazwa szablonu" value={form.name} onChange={event => setForm(value => ({ ...value, name: event.target.value }))} />
              <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <select style={{ ...fieldStyle, width: 'auto', flex: '1 1 260px' }} value="" onChange={event => insertVariable(event.target.value)} aria-label="Wstaw zmienną">
                  <option value="">+ Wstaw zmienną w miejscu kursora…</option>
                  {Object.entries(groups).map(([group, rows]) => (
                    <optgroup key={group} label={group}>
                      {rows.map(row => <option key={row.key} value={row.key}>{row.label}{row.sensitive ? ' (dane poufne)' : ''}</option>)}
                    </optgroup>
                  ))}
                </select>
                <span style={{ fontSize: '.76rem', opacity: .6 }}>Markdown: # nagłówek, **pogrubienie**, *kursywa*, listy „- ” i „1.”</span>
              </div>
              <textarea ref={editor} required style={{ ...fieldStyle, minHeight: '360px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '.85rem', resize: 'vertical' }} value={form.body} onChange={event => setForm(value => ({ ...value, body: event.target.value }))} />
              {used.length > 0 && (
                <fieldset style={{ border: '1px solid var(--card-border)', borderRadius: '10px', padding: '.75rem 1rem' }}>
                  <legend style={{ fontSize: '.8rem', fontWeight: 700, padding: '0 .3rem' }}>Zmienne w treści – zaznacz te, które mogą zostać puste</legend>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '.35rem' }}>
                    {used.map(key => (
                      <label key={key} style={{ display: 'flex', gap: '.5rem', alignItems: 'center', fontSize: '.82rem', color: variableLabels[key] ? 'inherit' : 'var(--error)' }}>
                        <input type="checkbox" checked={form.optional.includes(key)} disabled={!variableLabels[key]}
                          onChange={event => setForm(value => ({ ...value, optional: event.target.checked ? [...value.optional, key] : value.optional.filter(item => item !== key) }))} />
                        {variableLabels[key] || `Nieznana zmienna: ${key}`}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center', fontSize: '.85rem' }}>
                <input type="checkbox" checked={form.isActive} onChange={event => setForm(value => ({ ...value, isActive: event.target.checked }))} />
                Aktywny (dostępny przy generowaniu umowy)
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={() => { setCreating(false); setSelected(null); setPreview(null); }}>Zamknij</button>
                <button type="button" className="btn btn-accent" onClick={runPreview}>Podgląd na przykładowych danych</button>
                <button disabled={saving} className="btn btn-primary">{saving ? 'Zapisywanie…' : 'Zapisz'}</button>
              </div>
            </form>

            {preview && (
              <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--card-border)', paddingTop: '1rem' }}>
                <h3 style={{ fontSize: '1rem', marginBottom: '.5rem' }}>Podgląd</h3>
                {preview.missing.length > 0 && (
                  <p style={{ fontSize: '.82rem', color: 'var(--warning)', marginBottom: '.5rem' }}>
                    Brak wartości: {preview.missing.map(key => variableLabels[key] || key).join(', ')}
                  </p>
                )}
                {/* HTML z silnika dokumentów: każdy tekst jest escapowany, znaczniki powstają tylko ze struktury. */}
                <div className="contract-preview" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '10px', padding: '1rem 1.25rem', fontSize: '.9rem', lineHeight: 1.55 }} dangerouslySetInnerHTML={{ __html: preview.body_html }} />
              </div>
            )}

            {versions.length > 1 && (
              <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--card-border)', paddingTop: '1rem' }}>
                <h3 style={{ fontSize: '1rem', marginBottom: '.5rem' }}>Wersje</h3>
                <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
                  {versions.map(row => (
                    <button key={row.id} type="button" className={viewingVersion?.id === row.id ? 'btn btn-primary' : 'btn'} style={{ fontSize: '.78rem' }} onClick={() => setViewingVersion(viewingVersion?.id === row.id ? null : row)}>
                      v{row.version}{row.is_current ? ' (aktualna)' : ''} · {formatDateTime(row.updated_at)} · {row.contracts_count} umów
                    </button>
                  ))}
                </div>
                {viewingVersion && (
                  <pre style={{ marginTop: '.75rem', whiteSpace: 'pre-wrap', fontSize: '.8rem', background: 'rgba(0,0,0,.04)', padding: '1rem', borderRadius: '10px', maxHeight: '320px', overflow: 'auto' }}>{viewingVersion.body_markdown}</pre>
                )}
              </div>
            )}
          </section>
        ) : (
          <section className="glass" style={{ ...cardStyle, textAlign: 'center', opacity: .75 }}>
            <p>Wybierz szablon z listy albo utwórz nowy.</p>
          </section>
        )}
      </div>
    </main>
  );
}
