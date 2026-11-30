import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChartPie, faCalendarDays, faUserDoctor, faUsers, faHospital, faClock,
  faChartLine, faRightFromBracket, faThumbtack, faAnglesLeft, faAnglesRight,
  faHourglassHalf, faCircleCheck, faFlagCheckered, faSackDollar, faTriangleExclamation,
  faTrash, faPen, faMagnifyingGlass, faEye, faPhone, faVideo, faComments, faLock,
  faXmark, faCheck, faStar, faPlus, faFloppyDisk, faBan, faBell, faInbox, faUser,
  faCrown, faBars, faPalette, faMoon, faSun, faArrowLeft, faArrowRight, faMapLocationDot,
  faReceipt, faCreditCard, faMobileScreen, faBuildingColumns, faShieldHalved,
  faCircleQuestion, faPaperPlane, faCloudSun, faDroplet, faSpa, faPersonRunning, faHandHoldingMedical, faPersonWalkingWithCane, faBrain, faTag, faLocationDot, faTrophy, faBolt, faBullseye,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";

const ICONS = {
  overview: faChartPie, bookings: faCalendarDays, consultations: faUserDoctor,
  users: faUsers, sessions: faHospital, schedule: faClock, reports: faChartLine,
  logout: faRightFromBracket, pin: faThumbtack, collapse: faAnglesRight, expand: faAnglesLeft,
  pending: faHourglassHalf, confirmed: faCircleCheck, done: faFlagCheckered, revenue: faSackDollar,
  warning: faTriangleExclamation, trash: faTrash, edit: faPen, search: faMagnifyingGlass,
  view: faEye, phone: faPhone, video: faVideo, chat: faComments, lock: faLock,
  close: faXmark, check: faCheck, star: faStar, plus: faPlus, save: faFloppyDisk,
  cancel: faBan, bell: faBell, empty: faInbox, user: faUser, crown: faCrown, menu: faBars,
  palette: faPalette, moon: faMoon, sun: faSun, back: faArrowLeft, next: faArrowRight,
  map: faMapLocationDot, receipt: faReceipt, card: faCreditCard, mobile: faMobileScreen,
  bank: faBuildingColumns, shield: faShieldHalved, help: faCircleQuestion, trophy: faTrophy,
  send: faPaperPlane, morning: faCloudSun, blood: faDroplet, spa: faSpa, run: faPersonRunning, rehab: faHandHoldingMedical, cane: faPersonWalkingWithCane, mind: faBrain, tag: faTag, pinloc: faLocationDot, bolt: faBolt, target: faBullseye,
} satisfies Record<string, IconDefinition>;

export type IconName = keyof typeof ICONS;

export default function Icon({
  name, className, fixedWidth = true,
}: { name: IconName; className?: string; fixedWidth?: boolean }) {
  return <FontAwesomeIcon icon={ICONS[name]} className={className} fixedWidth={fixedWidth} aria-hidden />;
}
