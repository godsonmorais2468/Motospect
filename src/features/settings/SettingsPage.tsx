import { Building2, FileText, KeyRound, Save, ShieldCheck, UserRound } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/Card'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Avatar, Skeleton } from '@/components/ui/Misc'
import { settingsRepo, userRepo } from '@/database/repositories'
import { useInspectors, useSettings } from '@/hooks/useData'
import { toast } from '@/store/appStore'
import { useAuthStore } from '@/store/authStore'
import type { AppSettings } from '@/types'

/** Titled form card with an icon, used for every settings group. */
export function FormSection({ icon: Icon, title, description, children, footer }: { icon: typeof Building2; title: string; description?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="card">
      <div className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="text-base font-bold text-ink">{title}</h2>
          {description && <p className="text-[13px] text-muted">{description}</p>}
        </div>
      </div>
      <div className="space-y-4 px-5 py-5 sm:px-6">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5 sm:px-6">{footer}</div>}
    </section>
  )
}

function Profile() {
  const session = useAuthStore((s) => s.session)
  const inspector = useInspectors()?.find((i) => i.id === session?.inspectorId)
  return (
    <FormSection icon={UserRound} title="Your profile" description="Managed by your administrator.">
      <div className="flex items-center gap-4">
        <Avatar name={session?.name ?? ''} src={inspector?.photo} size={56} className="rounded-full" />
        <div>
          <div className="text-lg font-bold text-ink">{session?.name}</div>
          <div className="text-sm text-muted">{session?.title}</div>
        </div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {[
          ['Email', session?.email],
          ['Phone', inspector?.phone],
          ['Employee ID', inspector?.employeeId],
          ['City', inspector?.city],
        ]
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface px-4 py-3 ring-1 ring-line">
              <dt className="text-xs font-medium text-subtle">{k}</dt>
              <dd className="truncate text-sm font-semibold text-ink">{v || '—'}</dd>
            </div>
          ))}
      </dl>
    </FormSection>
  )
}

function PasswordForm() {
  const session = useAuthStore((s) => s.session)
  const inspector = useInspectors()?.find((i) => i.id === session?.inspectorId)
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const tooShort = next.length > 0 && next.length < 8
  const mismatch = again.length > 0 && again !== next
  const save = async () => {
    if (!inspector) return
    setBusy(true)
    try {
      await userRepo.saveInspector(inspector, next)
      toast.success('Password changed', 'Use the new password next time you sign in.')
      setNext('')
      setAgain('')
    } catch (e) {
      toast.error('Could not change password', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <FormSection
      icon={KeyRound}
      title="Password"
      description="Choose at least 8 characters."
      footer={
        <Button icon={<Save className="size-4" />} loading={busy} disabled={!inspector || next.length < 8 || next !== again} onClick={save}>
          Change password
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" error={tooShort ? 'At least 8 characters' : undefined}>
          <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-invalid={tooShort} />
        </Field>
        <Field label="Repeat new password" error={mismatch ? 'Passwords do not match' : undefined}>
          <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} aria-invalid={mismatch} />
        </Field>
      </div>
    </FormSection>
  )
}

function CompanySettings() {
  const settings = useSettings()
  const [draft, setDraft] = useState<AppSettings | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (settings.updatedAt !== new Date(0).toISOString() || !draft) setDraft(structuredClone(settings))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.updatedAt])
  if (!draft) return <Skeleton className="h-96 rounded-2xl" />

  const company = (k: keyof AppSettings['company'], v: string) => setDraft({ ...draft, company: { ...draft.company, [k]: v } })
  const report = (k: keyof AppSettings['report'], v: string) => setDraft({ ...draft, report: { ...draft.report, [k]: v } })
  const dirty = JSON.stringify([draft.company, draft.report]) !== JSON.stringify([settings.company, settings.report])
  const save = async () => {
    if (!draft.company.name.trim()) return toast.error('Company name is required')
    setBusy(true)
    try {
      await settingsRepo.save({ company: draft.company, report: draft.report })
      toast.success('Settings saved', 'New reports use these details.')
    } catch (e) {
      toast.error('Could not save settings', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const saveButton = (
    <>
      <Button variant="ghost" disabled={!dirty || busy} onClick={() => setDraft(structuredClone(settings))}>
        Discard
      </Button>
      <Button icon={<Save className="size-4" />} loading={busy} disabled={!dirty} onClick={save}>
        Save changes
      </Button>
    </>
  )
  return (
    <>
      <FormSection icon={Building2} title="Company" description="Shown in the app, on reports and on stamped photos." footer={saveButton}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" required>
            <Input value={draft.company.name} onChange={(e) => company('name', e.target.value)} />
          </Field>
          <Field label="Tagline">
            <Input value={draft.company.tagline} onChange={(e) => company('tagline', e.target.value)} />
          </Field>
          <Field label="Phone">
            <Input value={draft.company.phone} onChange={(e) => company('phone', e.target.value)} />
          </Field>
          <Field label="Email">
            <Input type="email" value={draft.company.email} onChange={(e) => company('email', e.target.value)} />
          </Field>
          <Field label="Website">
            <Input value={draft.company.website} onChange={(e) => company('website', e.target.value)} />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <Textarea rows={2} value={draft.company.address} onChange={(e) => company('address', e.target.value)} />
          </Field>
        </div>
      </FormSection>
      <FormSection icon={FileText} title="Report text" description="Printed on every new PDF report." footer={saveButton}>
        <Field label="Disclaimer">
          <Textarea rows={4} value={draft.report.disclaimer} onChange={(e) => report('disclaimer', e.target.value)} />
        </Field>
        <Field label="Terms" hint="One term per line">
          <Textarea rows={7} value={draft.report.terms} onChange={(e) => report('terms', e.target.value)} />
        </Field>
        <Field label="Footer note">
          <Input value={draft.report.footer} onChange={(e) => report('footer', e.target.value)} />
        </Field>
      </FormSection>
    </>
  )
}

export default function SettingsPage() {
  const role = useAuthStore((s) => s.session?.role)
  return (
    <div>
      <PageHeader title="Settings" subtitle={role === 'admin' ? 'Company details and report content.' : 'Your profile and sign-in.'} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">{role === 'admin' ? <CompanySettings /> : <PasswordForm />}</div>
        <div className="space-y-5">
          {role === 'admin' ? (
            <section className="card p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-ok-soft text-ok">
                <ShieldCheck className="size-5" />
              </span>
              <h2 className="mt-3 text-base font-bold text-ink">Report colours</h2>
              <p className="mt-1 text-[13px] text-muted">Reports always use the standard Motospect blue so every document looks the same, whoever downloads it.</p>
            </section>
          ) : (
            <Profile />
          )}
        </div>
      </div>
    </div>
  )
}
