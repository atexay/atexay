function Icon({ children, size = 20, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function Archive(props) {
  return <Icon {...props}><path d="M4 7h16" /><path d="M6 7v13h12V7" /><path d="M9 11h6" /><path d="M7 3h10l2 4H5l2-4Z" /></Icon>;
}

export function Bluetooth(props) {
  return <Icon {...props}><path d="m7 7 10 10-5 4V3l5 4L7 17" /></Icon>;
}

export function Box(props) {
  return <Icon {...props}><path d="m3 7 9-4 9 4-9 4-9-4Z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></Icon>;
}

export function CalendarDays(props) {
  return <Icon {...props}><path d="M8 2v4" /><path d="M16 2v4" /><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M3 10h18" /><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" /></Icon>;
}

export function CheckCircle2(props) {
  return <Icon {...props}><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></Icon>;
}

export function ChevronDown(props) {
  return <Icon {...props}><path d="m6 9 6 6 6-6" /></Icon>;
}

export function ClipboardList(props) {
  return <Icon {...props}><path d="M9 5h6" /><path d="M9 3h6v4H9z" /><path d="M5 5h2v16h10V5h2" /><path d="M9 12h.01M12 12h3M9 16h.01M12 16h3" /></Icon>;
}

export function Database(props) {
  return <Icon {...props}><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></Icon>;
}

export function Download(props) {
  return <Icon {...props}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></Icon>;
}

export function Gauge(props) {
  return <Icon {...props}><path d="M5 19a9 9 0 1 1 14 0" /><path d="m12 15 4-6" /><path d="M12 19h.01" /></Icon>;
}

export function Grid2X2(props) {
  return <Icon {...props}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></Icon>;
}

export function Home(props) {
  return <Icon {...props}><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10" /><path d="M9 21v-6h6v6" /></Icon>;
}

export function Keyboard(props) {
  return <Icon {...props}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 9h.01M11 9h.01M15 9h.01M19 9h.01M7 13h.01M11 13h.01M15 13h.01M8 17h8" /></Icon>;
}

export function Monitor(props) {
  return <Icon {...props}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></Icon>;
}

export function PackagePlus(props) {
  return <Icon {...props}><path d="m3 7 9-4 9 4-9 4-9-4Z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10M16 13v6M13 16h6" /></Icon>;
}

export function PackageSearch(props) {
  return <Icon {...props}><path d="m3 7 9-4 9 4-9 4-9-4Z" /><path d="M3 7v10l9 4 3-1.3" /><circle cx="17" cy="17" r="3" /><path d="m20 20 1 1" /></Icon>;
}

export function Save(props) {
  return <Icon {...props}><path d="M5 3h12l2 2v16H5z" /><path d="M8 3v6h8V3" /><path d="M8 21v-7h8v7" /></Icon>;
}

export function Search(props) {
  return <Icon {...props}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></Icon>;
}

export function Settings(props) {
  return <Icon {...props}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" /></Icon>;
}

export function SlidersHorizontal(props) {
  return <Icon {...props}><path d="M3 6h18M3 12h18M3 18h18" /><path d="M8 4v4M16 10v4M11 16v4" /></Icon>;
}

export function TriangleAlert(props) {
  return <Icon {...props}><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5M12 17h.01" /></Icon>;
}
