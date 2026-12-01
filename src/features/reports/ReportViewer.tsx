import { motion } from 'framer-motion'
import { Download, Share2, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/utils/format'
import { drawPage } from './pdf/drawCanvas'
import { PAGE_H, PAGE_W, type Op, type ReportDoc } from './pdf/doc'
import { downloadReport, shareReport, type BuiltReport } from './useReportFile'

function usePageImages(doc: ReportDoc | undefined) {
  const [images, setImages] = useState<Map<string, ImageBitmap> | null>(null)
  useEffect(() => {
    if (!doc) return
    let alive = true
    void Promise.all([...doc.images].map(async ([key, img]) => [key, await createImageBitmap(img.jpeg ? new Blob([img.jpeg as BlobPart], { type: 'image/jpeg' }) : img.png!)] as const)).then((list) => {
      if (alive) setImages(new Map(list))
    })
    return () => {
      alive = false
    }
  }, [doc])
  return images
}

/** One page, painted only while it is near the screen so long reports stay light on weak phones. */
function Page({ ops, images, number }: { ops: Op[]; images: Map<string, ImageBitmap>; number: number }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [near, setNear] = useState(false)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = box.current!
    const seen = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '600px' })
    const size = new ResizeObserver(() => setWidth(el.clientWidth))
    seen.observe(el)
    size.observe(el)
    return () => {
      seen.disconnect()
      size.disconnect()
    }
  }, [])

  useEffect(() => {
    const el = canvas.current!
    if (!near || !width) {
      el.width = el.height = 0 // release the memory of far-away pages
      return
    }
    drawPage(el, ops, images, (width * Math.min(window.devicePixelRatio, 2)) / PAGE_W)
  }, [near, width, ops, images])

  return (
    <motion.div
      ref={box}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative w-full overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,0.12),0_18px_40px_-24px_rgba(0,0,0,0.45)]"
      style={{ aspectRatio: `${PAGE_W} / ${PAGE_H}` }}
    >
      <canvas ref={canvas} className="size-full" aria-label={`Report page ${number}`} role="img" />
    </motion.div>
  )
}

export function ReportPages({ report, error, className }: { report: BuiltReport | null; error: string | null; className?: string }) {
  const images = usePageImages(report?.doc)
  if (error)
    return (
      <div className="flex items-center gap-3 rounded-xl border border-danger/40 bg-danger-soft p-4 text-sm font-semibold text-danger">
        <TriangleAlert className="size-5" /> The report could not be built: {error}
      </div>
    )
  return (
    <div className={cn('mx-auto w-full max-w-[820px] space-y-4', className)}>
      {!report || !images ? (
        <div className="skeleton w-full" style={{ aspectRatio: `${PAGE_W} / ${PAGE_H}` }} />
      ) : (
        report.doc.pages.map((ops, i) => <Page key={i} ops={ops} images={images} number={i + 1} />)
      )}
    </div>
  )
}

export function ReportButtons({ report, shareText, size = 'md', block }: { report: BuiltReport | null; shareText: string; size?: 'md' | 'lg' | 'xl'; block?: boolean }) {
  return (
    <div className={cn('flex gap-2', block && 'w-full')}>
      <Button size={size} block={block} variant="secondary" disabled={!report} icon={<Share2 className="size-4" />} onClick={() => report && void shareReport(report.file, shareText)}>
        Share
      </Button>
      <Button size={size} block={block} disabled={!report} loading={!report} icon={<Download className="size-4" />} onClick={() => report && downloadReport(report.file)}>
        Download PDF
      </Button>
    </div>
  )
}
