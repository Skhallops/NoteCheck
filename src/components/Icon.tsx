import type { SVGProps } from "react";

export type IconName =
  | "home"
  | "calendar"
  | "settings"
  | "search"
  | "plus"
  | "grid"
  | "list"
  | "star"
  | "star-filled"
  | "close"
  | "chevron-left"
  | "chevron-right"
  | "chevron-down"
  | "check"
  | "trash"
  | "copy"
  | "note"
  | "checklist"
  | "edit"
  | "download"
  | "upload"
  | "share"
  | "archive"
  | "select"
  | "bold"
  | "italic"
  | "heading"
  | "quote"
  | "code"
  | "link"
  | "divider"
  | "code-block";

interface Props extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
}

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

export default function Icon({ name, size = 20, ...props }: Props) {
  const svg = { ...base, width: size, height: size, ...props };

  switch (name) {
    case "home":
      return (
        <svg {...svg}>
          <path d="M3 10.6 12 3l9 7.6" />
          <path d="M5.5 9.5V21h13V9.5" />
          <path d="M9.5 21v-6h5v6" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...svg}>
          <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
          <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
        </svg>
      );
    case "settings":
      return (
        <svg {...svg}>
          <path d="M3 6h11M18 6h3M3 12h5M12 12h9M3 18h9M16 18h5" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="14" cy="18" r="2" />
        </svg>
      );
    case "search":
      return (
        <svg {...svg}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case "plus":
      return (
        <svg {...svg}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "grid":
      return (
        <svg {...svg}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "list":
      return (
        <svg {...svg}>
          <path d="M8 6h13M8 12h13M8 18h13" />
          <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" strokeWidth={2.4} />
        </svg>
      );
    case "star":
      return (
        <svg {...svg}>
          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
        </svg>
      );
    case "star-filled":
      return (
        <svg {...svg} fill="currentColor" stroke="none">
          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
        </svg>
      );
    case "close":
      return (
        <svg {...svg}>
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      );
    case "chevron-left":
      return (
        <svg {...svg}>
          <path d="m15 5-7 7 7 7" />
        </svg>
      );
    case "chevron-right":
      return (
        <svg {...svg}>
          <path d="m9 5 7 7-7 7" />
        </svg>
      );
    case "chevron-down":
      return (
        <svg {...svg}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case "check":
      return (
        <svg {...svg}>
          <path d="m4.5 12.5 5 5 10-11" />
        </svg>
      );
    case "trash":
      return (
        <svg {...svg}>
          <path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 13h9.4l.8-13M10 11v6M14 11v6" />
        </svg>
      );
    case "copy":
      return (
        <svg {...svg}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case "note":
      return (
        <svg {...svg}>
          <path d="M7 3.75h6.2L18.25 8.8V20.25H7A2.25 2.25 0 0 1 4.75 18V6A2.25 2.25 0 0 1 7 3.75Z" />
          <path d="M13 3.75V8.8h5.25M8.5 12h6M8.5 15.5h6" />
        </svg>
      );
    case "checklist":
      return (
        <svg {...svg}>
          <rect x="4" y="4" width="16" height="16" rx="2.2" />
          <path d="m8 9 1.2 1.2L11.8 7.6M8 14l1.2 1.2 2.6-2.6M14 9.2h2.5M14 14.2h2.5" />
        </svg>
      );
    case "edit":
      return (
        <svg {...svg}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      );
    case "download":
      return (
        <svg {...svg}>
          <path d="M12 3v11" />
          <path d="m7 10 5 5 5-5" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      );
    case "upload":
      return (
        <svg {...svg}>
          <path d="M12 17V6" />
          <path d="m7 11 5-5 5 5" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      );
    case "share":
      return (
        <svg {...svg}>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
        </svg>
      );
    case "archive":
      return (
        <svg {...svg}>
          <path d="M4 7.5h16V20H4z" />
          <path d="M3 4.5h18v3H3zM9.5 11.5h5" />
        </svg>
      );
    case "select":
      return (
        <svg {...svg}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="m8 12 2.5 2.5L16 9" />
        </svg>
      );
    case "bold":
      return (
        <svg {...svg}>
          <path d="M7 4h6a4 4 0 0 1 0 8H7zM7 12h7a4 4 0 0 1 0 8H7z" />
        </svg>
      );
    case "italic":
      return (
        <svg {...svg}>
          <path d="M14 4h5M5 20h5M14.5 4 9.5 20" />
        </svg>
      );
    case "heading":
      return (
        <svg {...svg}>
          <path d="M6 4v16M18 4v16M6 12h12" />
        </svg>
      );
    case "quote":
      return (
        <svg {...svg}>
          <path d="M4 7h6v5a4 4 0 0 1-4 4M14 7h6v5a4 4 0 0 1-4 4" />
        </svg>
      );
    case "code":
      return (
        <svg {...svg}>
          <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />
        </svg>
      );
    case "link":
      return (
        <svg {...svg}>
          <path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.6 6.2" />
          <path d="M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.2-1.2" />
        </svg>
      );
    case "divider":
      return (
        <svg {...svg}>
          <path d="M4 12h16" />
          <path d="M8 7h8M8 17h8" strokeDasharray="2 3" />
        </svg>
      );
    case "code-block":
      return (
        <svg {...svg}>
          <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
          <path d="m9.5 10-2 2 2 2M14.5 10l2 2-2 2" />
        </svg>
      );
    default:
      return null;
  }
}
