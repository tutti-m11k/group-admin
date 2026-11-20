import type { BulkEventsInput, CalendarEvent, EventTemplate, EventTemplateInput, InstitutionMe, Season, SeasonInput } from '@/types/calendar';
import type { EventProgram, EventRequirements, EventSheetRequirements, ProgramItemInput, SectionRequirementInput, SheetCellInput } from '@/types/programs';
import type { EventLineups, SeasonLineupOverview } from '@/types/lineups';

export const API_URL = '/api/backend';

export async function apiFetch(endpoint: string, options: RequestInit = {}) {
  const isFormData = options.body instanceof FormData;

  const headers: any = {
    ...(options.headers || {}),
  };

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err: any) {
    throw new Error('Błąd krytyczny komunikacji z serwerem. Skontaktuj się z supportem (serwer API nie odpowiada).');
  }

  if (!response.ok) {
    let errorData: any = {};
    try {
      const errorText = await response.text();
      errorData = errorText ? JSON.parse(errorText) : {};
    } catch {}

    if (Array.isArray(errorData.detail)) {
      const messages = errorData.detail.map((err: any) => `${err.loc.join('.')}: ${err.msg}`);
      throw new Error(messages.join('\n'));
    }
    // Silnik dokumentów zwraca {message, missing|invalid}; pełny detail zostaje w error.detail.
    if (errorData.detail && typeof errorData.detail === 'object') {
      const keys = errorData.detail.missing || errorData.detail.invalid || [];
      const error: Error & { detail?: any } = new Error(`${errorData.detail.message || 'Błąd walidacji'}${keys.length ? `: ${keys.join(', ')}` : ''}`);
      error.detail = errorData.detail;
      throw error;
    }
    throw new Error(errorData.detail || `Wystąpił nieoczekiwany błąd (Status ${response.status})`);
  }

  if (response.status === 204) {
    return null;
  }

  const responseText = await response.text();
  if (!responseText || !responseText.trim()) {
    return null;
  }

  try {
    return JSON.parse(responseText);
  } catch {
    return null;
  }

}

export const auth = {
  login: (data: any) => sessionFetch('login', data),
  logout: () => sessionFetch('logout', {}),
  getMe: () => apiFetch('/admin/me'),
  forgotPassword: (email: string) => sessionFetch('forgot-password', { email }),
  resetPassword: (data: any) => sessionFetch('reset-password', data),
};

