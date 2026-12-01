import { jsx as _jsx } from "react/jsx-runtime";
import "./globals.css";
export const metadata = {
  title: "ReturnDesk | Returns workspace",
  description: "A clear, reliable workspace for managing customer returns.",
};
export default function RootLayout({ children }) {
  return (_jsx("html", { lang: "en", children: _jsx("body", { children: children }) }));
}
