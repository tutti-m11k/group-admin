import Link from "next/link";

import { PRODUCT_NAME } from "@/core/site";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-md font-serif text-lg font-semibold tracking-tight text-ink">
      <svg aria-hidden="true" viewBox="0 0 32 32" className="size-8">
        <rect width="32" height="32" rx="8" className="fill-ink" />
        <path d="M8 11h16M8 15h16M8 19h16M8 23h16" stroke="currentColor" strokeWidth="1" className="text-white/35" />
        <circle cx="13" cy="21" r="2.6" className="fill-brass" />
        <path d="M15.4 21V9.5l5.6 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-brass" fill="none" />
      </svg>
      {PRODUCT_NAME}
    </Link>
  );
}
