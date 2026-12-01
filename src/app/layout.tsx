import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReturnDesk | Returns workspace",
  description: "A clear, reliable workspace for managing customer returns.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
