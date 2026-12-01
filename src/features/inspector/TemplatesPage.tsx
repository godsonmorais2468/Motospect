import { motion } from 'framer-motion'
import { ArrowRight, Camera, LayoutTemplate, ListChecks } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CategoryIcon, SectionIcon } from '@/components/ui/Brand'
import { PageHeader } from '@/components/ui/Card'
import { EmptyState, Skeleton } from '@/components/ui/Misc'
import { useCategories } from '@/hooks/useData'

/** Inspector's read-only view of the templates the admin maintains; each one starts an inspection. */
export default function TemplatesPage() {
  const categories = useCategories()?.filter((c) => c.status === 'active')
  return (
    <div>
      <PageHeader title="Templates" subtitle="Inspection templates set up by your operations team. Pick one to start a new inspection." />
      {!categories ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="card">
          <EmptyState icon={<LayoutTemplate className="size-6" />} title="No templates yet" description="Ask your admin to create one." />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((c, i) => {
            const heads = [...c.heads].sort((a, b) => a.order - b.order)
            return (
              <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="card card-hover blueprint group flex min-w-0 flex-col p-4 sm:p-5">
                <div className="flex items-start gap-3 sm:gap-4">
                  <span className="tyre m-1 grid size-11 sm:size-14 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                    <CategoryIcon icon={c.icon} className="size-6 sm:size-7" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-ink">{c.name}</h2>
                    <p className="line-clamp-2 text-[13px] text-muted">{c.description}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-4 text-xs font-medium text-subtle sm:mt-4">
                  <span className="inline-flex items-center gap-1.5">
                    <ListChecks className="size-4 text-accent" /> {c.items.filter((x) => x.type !== 'heading').length} fields
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Camera className="size-4 text-accent" /> {c.photoSlots.length} photos
                  </span>
                  <span>{heads.length} sections</span>
                </div>
                <ul className="mt-4 flex flex-wrap gap-1.5 max-sm:hidden">
                  {heads.slice(0, 8).map((h) => (
                    <li key={h.id} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11.5px] font-medium text-muted ring-1 ring-line">
                      <SectionIcon icon={h.icon} className="size-3.5 text-accent" /> {h.shortTitle}
                    </li>
                  ))}
                  {heads.length > 8 && <li className="px-1 text-[11.5px] text-subtle">+{heads.length - 8}</li>}
                </ul>
                <Link to={`/inspector/new?category=${c.id}`} className="group mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-white transition-colors hover:bg-accent-2 max-md:mt-3 sm:h-11 md:mt-6">
                  Start inspection <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
