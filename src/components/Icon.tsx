import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bell,
  BellRing,
  BookOpen,
  Bot,
  Camera,
  CheckCircle2,
  ChevronRight,
  Circle,
  ClipboardCheck,
  Clock,
  Compass,
  Copy,
  CreditCard,
  Download,
  FileText,
  FolderArchive,
  Globe,
  HeartPulse,
  Home,
  Hospital,
  Info,
  Landmark,
  Languages,
  Lightbulb,
  Loader2,
  LocateFixed,
  Lock,
  LogOut,
  Luggage,
  Mail,
  MailCheck,
  MapPin,
  MapPinCheck,
  Mountain,
  Pencil,
  Phone,
  PhoneCall,
  PlaneLanding,
  PlaneTakeoff,
  ReceiptText,
  Scale,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Stethoscope,
  ThumbsUp,
  Ticket,
  Trash2,
  User,
  UserCheck,
  Volume2,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  account_balance: Landmark,
  add_a_photo: Camera,
  arrow_back: ArrowLeft,
  arrow_forward: ArrowRight,
  auto_awesome: Sparkles,
  balance: Scale,
  call: Phone,
  cancel: XCircle,
  check_circle: CheckCircle2,
  chevron_right: ChevronRight,
  close: X,
  confirmation_number: Ticket,
  content_copy: Copy,
  credit_card: CreditCard,
  delete_forever: Trash2,
  description: FileText,
  download: Download,
  edit: Pencil,
  emergency_share: PhoneCall,
  error: AlertCircle,
  explore: Compass,
  fact_check: ClipboardCheck,
  flight_class: Luggage,
  flight_land: PlaneLanding,
  flight_takeoff: PlaneTakeoff,
  folder_zip: FolderArchive,
  health_and_safety: HeartPulse,
  home: Home,
  landscape: Mountain,
  lightbulb: Lightbulb,
  local_hospital: Hospital,
  location_on: MapPin,
  logout: LogOut,
  luggage: Luggage,
  mail: Mail,
  mark_email_read: MailCheck,
  medical_services: Stethoscope,
  menu_book: BookOpen,
  my_location: LocateFixed,
  notifications: Bell,
  notifications_active: BellRing,
  person: User,
  person_check: UserCheck,
  photo_camera: Camera,
  privacy_tip: Lock,
  progress_activity: Loader2,
  radio_button_unchecked: Circle,
  receipt_long: ReceiptText,
  report_problem: AlertTriangle,
  schedule: Clock,
  send: Send,
  sentiment_satisfied: Smile,
  settings: Settings,
  share_location: MapPinCheck,
  shield: Shield,
  smart_toy: Bot,
  sos: ShieldAlert,
  thumb_up: ThumbsUp,
  translate: Languages,
  travel_explore: Globe,
  tune: SlidersHorizontal,
  verified: BadgeCheck,
  verified_user: ShieldCheck,
  volume_up: Volume2,
  warning: AlertTriangle,
};

interface IconProps {
  name: string;
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean | 'true' | 'false';
  'aria-label'?: string;
}

export const Icon: React.FC<IconProps> = ({
  name,
  className = '',
  strokeWidth = 1.75,
  'aria-hidden': ariaHidden = true,
  'aria-label': ariaLabel,
}) => {
  const Component = ICON_MAP[name] ?? Info;
  // Convert legacy text-[Npx] sizing to matching Lucide width/height classes
  const sizeMatch = className.match(/text-\[(\d+)px\]/);
  const sizePx = sizeMatch ? Number(sizeMatch[1]) : 20;
  const cleanedClass = className
    .replace(/\bmaterial-symbols-rounded\b/g, '')
    .replace(/\bfilled\b/g, '')
    .replace(/\btext-\[\d+px\]/g, '')
    .trim();

  return (
    <Component
      size={sizePx}
      strokeWidth={strokeWidth}
      className={`inline-block shrink-0 ${cleanedClass}`.trim()}
      aria-hidden={ariaLabel ? undefined : ariaHidden}
      aria-label={ariaLabel}
    />
  );
};
