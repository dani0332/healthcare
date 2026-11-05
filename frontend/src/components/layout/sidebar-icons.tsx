/**
 * The sidebar menu's icons.
 *
 * These were eighteen separate SVG files, each exported at whatever size it happened to be
 * drawn at -- 13x15 for one, 23x22 for another -- with their own stroke weights and some of
 * them filled rather than stroked. Set side by side down a menu they did not read as one
 * family: each sat at a different optical weight and none lined up with the next.
 *
 * Several did not mean their label either. Documents was a map pin.
 *
 * Drawn here instead, all on a 24x24 box at the same 1.8 stroke, so the set is consistent by
 * construction and `currentColor` carries the active state without a `filter` chain
 * approximating the brand green.
 */

type IconProps = { className?: string };

function Svg({ className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      className={className ?? 'h-[21px] w-[21px]'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Four panels. */
export function DashboardIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </Svg>
  );
}

/** A person inside a card: the record, not the person. */
export function CareProfilesIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <circle cx="9.5" cy="10.5" r="2.2" />
      <path d="M6 16.2c.5-1.7 1.8-2.6 3.5-2.6s3 .9 3.5 2.6" />
      <path d="M15.5 10h3.2M15.5 13.5h3.2" />
    </Svg>
  );
}

/** A heart held in a hand. */
export function DailyCareIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 9.6 11 8.5a2.3 2.3 0 0 0-3.3 3.2L12 16l4.3-4.3A2.3 2.3 0 0 0 13 8.5l-1 1.1Z" />
      <path d="M4 17.5c1.4 2 3.4 3 6 3h4c2.6 0 4.6-1 6-3" />
    </Svg>
  );
}

/** A pulse trace. */
export function HealthVitalsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 12h3.5l2-4.5 3 9 2.5-6 1.6 3h5.4" />
    </Svg>
  );
}

/** A capsule. */
export function MedicationsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2.6" y="8.4" width="18.8" height="7.2" rx="3.6" transform="rotate(-45 12 12)" />
      <path d="M9.2 9.2l5.6 5.6" />
    </Svg>
  );
}

/** A calendar. */
export function AppointmentsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </Svg>
  );
}

/** A ticked list. */
export function CareTasksIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7.5l1.6 1.6L8.6 6" />
      <path d="M4 16l1.6 1.6L8.6 14.5" />
      <path d="M11.5 8h8.5M11.5 16.5h8.5" />
    </Svg>
  );
}

/** A clipboard with a line on it. */
export function SymptomsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 4.5h6a1 1 0 0 1 1 1v1H8v-1a1 1 0 0 1 1-1Z" />
      <path d="M16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2" />
      <path d="M8 12h5M8 15.5h8" />
    </Svg>
  );
}

/** Two people. */
export function CaregiversIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c.6-3.1 2.4-4.7 5.5-4.7s4.9 1.6 5.5 4.7" />
      <circle cx="17.5" cy="10" r="2.3" />
      <path d="M15.6 15.4c2.6.3 4.1 1.6 4.9 3.6" />
    </Svg>
  );
}

/** People around a circle. */
export function CareCircleIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="8.3" r="1.7" />
      <circle cx="8.6" cy="14.6" r="1.7" />
      <circle cx="15.4" cy="14.6" r="1.7" />
    </Svg>
  );
}

/** A person and a tick. */
export function CheckInIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="10" cy="8.5" r="3" />
      <path d="M4.5 19c.6-3.1 2.4-4.7 5.5-4.7 1 0 1.9.2 2.6.5" />
      <path d="M14.5 17.2l1.9 1.9 3.6-4" />
    </Svg>
  );
}

/** A person and a plus. */
export function InviteCaregiverIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="10" cy="8.5" r="3" />
      <path d="M4.5 19c.6-3.1 2.4-4.7 5.5-4.7 1.1 0 2 .2 2.8.6" />
      <path d="M17.5 14v5.5M14.75 16.75h5.5" />
    </Svg>
  );
}

/** An open book. */
export function CaregiverGuideIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 7.2C10.8 6.1 9.2 5.5 7 5.5H4v12h3c2.2 0 3.8.6 5 1.7 1.2-1.1 2.8-1.7 5-1.7h3v-12h-3c-2.2 0-3.8.6-5 1.7Z" />
      <path d="M12 7.2v11.8" />
    </Svg>
  );
}

/** A shield with a tick: something checked before it goes wrong. */
export function PreventiveCareIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.5l7 2.6v5.4c0 4-2.8 7.1-7 8.6-4.2-1.5-7-4.6-7-8.6V6.1l7-2.6Z" />
      <path d="M9 11.8l2.1 2.1 4-4.2" />
    </Svg>
  );
}

/** A bar chart. */
export function ReportsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20h16" />
      <path d="M7.5 20v-6M12 20V7M16.5 20v-9" />
    </Svg>
  );
}

/** A sheet with a folded corner. */
export function DocumentsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8l-4.5-4.5Z" />
      <path d="M14 3.5V8h4.5" />
      <path d="M9 13h6M9 16.5h4" />
    </Svg>
  );
}

/** A banknote. */
export function BillsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.4" />
      <path d="M6.5 12h.01M17.5 12h.01" />
    </Svg>
  );
}

/** Two people, one behind. */
export function ContactsIcon(props: IconProps) {
  return <CaregiversIcon {...props} />;
}

/** A cog. */
export function SettingsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1A7 7 0 0 0 15 6l-.3-2.6h-4L10.4 6A7 7 0 0 0 9 7.1l-2.4-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1A7 7 0 0 0 10.4 18l.3 2.6h4L15 18a7 7 0 0 0 1.5-1.1l2.4 1 2-3.4-2-1.5a7 7 0 0 0 .1-1Z" />
    </Svg>
  );
}

/**
 * The icon for a menu label.
 *
 * Keyed on the label the sidebar already carries, so adding an entry to the navigation does
 * not mean touching this file -- an unknown label falls back to the dashboard mark rather
 * than leaving a gap in the column.
 */
export const SIDEBAR_ICON_BY_LABEL: Record<string, (props: IconProps) => React.JSX.Element> = {
  Dashboard: DashboardIcon,
  'Care Profiles': CareProfilesIcon,
  'Daily Care': DailyCareIcon,
  'Health Vitals': HealthVitalsIcon,
  Medications: MedicationsIcon,
  Appointments: AppointmentsIcon,
  'Care Tasks': CareTasksIcon,
  Symptoms: SymptomsIcon,
  Caregivers: CaregiversIcon,
  'Care Circle': CareCircleIcon,
  'Caregiver Check-in': CheckInIcon,
  'Invite Caregiver': InviteCaregiverIcon,
  'Caregiver Guide': CaregiverGuideIcon,
  'Preventive Care': PreventiveCareIcon,
  Reports: ReportsIcon,
  Documents: DocumentsIcon,
  Bills: BillsIcon,
  Contacts: ContactsIcon,
  Settings: SettingsIcon,
};
