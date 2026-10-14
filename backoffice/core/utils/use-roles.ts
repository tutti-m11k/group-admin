"use client";

import { useSession } from "next-auth/react";
import type { BackofficeRole } from "@/core/types";

// Odpowiada _require_roles(admin, "superadmin", "finance") w services/platform/router.py.
export const FINANCE_ROLES: BackofficeRole[] = ["SUPER_ADMIN", "FINANCE"];

export function useHasRole(roles: BackofficeRole[]): boolean {
  const { data } = useSession();
  return !!data?.user?.role && roles.includes(data.user.role);
}
