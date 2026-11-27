'use client';
import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function Template({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return <motion.div initial={reduce ? false : { opacity: 0, filter: 'blur(5px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ duration: reduce ? 0 : 0.28, ease: 'easeOut' }}>{children}</motion.div>;
}
