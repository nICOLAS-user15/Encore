import type { SVGProps } from 'react'

/*
 * Hand-drawn icons, one family: a 24 px grid with 2 px of air around, a 2 px stroke,
 * straight ends and corners. Solid squares where a stroke would be too thin (plates,
 * dots, knobs). No external library.
 */
type IconProps = SVGProps<SVGSVGElement>

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

/** Solid parts of an icon. */
function Solid({ d }: { d: string }) {
  return <path d={d} fill="currentColor" stroke="none" />
}

/** Bar with solid plates: Workout tab. */
export function BarbellIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Solid d="M6 5h3v14H6zM15 5h3v14h-3zM3 8h2v8H3zM19 8h2v8h-2z" />
      <path d="M1 12h2M9 12h6M21 12h2" />
    </Icon>
  )
}

/** Bathroom scale (square, with the dial and its needle): Body weight screen. */
export function ScaleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 4h16v16H4z" />
      <path d="M8 11a4 4 0 0 1 8 0z" />
      <path d="M12 11l1.5-3" />
    </Icon>
  )
}

/** Clipboard: Routines tab (the plan). */
export function ListIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 5H5v16h14V5h-3" />
      <Solid d="M8 2h8v5H8z" />
      <path d="M8 12h8M8 16h8" />
    </Icon>
  )
}

/**
 * A figure with the bar overhead: Exercises tab. It used to be a second dumbbell, which at
 * tab size looked the same as the Workout one.
 */
export function ExerciseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2 4h20" />
      <Solid d="M3 1h2v6H3zM19 1h2v6h-2z" />
      <Solid d="M10 6.5h4v4h-4z" />
      <path d="M7.5 4v5.5l3.5 3.5h2l3.5-3.5V4" />
      <path d="M12 12.5V17M8 22.5V19l4-2.5 4 2.5v3.5" />
    </Icon>
  )
}

/** Calendar with a marked day: History tab. */
export function CalendarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 5h16v16H4zM4 10h16M8 2v5M16 2v5" />
      <Solid d="M13 13h4v4h-4z" />
    </Icon>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 4v16M4 12h16" />
    </Icon>
  )
}

/** Three dots (small squares, in the straight style): "more options". */
export function MoreIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Solid d="M4 10.5h3v3H4zM10.5 10.5h3v3h-3zM17 10.5h3v3h-3z" />
    </Icon>
  )
}

/** Three bars: open the side menu. */
export function MenuIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 6h18M3 12h18M3 18h12" />
    </Icon>
  )
}

/** Two sliders: settings (a gear needs round teeth, which this family does not have). */
export function SettingsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 7h10M19 7h2M3 17h2M11 17h10" />
      <path d="M14 4h4v6h-4zM6 14h4v6H6z" />
    </Icon>
  )
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M21 12H4M11 4.5L3.5 12l7.5 7.5" />
    </Icon>
  )
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 12h17M13 4.5l7.5 7.5-7.5 7.5" />
    </Icon>
  )
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 21V4M4.5 11L12 3.5l7.5 7.5" />
    </Icon>
  )
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3v17M4.5 13l7.5 7.5 7.5-7.5" />
    </Icon>
  )
}

/** "There is more behind this": next to a name or at the end of a row. */
export function ChevronRightIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.5 4.5L16 12l-7.5 7.5" />
    </Icon>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 5l14 14M19 5L5 19" />
    </Icon>
  )
}

/** "i" inside a square: about the app. */
export function InfoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 4h16v16H4zM12 11v6" />
      <Solid d="M11 7h2v2h-2z" />
    </Icon>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 12.5l5.5 5.5L20 6.5" />
    </Icon>
  )
}

export function MinusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 12h16" />
    </Icon>
  )
}

export function PauseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Solid d="M6 5h4v14H6zM14 5h4v14h-4z" />
    </Icon>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Solid d="M7 4l13 8-13 8z" />
    </Icon>
  )
}
