import {
  BookOpenCheck,
  Compass,
  FileSearch,
  GraduationCap,
  type LucideIcon,
  MessageCircle,
  Quote,
  Sparkles,
  SpellCheck2,
  Calculator,
  ClipboardList,
} from 'lucide-react'
import type { ProjectType, SupportType } from '@/types/assignment'

export const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Services', href: '#services' },
  { label: 'Request', href: '#request' },
  { label: 'Contact', href: '#contact' },
] as const

/** Public owner details shown in the footer and used as the contact fallback. */
export const SITE_OWNER = {
  founder: 'Magbul Basha Shaik',
  established: 2026,
  email: 'magbulsk8usa@gmail.com',
  linkedin: 'https://www.linkedin.com/in/shaikmagbulbasha',
  github: 'https://github.com/Magbul-sk',
} as const

export interface SupportOption {
  value: SupportType
  label: string
  description: string
  icon: LucideIcon
}

export const SUPPORT_OPTIONS: SupportOption[] = [
  {
    value: 'assignment_guidance',
    label: 'Assignment Guidance',
    description: 'Understand the brief, plan your structure and approach.',
    icon: Compass,
  },
  {
    value: 'research_support',
    label: 'Research Support',
    description: 'Find credible sources and shape your research direction.',
    icon: FileSearch,
  },
  {
    value: 'proofreading',
    label: 'Proofreading',
    description: 'Polish grammar, clarity, flow and presentation.',
    icon: SpellCheck2,
  },
  {
    value: 'referencing_support',
    label: 'Referencing Support',
    description: 'Get your citations and reference list style-perfect.',
    icon: Quote,
  },
  {
    value: 'tutoring',
    label: 'Tutoring',
    description: 'One-to-one explanations of difficult concepts.',
    icon: GraduationCap,
  },
  {
    value: 'other',
    label: 'Other',
    description: 'Something else? Describe it and we’ll take a look.',
    icon: Sparkles,
  },
]

export const PROJECT_TYPE_OPTIONS: { value: ProjectType; label: string; description: string }[] = [
  { value: 'individual', label: 'Individual Project', description: 'Just you' },
  { value: 'group', label: 'Group Project', description: 'Team assessment' },
]

export const HOW_IT_WORKS = [
  {
    number: '01',
    title: 'Share Your Details',
    description: 'Tell us about yourself, your subject and your assignment requirements.',
    icon: ClipboardList,
  },
  {
    number: '02',
    title: 'Get Your Estimated Quote',
    description: 'See an instant estimated price for your assignment – it’s always negotiable.',
    icon: Calculator,
  },
  {
    number: '03',
    title: 'Discuss and Get Started',
    description: 'We review your request and contact you through WhatsApp or email.',
    icon: MessageCircle,
  },
] as const

export const FORM_STEPS = [
  {
    title: 'Personal details',
    heading: 'Let’s Get to Know You',
    description: 'So we know who you are and how to reach you.',
  },
  {
    title: 'Assignment',
    heading: 'Tell Us About Your Assignment',
    description: 'A few details help us understand the scope and timing.',
  },
  {
    title: 'Support',
    heading: 'What Kind of Support Do You Need?',
    description: 'Choose everything that applies and describe your requirements.',
  },
  {
    title: 'Documents',
    heading: 'Share Your Assignment Brief',
    description: 'Optional – upload the brief, rubric or any supporting documents.',
  },
  {
    title: 'Review',
    heading: 'Review Your Request',
    description: 'Check everything looks right before you submit.',
  },
] as const

export const DECLARATION_TEXT =
  'I confirm that the information provided is accurate and understand that AssignMate provides academic guidance and support. I remain responsible for my own assessed academic work.'

export const BookIcon = BookOpenCheck
