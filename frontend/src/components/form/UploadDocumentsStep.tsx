import { AlertCircle, CheckCircle2, FileText, ShieldCheck, UploadCloud, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { fileExtension, formatBytes, totalBytes, validateFile } from '@/utils/validation'
import type { StepProps } from './types'

const ACCEPT =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const EXT_STYLES: Record<string, string> = {
  '.pdf': 'bg-rose-500/15 text-rose-300',
  '.doc': 'bg-sky-500/15 text-sky-300',
  '.docx': 'bg-sky-500/15 text-sky-300',
}

export function UploadDocumentsStep({ form, config }: StepProps) {
  const { data, errors, setField } = form
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [rejections, setRejections] = useState<string[]>([])
  const dragDepth = useRef(0)
  const reduceMotion = useReducedMotion()
  const inputId = useId()
  const limits = {
    maxSizeMb: config.max_upload_size_mb,
    maxFiles: config.max_upload_files,
    maxTotalMb: config.max_total_upload_mb,
  }

  const addFiles = useCallback(
    (incoming: FileList | File[]) => {
      const problems: string[] = []
      const next = [...data.files]
      for (const file of Array.from(incoming)) {
        if (next.some((f) => f.name === file.name && f.size === file.size)) continue // duplicate
        const error = validateFile(file, limits)
        if (error) {
          problems.push(error)
          continue
        }
        if (next.length >= limits.maxFiles) {
          problems.push(`You can upload up to ${limits.maxFiles} files – “${file.name}” was not added.`)
          continue
        }
        if (limits.maxTotalMb && totalBytes(next) + file.size > limits.maxTotalMb * 1024 * 1024) {
          problems.push(`All files together can be up to ${limits.maxTotalMb} MB – “${file.name}” was not added.`)
          continue
        }
        next.push(file)
      }
      setRejections(problems)
      if (next.length !== data.files.length) setField('files', next)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.files, setField, limits.maxFiles, limits.maxSizeMb, limits.maxTotalMb],
  )

  const removeFile = (index: number) => {
    setField(
      'files',
      data.files.filter((_, i) => i !== index),
    )
    setRejections([])
  }

  return (
    <div className="grid gap-5">
      <motion.div
        onDragEnter={(e) => {
          e.preventDefault()
          dragDepth.current += 1
          setDragging(true)
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current -= 1
          if (dragDepth.current <= 0) setDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          dragDepth.current = 0
          setDragging(false)
          if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files)
        }}
        animate={reduceMotion ? undefined : { scale: dragging ? 1.015 : 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className={cn(
          'relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors duration-300',
          dragging ? 'border-electric bg-electric/[0.08]' : 'border-white/15 bg-white/[0.02] hover:border-white/30',
          errors.files && 'border-rose-400/50',
        )}
      >
        <motion.span
          animate={reduceMotion ? undefined : { y: dragging ? -6 : [0, -5, 0] }}
          transition={dragging ? { duration: 0.2 } : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className="grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-electric/25 to-violet-brand/25 text-white ring-1 ring-white/10"
        >
          <UploadCloud className="size-7" />
        </motion.span>
        <p className="mt-5 text-base font-semibold text-white">
          {dragging ? 'Drop your files here' : 'Drag & drop your assignment brief'}
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          or{' '}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="font-semibold text-electric underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
          >
            browse files
          </button>
        </p>
        <p className="mt-4 text-xs text-muted-foreground/80">
          PDF, DOC or DOCX · up to {config.max_upload_size_mb} MB each · max {config.max_upload_files} files
          {config.max_total_upload_mb < config.max_upload_size_mb * config.max_upload_files &&
            ` · ${config.max_total_upload_mb} MB in total`}
        </p>
        <label htmlFor={inputId} className="sr-only">
          Upload documents
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files)
            e.target.value = '' // allow re-selecting the same file
          }}
        />
      </motion.div>

      <AnimatePresence>
        {(rejections.length > 0 || errors.files) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="overflow-hidden"
          >
            <ul className="space-y-1.5 rounded-xl bg-rose-500/10 p-3.5 text-[13px] text-rose-200 ring-1 ring-rose-400/20">
              {(rejections.length ? rejections : [errors.files]).map((message) => (
                <li key={message} className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {message}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      {data.files.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-medium text-foreground/90">
            Selected files <span className="text-muted-foreground">({data.files.length}/{config.max_upload_files})</span>
          </p>
          <ul className="grid gap-2.5">
            <AnimatePresence initial={false}>
              {data.files.map((file, index) => {
                const ext = fileExtension(file.name)
                return (
                  <motion.li
                    key={`${file.name}-${file.size}`}
                    layout
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/[0.07]"
                  >
                    <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg', EXT_STYLES[ext])}>
                      <FileText className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white" title={file.name}>
                        {file.name}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                          <motion.span
                            className="block h-full rounded-full bg-gradient-to-r from-electric to-emerald-400"
                            initial={{ width: reduceMotion ? '100%' : '0%' }}
                            animate={{ width: '100%' }}
                            transition={{ duration: 0.7, ease: 'easeOut' }}
                          />
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-[11px] text-emerald-300">
                          <CheckCircle2 className="size-3" /> Ready · {formatBytes(file.size)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      aria-label={`Remove ${file.name}`}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <X className="size-4" />
                    </button>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        </div>
      )}

      <p className="flex items-start gap-2 text-[13px] text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-electric" />
        This step is optional. Files are checked on our server and uploaded securely when you submit your request –
        you’ll see the upload progress on the final step.
      </p>
    </div>
  )
}
