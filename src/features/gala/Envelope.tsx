import { motion } from 'motion/react'
import type { ReactNode } from 'react'

interface EnvelopeProps {
  open: boolean
  categoryName: string
  children: ReactNode
}

/** Sobre de los premios con sello de lacre que se rompe y deja salir la tarjeta. */
export function Envelope({ open, categoryName, children }: EnvelopeProps) {
  return (
    <div className="relative mx-auto aspect-[3/2] w-full max-w-xl [perspective:1200px]">
      {/* Tarjeta con el ganador */}
      <motion.div
        initial={false}
        animate={
          open ? { y: '-55%', scale: 1.05, zIndex: 30 } : { y: '0%', scale: 0.92, zIndex: 10 }
        }
        transition={{ delay: open ? 0.65 : 0, duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        className="absolute inset-x-[6%] top-[8%] bottom-[8%] flex flex-col items-center justify-center rounded-lg bg-gradient-to-b from-stone-50 to-amber-50 p-6 text-center text-stone-900 shadow-2xl"
      >
        <p className="text-xs tracking-[0.3em] text-amber-700 uppercase">And the winner is…</p>
        <div className="mt-3 w-full">{children}</div>
      </motion.div>

      {/* Cuerpo del sobre */}
      <div className="absolute inset-0 z-20 overflow-hidden rounded-lg shadow-2xl">
        <div className="from-gold-600 to-gold-500 absolute inset-0 bg-gradient-to-br" />
        <div
          className="from-gold-500 to-gold-400 absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t"
          style={{ clipPath: 'polygon(0 100%, 50% 18%, 100% 100%)' }}
        />
        <p className="text-night-900/70 font-display absolute inset-x-0 bottom-[10%] text-center text-lg">
          {categoryName}
        </p>
      </div>

      {/* Solapa */}
      <motion.div
        initial={false}
        animate={{ rotateX: open ? 180 : 0, zIndex: open ? 5 : 25 }}
        transition={{ duration: 0.6, ease: 'easeInOut', zIndex: { delay: open ? 0.3 : 0 } }}
        style={{ transformOrigin: 'top', clipPath: 'polygon(0 0, 100% 0, 50% 62%)' }}
        className="from-gold-400 to-gold-600 absolute inset-x-0 top-0 h-full rounded-t-lg bg-gradient-to-b [backface-visibility:hidden]"
      />

      {/* Sello de lacre */}
      <motion.div
        initial={false}
        animate={
          open
            ? { scale: [1, 1.15, 0], rotate: 25, opacity: [1, 1, 0] }
            : { scale: 1, rotate: 0, opacity: 1 }
        }
        transition={{ duration: 0.4 }}
        className="absolute top-[52%] left-1/2 z-[26] flex size-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-red-600 to-red-900 shadow-[inset_0_-4px_8px_rgba(0,0,0,0.4),0_4px_10px_rgba(0,0,0,0.5)] ring-4 ring-red-800/60"
      >
        <span className="font-display text-2xl text-red-200/90">VA</span>
      </motion.div>
    </div>
  )
}
