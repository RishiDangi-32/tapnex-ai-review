import { useEffect, useState } from 'react';

// Shared Spring & Easing Presets
export const SPRING_DEFAULT = { type: 'spring', stiffness: 300, damping: 22 };
export const SPRING_SNAPPY = { type: 'spring', stiffness: 380, damping: 26 };
export const SPRING_SOFT = { type: 'spring', stiffness: 250, damping: 24 };
export const SPRING_POP = { type: 'spring', stiffness: 420, damping: 16 };
export const REDUCED_TRANSITION = { duration: 0.01 };

export const TAB_GLIDER_ID = 'tab-glider';
export const LANG_PILL_ID = 'lang-active-pill';
export const MOOD_GLOW_ID = 'mood-active-glow';

// Detect fine pointer hover support so touch devices do not trigger sticky hover states
export function useCanHover() {
  const [canHover, setCanHover] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setCanHover(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return canHover;
}

// 1. Page Load Staggered Entrance
export function getPageContainerVariants(reduced) {
  return {
    hidden: {},
    visible: {
      transition: reduced
        ? { staggerChildren: 0 }
        : { staggerChildren: 0.09, delayChildren: 0.04 },
    },
  };
}

export function getHeaderVariants(reduced) {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: { duration: 0.15 } },
    };
  }
  return {
    hidden: { opacity: 0, y: -16 },
    visible: { opacity: 1, y: 0, transition: SPRING_SOFT },
  };
}

export function getProfileSlideUpVariants(reduced) {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: { duration: 0.15 } },
    };
  }
  return {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: SPRING_DEFAULT },
  };
}

export function getHeroWordsContainerVariants(reduced) {
  return {
    hidden: {},
    visible: {
      transition: reduced ? { staggerChildren: 0 } : { staggerChildren: 0.08, delayChildren: 0.08 },
    },
  };
}

export function getHeroWordVariants(reduced) {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: { duration: 0.15 } },
    };
  }
  return {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: SPRING_DEFAULT },
  };
}

export function getReviewCardEntranceVariants(isDesktop, reduced) {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: { duration: 0.15 } },
    };
  }
  return {
    hidden: isDesktop ? { opacity: 0, x: 32 } : { opacity: 0, y: 28 },
    visible: { opacity: 1, x: 0, y: 0, transition: SPRING_DEFAULT },
  };
}

// 2. Profile Photo Animations
export function getAvatarSpringVariants(reduced) {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: REDUCED_TRANSITION },
    };
  }
  return {
    hidden: { opacity: 0, scale: 0.72 },
    visible: { opacity: 1, scale: 1, transition: SPRING_POP },
  };
}

export const AVATAR_PULSE_RING = {
  animate: {
    scale: [1, 1.07, 1],
    opacity: [0.9, 0.35, 0.9],
  },
  transition: {
    duration: 2.4,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

export const PHOTO_FADE_VARIANTS = {
  initial: { opacity: 0, scale: 0.92 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.25 } },
  exit: { opacity: 0, scale: 1.04, transition: { duration: 0.18 } },
};

// 3. Tab Switching
export function getTabPanelVariants(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.12 } },
      exit: { opacity: 0, transition: { duration: 0.1 } },
    };
  }
  return {
    initial: { opacity: 0, x: 14 },
    animate: { opacity: 1, x: 0, transition: SPRING_SNAPPY },
    exit: { opacity: 0, x: -14, transition: { duration: 0.16 } },
  };
}

// 4. Mood Picker Emoji Pop
export const MOOD_EMOJI_POP = {
  scale: [1, 1.4, 1.1],
  rotate: [0, 12, 0],
  transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
};

// 5. Topic Chips Stagger & Tick
export function getChipsContainerVariants(reduced) {
  return {
    locked: {},
    unlocked: {
      transition: reduced ? { staggerChildren: 0 } : { staggerChildren: 0.025 },
    },
  };
}

export function getChipItemVariants(reduced) {
  if (reduced) {
    return {
      locked: { opacity: 0.48 },
      unlocked: { opacity: 1, transition: REDUCED_TRANSITION },
    };
  }
  return {
    locked: { opacity: 0.48, scale: 1 },
    unlocked: {
      opacity: 1,
      scale: 1,
      transition: SPRING_SNAPPY,
    },
  };
}

export function getTickVariants(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_TRANSITION },
    };
  }
  return {
    initial: { scale: 0, opacity: 0 },
    animate: { scale: 1, opacity: 1, transition: SPRING_POP },
    exit: { scale: 0, opacity: 0, transition: { duration: 0.12 } },
  };
}

// 6. Review Preview Expand, Star Fill, Text Crossfade
export function getPreviewExpandVariants(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_TRANSITION },
    };
  }
  return {
    initial: { height: 0, opacity: 0 },
    animate: { height: 'auto', opacity: 1, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
    exit: { height: 0, opacity: 0, transition: { duration: 0.2 } },
  };
}

export function getPreviewTextCrossfadeVariants(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_TRANSITION },
    };
  }
  return {
    initial: { opacity: 0, y: 4 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.2 } },
    exit: { opacity: 0, y: -4, transition: { duration: 0.14 } },
  };
}

// 8. CTA Shimmer & Ready Pulse
export const CTA_SHIMMER_ANIMATE = {
  x: ['-120%', '260%'],
};

export const CTA_SHIMMER_TRANSITION = {
  duration: 1.35,
  repeat: Infinity,
  repeatDelay: 1.5,
  ease: 'easeInOut',
};

// 10. Success View Enter, SVG Check Draw & Staggered Buttons
export function getSuccessViewVariants(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_TRANSITION },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.94, y: 14 },
    animate: { opacity: 1, scale: 1, y: 0, transition: SPRING_DEFAULT },
    exit: { opacity: 0, scale: 0.96, transition: { duration: 0.18 } },
  };
}

export const SUCCESS_STAGGER_CONTAINER = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08, delayChildren: 0.18 },
  },
};

export const SUCCESS_STAGGER_ITEM = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: SPRING_DEFAULT },
};

// 11. Toast Variants
export function getToastVariants(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_TRANSITION },
      exit: { opacity: 0, transition: REDUCED_TRANSITION },
    };
  }
  return {
    initial: { opacity: 0, y: 40, scale: 0.94 },
    animate: { opacity: 1, y: 0, scale: 1, transition: SPRING_SNAPPY },
    exit: { opacity: 0, y: 24, scale: 0.96, transition: { duration: 0.18 } },
  };
}

// 14. Scroll In-View Reveal
export function getScrollRevealProps(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      whileInView: { opacity: 1 },
      viewport: { once: true },
      transition: REDUCED_TRANSITION,
    };
  }
  return {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.2 },
    transition: SPRING_DEFAULT,
  };
}
