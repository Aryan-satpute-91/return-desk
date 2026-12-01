import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
const paths = {
  inbox: _jsxs(_Fragment, { children: [_jsx("path", { d: "M4 4h16v12h-4l-2 3h-4l-2-3H4z" }), _jsx("path", { d: "M4 12h4l2 3h4l2-3h4" })] }),
  search: _jsxs(_Fragment, { children: [_jsx("circle", { cx: "10.8", cy: "10.8", r: "6.8" }), _jsx("path", { d: "m16 16 4 4" })] }),
  plus: _jsx(_Fragment, { children: _jsx("path", { d: "M12 5v14M5 12h14" }) }),
  arrow: _jsx(_Fragment, { children: _jsx("path", { d: "M5 12h14M13 6l6 6-6 6" }) }),
  clock: _jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "9" }), _jsx("path", { d: "M12 7v5l3 2" })] }),
  check: _jsx("path", { d: "m5 12 4 4L19 6" }),
  box: _jsxs(_Fragment, { children: [_jsx("path", { d: "m12 3 8 4.5v9L12 21l-8-4.5v-9z" }), _jsx("path", { d: "m4.5 7.7 7.5 4.2 7.5-4.2M12 12v9" })] }),
  mail: _jsxs(_Fragment, { children: [_jsx("rect", { x: "3.5", y: "5", width: "17", height: "14", rx: "2" }), _jsx("path", { d: "m4.5 7 7.5 5.5L19.5 7" })] }),
  phone: _jsx("path", { d: "M7 3.5h3l1.3 4-2 1.7a14 14 0 0 0 5.5 5.5l1.7-2 4 1.3v3a2 2 0 0 1-2.2 2A16.7 16.7 0 0 1 5 5.7 2 2 0 0 1 7 3.5Z" }),
  note: _jsxs(_Fragment, { children: [_jsx("path", { d: "M6 3.5h9l4 4V20H6z" }), _jsx("path", { d: "M14.5 3.5V8H19M9 12h7M9 15.5h7" })] }),
  close: _jsx(_Fragment, { children: _jsx("path", { d: "m6 6 12 12M18 6 6 18" }) }),
  chevron: _jsx("path", { d: "m9 18 6-6-6-6" }),
  sort: _jsx(_Fragment, { children: _jsx("path", { d: "M8 5v14M5 8l3-3 3 3M16 19V5m-3 11 3 3 3-3" }) }),
  user: _jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "8", r: "3.5" }), _jsx("path", { d: "M4.5 20a7.5 7.5 0 0 1 15 0" })] }),
  filter: _jsx(_Fragment, { children: _jsx("path", { d: "M4 6h16M7 12h10m-7 6h4" }) }),
};
export function Icon({ name, size = 18, className }) {
  return (_jsx("svg", { "aria-hidden": "true", className: className, width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", children: paths[name] }));
}
