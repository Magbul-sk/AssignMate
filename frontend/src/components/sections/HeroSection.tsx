import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/common/Button'

const EASE = [0.22, 1, 0.36, 1] as const
const VIDEO_SRC = '/media/assignmate-bg.mp4'
const POSTER_SRC = '/media/assignmate-bg-poster.jpg'
const HEADLINE = ['Guidance', 'Support', 'Success']

function prefersDataSaving() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return Boolean(connection?.saveData)
}

/** Full-screen background: the AssignMate video (or its still poster) under a dark wash, like Illdy's photo header. */
function HeroBackdrop() {
  const reduceMotion = useReducedMotion()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [useVideo] = useState(() => !prefersDataSaving())
  const playVideo = useVideo && !reduceMotion

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (!playVideo) {
      video.pause()
      return
    }
    const sync = () => (document.hidden ? video.pause() : void video.play().catch(() => undefined))
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [playVideo])

  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-slate-ink">
      {useVideo ? (
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          src={VIDEO_SRC}
          poster={POSTER_SRC}
          autoPlay={playVideo}
          muted
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          tabIndex={-1}
        />
      ) : (
        <img src={POSTER_SRC} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {/* dark wash so white text stays readable on any frame */}
      <div className="absolute inset-0 bg-[#141a1e]/60" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/45" />
    </div>
  )
}

export function HeroSection() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const contentY = useTransform(scrollYProgress, [0, 1], [0, 90])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0])

  return (
    <section
      ref={ref}
      id="home"
      className="relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden pt-24 pb-20 text-white"
    >
      <HeroBackdrop />

      <motion.div style={{ y: contentY, opacity: contentOpacity }} className="mx-auto w-full max-w-5xl px-5 text-center sm:px-6">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-xs font-bold tracking-[0.28em] text-sun uppercase sm:text-sm"
        >
          Your Academic Support Partner
        </motion.p>

        <h1 className="mt-5 text-[2.65rem] leading-[1.05] font-bold text-white sm:text-6xl md:text-7xl lg:text-[5.4rem]">
          {HEADLINE.map((word, i) => (
            <Fragment key={word}>
              <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                <motion.span
                  className="inline-block"
                  initial={{ y: '105%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.9, ease: EASE, delay: 0.15 + i * 0.12 }}
                >
                  {word}
                  {i < HEADLINE.length - 1 && <span className="text-sun">.</span>}
                </motion.span>
              </span>
              {/* lets the line break between words on narrow phones */}
              {i < HEADLINE.length - 1 && <wbr />}
            </Fragment>
          ))}
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.6 }}
          className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg"
        >
          Your academic journey, made simpler. Tell us about your assignment and get personalised guidance, research
          support, proofreading and tutoring from AssignMate.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.75 }}
          className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:gap-5"
        >
          <Button size="lg" variant="outline" asChild className="w-full text-white sm:w-48" wrapperClassName="w-full sm:w-auto">
            <a href="#how-it-works">How It Works</a>
          </Button>
          <Button size="lg" asChild magnetic shimmer className="w-full sm:w-56" wrapperClassName="w-full sm:w-auto">
            <a href="#request">
              Submit Your Request
              <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
            </a>
          </Button>
        </motion.div>

        <motion.ul
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.95 } } }}
          className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-white/80"
        >
          {['5 quick steps', 'Instant estimate', 'No online payment needed'].map((item) => (
            <motion.li
              key={item}
              variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
              className="flex items-center gap-2"
            >
              <CheckCircle2 className="size-4 text-sun" /> {item}
            </motion.li>
          ))}
        </motion.ul>
      </motion.div>

      <motion.a
        href="#how-it-works"
        aria-label="Scroll to How It Works"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, y: [0, 8, 0] }}
        transition={{ opacity: { delay: 1.4 }, y: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } }}
        className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-white/70 hover:text-white md:block"
      >
        <ChevronDown className="size-8" />
      </motion.a>
    </section>
  )
}