async function sessionFetch(action: string, body: unknown) {
  const response = await fetch(`/api/session/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail || `Błąd sesji (${response.status})`);
  return payload;
}

export const api = {
  facilities: {
    list: () => apiFetch('/admin/facilities'),
    get: (id: number) => apiFetch(`/admin/facilities/${id}`),
    add: (data: any) => apiFetch('/admin/add-facility', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) => apiFetch(`/admin/facilities/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => apiFetch(`/admin/facilities/${id}`, { method: 'DELETE' }),
    sendMail: (id: number, data: { subject: string, message: string, attachments?: File[] }) => {
      const fd = new FormData();
      fd.append('subject', data.subject);
      fd.append('message', data.message);
      if (data.attachments) {
        data.attachments.forEach(file => fd.append('attachments', file));
      }
      return apiFetch(`/admin/mailing/facilities/${id}`, { method: 'POST', body: fd });
    },
    sendMailToAll: (data: { subject: string, message: string, attachments?: File[] }) => {
      const fd = new FormData();
      fd.append('subject', data.subject);
      fd.append('message', data.message);
      if (data.attachments) {
        data.attachments.forEach(file => fd.append('attachments', file));
      }
      return apiFetch('/admin/mailing/facilities/all', { method: 'POST', body: fd });
    },
    listNotes: (facilityId: number) => apiFetch(`/admin/facilities/${facilityId}/notes`),
    listRecentNotes: (limit: number = 10) => apiFetch(`/admin/facilities-notes/recent?limit=${limit}`),
    addNote: (facilityId: number, content: string) => apiFetch(`/admin/facilities/${facilityId}/notes`, { method: 'POST', body: JSON.stringify({ content }) }),

  },
  calendar: {
    list: () => apiFetch('/admin/events'),
    add: (data: any) => apiFetch('/admin/add-event', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) => apiFetch(`/admin/events/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => apiFetch(`/admin/events/${id}`, { method: 'DELETE' }),
    bulkGenerate: (data: any) => apiFetch('/admin/events/bulk-generate', { method: 'POST', body: JSON.stringify(data) }),
    bulkAdd: (data: BulkEventsInput) => apiFetch('/admin/events/bulk', { method: 'POST', body: JSON.stringify(data) }) as Promise<CalendarEvent[]>,
    importEvents: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return apiFetch('/admin/events/import', { method: 'POST', body: fd });
    },
  },
  seasons: {
    list: (organizationId?: number) => apiFetch(`/admin/seasons${organizationId ? `?organization_id=${organizationId}` : ''}`) as Promise<Season[]>,
    get: (id: number) => apiFetch(`/admin/seasons/${id}`) as Promise<Season>,
    add: (data: SeasonInput) => apiFetch('/admin/seasons', { method: 'POST', body: JSON.stringify(data) }) as Promise<Season>,
    update: (id: number, data: Partial<SeasonInput>) => apiFetch(`/admin/seasons/${id}`, { method: 'PATCH', body: JSON.stringify(data) }) as Promise<Season>,
    publish: (id: number) => apiFetch(`/admin/seasons/${id}/publish`, { method: 'POST' }) as Promise<Season>,
  },
  institution: {
    me: (organizationId: number) => apiFetch(`/admin/institution/organizations/${organizationId}/me`) as Promise<InstitutionMe>,
  },
  programs: {
    get: (eventId: number) => apiFetch(`/admin/events/${eventId}/program`) as Promise<EventProgram>,
    save: (eventId: number, items: ProgramItemInput[]) => apiFetch(`/admin/events/${eventId}/program`, { method: 'PUT', body: JSON.stringify({ items }) }) as Promise<EventProgram>,
    requirements: (eventId: number) => apiFetch(`/admin/events/${eventId}/requirements`) as Promise<EventRequirements>,
    saveRequirements: (eventId: number, items: SectionRequirementInput[]) => apiFetch(`/admin/events/${eventId}/requirements`, { method: 'PUT', body: JSON.stringify({ items }) }) as Promise<EventRequirements>,
    sheet: (eventId: number) => apiFetch(`/admin/events/${eventId}/sheet-requirements`) as Promise<EventSheetRequirements>,
    saveSheet: (eventId: number, items: SheetCellInput[]) => apiFetch(`/admin/events/${eventId}/sheet-requirements`, { method: 'PUT', body: JSON.stringify({ items }) }) as Promise<EventSheetRequirements>,
    uploadSheet: (eventId: number, data: { file: File; title: string; sectionId: number; programItemId: number }) => {
      const fd = new FormData();
      fd.append('file', data.file);
      fd.append('title', data.title);
      fd.append('material_type', 'part');
      fd.append('section_id', String(data.sectionId));
      fd.append('program_item_id', String(data.programItemId));
      return apiFetch(`/admin/workforce/events/${eventId}/materials`, { method: 'POST', body: fd });
    },
  },
  lineups: {
    event: (eventId: number) => apiFetch(`/admin/lineups/events/${eventId}`) as Promise<EventLineups>,
    saveMembers: (eventId: number, sectionId: number, staffIds: number[]) => apiFetch(`/admin/lineups/events/${eventId}/sections/${sectionId}`, { method: 'PUT', body: JSON.stringify({ staff_ids: staffIds }) }) as Promise<EventLineups>,
    transition: (eventId: number, sectionId: number, action: 'submit' | 'approve' | 'publish') => apiFetch(`/admin/lineups/events/${eventId}/sections/${sectionId}/${action}`, { method: 'POST' }) as Promise<EventLineups>,
    returnForChanges: (eventId: number, sectionId: number, note: string) => apiFetch(`/admin/lineups/events/${eventId}/sections/${sectionId}/return`, { method: 'POST', body: JSON.stringify({ note }) }) as Promise<EventLineups>,
    seasonOverview: (seasonId: number) => apiFetch(`/admin/lineups/seasons/${seasonId}/overview`) as Promise<SeasonLineupOverview>,
  },
  eventTemplates: {
    list: (includeInactive = true) => apiFetch(`/admin/event-templates?include_inactive=${includeInactive}`) as Promise<EventTemplate[]>,
    get: (id: number) => apiFetch(`/admin/event-templates/${id}`) as Promise<EventTemplate>,
    add: (data: EventTemplateInput) => apiFetch('/admin/event-templates', { method: 'POST', body: JSON.stringify(data) }) as Promise<EventTemplate>,
    update: (id: number, data: Partial<EventTemplateInput>) => apiFetch(`/admin/event-templates/${id}`, { method: 'PUT', body: JSON.stringify(data) }) as Promise<EventTemplate>,
    delete: (id: number) => apiFetch(`/admin/event-templates/${id}`, { method: 'DELETE' }),
  },

  workers: {
    list: () => apiFetch('/admin/workers'),
    add: (data: any) => apiFetch('/admin/add-worker', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) => apiFetch(`/admin/workers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => apiFetch(`/admin/workers/${id}`, { method: 'DELETE' }),
    remindPassword: (email: string) => auth.forgotPassword(email), // Wykorzystujemy ten sam flow co login
    sendMail: (id: number, data: { subject: string, message: string, attachments?: File[] }) => {
      const fd = new FormData();
      fd.append('subject', data.subject);
      fd.append('message', data.message);
      if (data.attachments) {
        data.attachments.forEach(file => fd.append('attachments', file));
      }
      return apiFetch(`/admin/mailing/workers/${id}`, { method: 'POST', body: fd });
    },
    sendMailToAll: (data: { subject: string, message: string, attachments?: File[] }) => {
      const fd = new FormData();
      fd.append('subject', data.subject);
      fd.append('message', data.message);
      if (data.attachments) {
        data.attachments.forEach(file => fd.append('attachments', file));
      }
      return apiFetch('/admin/mailing/workers/all', { method: 'POST', body: fd });
    },
  },
  materials: {
    list: (params: { q?: string; type?: string; page?: number; page_size?: number; path?: string } = {}) => {
      const query = new URLSearchParams();
      if (params.q) query.append('q', params.q);
      if (params.type) query.append('type', params.type);
      if (params.page) query.append('page', params.page.toString());
      if (params.page_size) query.append('page_size', params.page_size.toString());
      // `path` is always sent (even "") by the folder-aware admin UI, which switches
      // the backend into folder-browsing mode. Omitting it keeps the original flat listing.
      query.append('path', params.path ?? '');
      return apiFetch(`/admin/materials?${query.toString()}`);
    },
    delete: (filepath: string) => {
      const encodedPath = filepath.split('/').map(segment => encodeURIComponent(segment)).join('/');
      return apiFetch(`/admin/materials/${encodedPath}`, { method: 'DELETE' });
    },
    rename: (filepath: string, newName: string) => {
      const encodedPath = filepath.split('/').map(segment => encodeURIComponent(segment)).join('/');
      return apiFetch(`/admin/materials/${encodedPath}`, {
        method: 'PATCH',
        body: JSON.stringify({ new_name: newName })
      });
    },
    move: (filepath: string, folder: string) => {
      return apiFetch('/admin/materials/move', {
        method: 'POST',
        body: JSON.stringify({ filepath, folder })
      });
    },
    download: async (filepath: string) => {
      const encodedPath = filepath.split('/').map(segment => encodeURIComponent(segment)).join('/');
      const response = await fetch(`${API_URL}/admin/materials/${encodedPath}`);
      if (!response.ok) throw new Error('Błąd pobierania pliku');
      return response.blob();
    },
    upload: (file: File, folder: string = '') => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder);
      return apiFetch('/admin/materials/upload', { method: 'POST', body: fd });
    },
    createFolder: (parent: string, name: string) => {
      return apiFetch('/admin/materials/folders', {
        method: 'POST',
        body: JSON.stringify({ parent, name })
      });
    },
    deleteFolder: (folderPath: string) => {
      const encodedPath = folderPath.split('/').map(segment => encodeURIComponent(segment)).join('/');
      return apiFetch(`/admin/materials/folders/${encodedPath}`, { method: 'DELETE' });
    }
  },
  billing: {
    listFacilities: () => apiFetch('/admin/billing/facilities'),
    overview: () => apiFetch('/admin/billing/reports/overview'),
    listInstallments: (facilityId: number) => apiFetch(`/admin/billing/facilities/${facilityId}/installments`),
    addInstallment: (facilityId: number, data: { amount: number; due_date: string; note?: string }) =>
      apiFetch(`/admin/billing/facilities/${facilityId}/installments`, { method: 'POST', body: JSON.stringify(data) }),
    updateInstallment: (id: number, data: { amount: number; due_date: string; note?: string }) =>
      apiFetch(`/admin/billing/installments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    setPaid: (id: number, paid: boolean) =>
      apiFetch(`/admin/billing/installments/${id}/paid`, { method: 'PATCH', body: JSON.stringify({ paid }) }),
    deleteInstallment: (id: number) => apiFetch(`/admin/billing/installments/${id}`, { method: 'DELETE' }),
    generateSchedule: (facilityId: number, data: { installments_count: number; first_due_date: string }) =>
      apiFetch(`/admin/billing/facilities/${facilityId}/generate-schedule`, { method: 'POST', body: JSON.stringify(data) }),
    listDocuments: (facilityId: number) => apiFetch(`/admin/billing/facilities/${facilityId}/documents`),
    uploadDocument: (facilityId: number, file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return apiFetch(`/admin/billing/facilities/${facilityId}/documents`, { method: 'POST', body: fd });
    },
    downloadDocument: async (documentId: number) => {
      const response = await fetch(`${API_URL}/admin/billing/documents/${documentId}/download`);
      if (!response.ok) throw new Error('Błąd pobierania dokumentu');
      return response.blob();
    },
    deleteDocument: (documentId: number) => apiFetch(`/admin/billing/documents/${documentId}`, { method: 'DELETE' }),
  },
  workforce: {
    organizations: {
      list: () => apiFetch('/admin/workforce/organizations'),
      create: (data: any) => apiFetch('/admin/workforce/organizations', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: number, data: any) => apiFetch(`/admin/workforce/organizations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      members: (id: number) => apiFetch(`/admin/workforce/organizations/${id}/members`),
      addMember: (id: number, data: any) => apiFetch(`/admin/workforce/organizations/${id}/members`, { method: 'POST', body: JSON.stringify(data) }),
      onboarding: (id: number) => apiFetch(`/admin/workforce/organizations/${id}/onboarding`),
    },
    contractTemplates: {
      variables: () => apiFetch('/admin/workforce/contract-templates/variables'),
      list: (organizationId: number) => apiFetch(`/admin/workforce/organizations/${organizationId}/contract-templates`),
      versions: (organizationId: number, templateId: number) => apiFetch(`/admin/workforce/organizations/${organizationId}/contract-templates/${templateId}/versions`),
      create: (organizationId: number, data: any) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/contract-templates`, { method: 'POST', body: JSON.stringify(data) }),
      update: (organizationId: number, templateId: number, data: any) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/contract-templates/${templateId}`, { method: 'PUT', body: JSON.stringify(data) }),
      preview: (organizationId: number, data: { body_markdown: string; variables_schema?: any; engagement_id?: number | null }) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/contract-templates/preview`, { method: 'POST', body: JSON.stringify(data) }),
    },
    support: {
      list: (organizationId: number, status?: string) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/support-tickets${status ? `?status=${encodeURIComponent(status)}` : ''}`),
      get: (organizationId: number, ticketId: number) => apiFetch(`/admin/workforce/organizations/${organizationId}/support-tickets/${ticketId}`),
      create: (organizationId: number, data: { subject: string; message: string; category?: string }) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/support-tickets`, { method: 'POST', body: JSON.stringify(data) }),
      reply: (organizationId: number, ticketId: number, message: string) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/support-tickets/${ticketId}/messages`, { method: 'POST', body: JSON.stringify({ message }) }),
    },
    invitations: {
      list: (organizationId: number, status?: string) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/invitations${status ? `?status=${encodeURIComponent(status)}` : ''}`),
      create: (organizationId: number, data: { email?: string; performer_user_id?: number; role?: 'member' | 'section_leader'; message?: string }) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/invitations`, { method: 'POST', body: JSON.stringify(data) }),
      revoke: (organizationId: number, invitationId: number) =>
        apiFetch(`/admin/workforce/organizations/${organizationId}/invitations/${invitationId}/revoke`, { method: 'POST' }),
    },
    performers: {
      search: (params: { instrument?: string; city?: string; performer_type?: string; max_rate?: number; available_from?: string; available_to?: string } = {}) => {
        const query = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== '') query.set(key, String(value));
        });
        return apiFetch(`/admin/workforce/performers${query.size ? `?${query.toString()}` : ''}`);
      },
      get: (id: number) => apiFetch(`/admin/workforce/performers/${id}`),
    },
    positions: {
      list: (eventId: number) => apiFetch(`/admin/workforce/events/${eventId}/positions`),
      create: (eventId: number, data: any) => apiFetch(`/admin/workforce/events/${eventId}/positions`, { method: 'POST', body: JSON.stringify(data) }),
      update: (id: number, data: any) => apiFetch(`/admin/workforce/positions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: number) => apiFetch(`/admin/workforce/positions/${id}`, { method: 'DELETE' }),
    },
    engagements: {
      listForEvent: (eventId: number) => apiFetch(`/admin/workforce/events/${eventId}/engagements`),
      create: (positionId: number, data: any) => apiFetch(`/admin/workforce/positions/${positionId}/engagements`, { method: 'POST', body: JSON.stringify(data) }),
      cancel: (id: number) => apiFetch(`/admin/workforce/engagements/${id}/cancel`, { method: 'POST' }),
      billingProfile: (id: number) => apiFetch(`/admin/workforce/engagements/${id}/billing-profile`),
    },
    dayPlan: {
      list: (eventId: number) => apiFetch(`/admin/workforce/events/${eventId}/day-plan`),
      create: (eventId: number, data: any) => apiFetch(`/admin/workforce/events/${eventId}/day-plan`, { method: 'POST', body: JSON.stringify(data) }),
      delete: (id: number) => apiFetch(`/admin/workforce/day-plan/${id}`, { method: 'DELETE' }),
    },
    contracts: {
      generate: (engagementId: number, options: { content?: string; templateId?: number | null } = {}) =>
        apiFetch(`/admin/workforce/engagements/${engagementId}/contract`, {
          method: 'POST',
          body: JSON.stringify(options.templateId ? { template_id: options.templateId } : { content: options.content || null }),
        }),
      send: (contractId: number) => apiFetch(`/admin/workforce/contracts/${contractId}/send`, { method: 'POST' }),
    },
    materials: {
      list: (params: { eventId?: number; section?: string; materialType?: string } = {}) => {
        const query = new URLSearchParams();
        if (params.eventId) query.set('event_id', String(params.eventId));
        if (params.section) query.set('target_section', params.section);
        if (params.materialType) query.set('material_type', params.materialType);
        return apiFetch(`/admin/workforce/materials${query.size ? `?${query.toString()}` : ''}`);
      },
      assign: (data: any) => apiFetch('/admin/workforce/materials', { method: 'POST', body: JSON.stringify(data) }),
      upload: (eventId: number, data: { file: File; title: string; materialType: 'score' | 'part' | 'other'; targetSection?: string | null }) => {
        const fd = new FormData();
        fd.append('file', data.file);
        fd.append('title', data.title);
        fd.append('material_type', data.materialType);
        if (data.targetSection) fd.append('target_section', data.targetSection);
        return apiFetch(`/admin/workforce/events/${eventId}/materials`, { method: 'POST', body: fd });
      },
      download: async (id: number) => {
        const response = await fetch(`${API_URL}/admin/workforce/materials/${id}/file`);
        if (!response.ok) throw new Error('Nie udało się pobrać pliku materiału');
        return response.blob();
      },
      delete: (id: number) => apiFetch(`/admin/workforce/materials/${id}`, { method: 'DELETE' }),
    },
    hotels: {
      list: (eventId: number) => apiFetch(`/admin/workforce/events/${eventId}/hotels`),
      create: (eventId: number, data: any) => apiFetch(`/admin/workforce/events/${eventId}/hotels`, { method: 'POST', body: JSON.stringify(data) }),
      update: (hotelId: number, data: any) => apiFetch(`/admin/workforce/hotels/${hotelId}`, { method: 'PATCH', body: JSON.stringify(data) }),
    },
    perDiem: {
      calculate: (data: any) => apiFetch('/admin/workforce/tours/per-diem-estimate', { method: 'POST', body: JSON.stringify(data) }),
    },
    audit: (organizationId?: number) => apiFetch(`/admin/workforce/audit${organizationId ? `?organization_id=${organizationId}` : ''}`),
  },

};

