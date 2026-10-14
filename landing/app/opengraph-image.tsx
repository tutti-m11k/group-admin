import { ImageResponse } from "next/og";

import { PRODUCT_NAME, TRIAL_DAYS } from "@/core/site";

export const alt = `${PRODUCT_NAME} – obsada, angaże, umowy i nuty dla organizacji muzycznych`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const staff = [0, 1, 2, 3, 4];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#1f2440",
          color: "white",
          position: "relative",
        }}
      >
        {staff.map((line) => (
          <div
            key={line}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 190 + line * 18,
              height: 2,
              background: "rgba(255,255,255,0.08)",
            }}
          />
        ))}
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: "#d4a24c" }} />
          {PRODUCT_NAME}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, maxWidth: 980 }}>
            Obsada, angaże, umowy i nuty w jednym miejscu
          </div>
          <div style={{ fontSize: 30, color: "rgba(255,255,255,0.75)" }}>
            {`Dla filharmonii, orkiestr, teatrów, zespołów i agencji · ${TRIAL_DAYS} dni za darmo`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
