import React from 'react';
import { motion } from 'framer-motion';

export function HatchPatternDefs() {
  return null;
}

/**
 * Subtle emerald live indicator dot with gentle pulse.
 */
export function RadarBeacon({ active = true }) {
  return (
    <span
      className={`live-dot ${active ? 'is-live' : 'is-off'}`}
      aria-hidden="true"
    />
  );
}

/**
 * Clean spinner icon for Scan & refresh.
 */
export function ReticleSpinner({ spinning = false, size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={spinning ? 'spin-icon' : ''}
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <polyline points="21 3 21 9 15 9" />
    </svg>
  );
}

/**
 * Clean tabular number display.
 */
export function OdometerNumber({ value }) {
  return <span className="kpi-seg-val mono tabular">{value ?? 0}</span>;
}

export function ScanWaveSpark() {
  return null;
}

export function ScanBeam() {
  return null;
}

export function SubtleFade({ children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
