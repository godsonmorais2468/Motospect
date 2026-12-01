import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, Camera, ChevronDown, FileText, Globe, LifeBuoy, Mail, Phone, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/ui/Card'
import { useSettings } from '@/hooks/useData'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/utils/format'

const FAQ: { q: string; a: string; roles?: ('admin' | 'inspector')[] }[] = [
  { q: 'How do I start an inspection?', a: 'Choose Start New Inspection on the dashboard (or New inspection under Inspections), pick a template, enter the vehicle and customer, then work through each section. Assigned jobs start from the job card.', roles: ['inspector'] },
  { q: 'Why can I only take photos with the camera?', a: 'Inspection evidence must be captured on the spot. Every photo is stamped with the company name, inspection ID, registration, your name and the date and time.', roles: ['inspector'] },
  { q: 'Is my work saved if I close the app?', a: 'Yes. Every answer and photo is saved on this device as you go. Save draft confirms it; you can continue any time from Inspections.' },
  { q: 'How is the report generated?', a: 'When every required field is complete, open Preview, check the pages and choose Generate report. The PDF can then be downloaded or shared straight away.' },
  { q: 'What happens when an inspection is sent back?', a: 'The inspector sees it under Sent Back with the reviewer’s comment and the sections to fix. After the corrections a new report version is generated.' },
  { q: 'How do I book an inspection and assign an inspector?', a: 'Go to Inspections and choose New booking. Enter the customer, vehicle and appointment, pick the template and assign an inspector.', roles: ['admin'] },
  { q: 'How do I change what inspectors fill in?', a: 'Open Templates, choose a vehicle type and edit its sections and fields: checkpoints, headings, text and photo fields. Jobs that have not started pick up the changes.', roles: ['admin'] },
  { q: 'Why does a booking not appear on another device?', a: 'This version stores data in the browser that created it. A shared server is needed before phones and laptops see the same inspections.' },
]

const GUIDES = [
  { icon: BookOpen, title: 'Inspection workflow', text: 'Template, vehicle details, sections, preview, report.' },
  { icon: Camera, title: 'Photo standards', text: 'Good light, whole panel in frame, close-ups for defects.' },
  { icon: FileText, title: 'Reports', text: 'Download as PDF or share from any report page.' },
  { icon: WifiOff, title: 'Working offline', text: 'Keep inspecting without signal; everything stays saved.' },
]

export default function SupportPage() {
  const role = useAuthStore((s) => s.session?.role ?? 'inspector')
  const { company } = useSettings()
  const [open, setOpen] = useState<number | null>(0)
  const faq = FAQ.filter((f) => !f.roles || f.roles.includes(role))
  return (
    <div>
      <PageHeader title="Support" subtitle="Answers to common questions and how to reach the team." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {GUIDES.map((g) => (
              <div key={g.title} className="card flex items-start gap-3 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <g.icon className="size-5" />
                </span>
                <div>
                  <div className="text-sm font-bold text-ink">{g.title}</div>
                  <div className="text-[13px] text-muted">{g.text}</div>
                </div>
              </div>
            ))}
          </div>
          <section className="card divide-y divide-line">
            <h2 className="px-5 py-4 text-base font-bold text-ink sm:px-6">Frequently asked questions</h2>
            {faq.map((f, i) => (
              <div key={f.q}>
                <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center gap-3 px-5 py-4 text-left sm:px-6" aria-expanded={open === i}>
                  <span className="flex-1 text-sm font-semibold text-ink">{f.q}</span>
                  <ChevronDown className={cn('size-4 shrink-0 text-subtle transition-transform duration-200', open === i && 'rotate-180 text-accent')} />
                </button>
                <AnimatePresence initial={false}>
                  {open === i && (
                    <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-5 text-[13.5px] leading-relaxed text-muted sm:px-6">
                      <span className="block pb-4">{f.a}</span>
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </section>
        </div>
        <aside className="card self-start p-5">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent text-white">
            <LifeBuoy className="size-6" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-ink">Contact {company.name}</h2>
          <p className="text-[13px] text-muted">Our team helps with accounts, templates and reports.</p>
          <div className="mt-4 space-y-2">
            {[
              { icon: Phone, label: company.phone, href: `tel:${company.phone.replace(/\s/g, '')}` },
              { icon: Mail, label: company.email, href: `mailto:${company.email}` },
              { icon: Globe, label: company.website, href: `https://${company.website.replace(/^https?:\/\//, '')}` },
            ]
              .filter((c) => c.label)
              .map((c) => (
                <a key={c.label} href={c.href} target={c.icon === Globe ? '_blank' : undefined} rel="noreferrer" className="flex items-center gap-3 rounded-xl bg-surface px-3.5 py-3 text-sm font-medium text-ink ring-1 ring-line transition-colors hover:text-accent hover:ring-accent/30">
                  <c.icon className="size-4 text-accent" /> <span className="truncate">{c.label}</span>
                </a>
              ))}
          </div>
          <p className="mt-4 text-xs text-subtle">{company.address}</p>
        </aside>
      </div>
    </div>
  )
}
