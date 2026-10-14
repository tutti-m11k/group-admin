const defaultApiUrl = process.env.NODE_ENV === "production" ? "http://backend:8000/api" : "http://127.0.0.1:8000/api";
const SERVER_API_URL = process.env.API_URL || defaultApiUrl;

const getBaseUrl = () => {
    if (typeof window === "undefined") return SERVER_API_URL;
    // Always relative — a NEXT_PUBLIC_API_URL here would get baked into the client bundle
    // at Docker build time and couldn't vary per deployment (QA vs. prod). next.config.ts's
    // rewrites() proxies this server-side in local dev; in QA/prod the vhost's nginx routes
    // /api/ straight to the backend before it ever reaches this app.
    return "/api";
};

export async function fetchAPI(endpoint: string, options: RequestInit = {}) {
    const url = `${getBaseUrl()}${endpoint}`;

    let autoAuthHeaders: Record<string, string> = {};
    const inputHeaders = (options.headers as Record<string, string>) || {};
    if (!inputHeaders["Authorization"] && !inputHeaders["authorization"]) {
        try {
            const { getAuthHeaders } = await import("./auth-helper");
            autoAuthHeaders = (await getAuthHeaders()) as Record<string, string>;
        } catch {
            /* not in auth context or fetch failed */
        }
    }

    const headers: Record<string, string> = {
        ...autoAuthHeaders,
        ...inputHeaders,
    };

    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    try {
        const res = await fetch(url, { ...options, headers });

        if (!res.ok) {
            let errorData: any = {};
            const rawBody = await res.text().catch(() => "");
            try {
                if (rawBody) errorData = JSON.parse(rawBody);
            } catch {
                console.warn(`Could not parse error response as JSON: ${rawBody}`);
            }

            console.error(`API Error ${res.status} at ${url}`, errorData);

            if (res.status === 401 && typeof window !== "undefined") {
                const [{ signOut }, { invalidateClientSessionCache }] = await Promise.all([
                    import("next-auth/react"),
                    import("./auth-helper"),
                ]);
                invalidateClientSessionCache();
                signOut({ callbackUrl: "/login" });
            }

            let detailMsg: string | undefined;
            if (Array.isArray(errorData.detail) && errorData.detail.length > 0) {
                detailMsg = errorData.detail
                    .map((e: any) => {
                        const field = Array.isArray(e?.loc) ? e.loc.filter((p: any) => p !== "body").join(".") : null;
                        return field ? `${field}: ${e?.msg}` : e?.msg;
                    })
                    .filter(Boolean)
                    .join("; ");
            } else if (typeof errorData.detail === "object" && errorData.detail !== null) {
                detailMsg = errorData.detail.message;
            } else {
                detailMsg = errorData.detail;
            }
            const errorMsg = detailMsg || errorData.message || (typeof errorData === "string" ? errorData : null) || `Błąd serwera (${res.status})`;
            const error = new Error(errorMsg);
            (error as any).status = res.status;
            (error as any).data = errorData;
            throw error;
        }

        if (res.status === 204) return {};
        return res.json();
    } catch (error) {
        console.error(`Fetch error at ${url}:`, error);
        throw error;
    }
}
