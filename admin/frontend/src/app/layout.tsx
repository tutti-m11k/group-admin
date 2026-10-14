import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "GroupAdmin — Panel administracyjny",
    template: "%s | GroupAdmin",
  },
  description: "Panel zarządzania trasami koncertowymi, obsadą orkiestry, logistyką i hotelami GroupAdmin.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
