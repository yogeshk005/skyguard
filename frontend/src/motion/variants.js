export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export const SPRING_CURTAIN = {
  type: 'spring',
  stiffness: 380,
  damping: 34,
};

export const curtainVariants = {
  hidden: { opacity: 0, x: 48 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      ...SPRING_CURTAIN,
      staggerChildren: 0.035,
      delayChildren: 0.02,
    },
  },
  exit: {
    opacity: 0,
    x: 28,
    transition: { duration: 0.14, ease: 'easeIn' },
  },
};

export const sheetVariants = {
  hidden: { opacity: 0, y: 64 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      ...SPRING_CURTAIN,
      staggerChildren: 0.035,
    },
  },
  exit: {
    opacity: 0,
    y: 48,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
  },
};

export const pressProps = {
  whileTap: { scale: 0.97 },
  transition: { duration: 0.08 },
};
