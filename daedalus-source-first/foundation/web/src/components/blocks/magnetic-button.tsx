import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface MagneticButtonProps {
  children: ReactNode;
  strength?: number;
  maxDistance?: number;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}

/**
 * Animated button that leans toward the cursor. Adapted from a supplied component:
 * imports normalised to `framer-motion`, typed props, and the magnetic transform is
 * disabled under `prefers-reduced-motion`.
 */
export function MagneticButton({
  children,
  strength = 0.8,
  maxDistance = 100,
  className,
  onClick,
  disabled,
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const reduceMotion = useReducedMotion();

  function handleMouseMove(event: MouseEvent<HTMLButtonElement>) {
    if (reduceMotion || !ref.current) return;
    const { width, height, left, top } = ref.current.getBoundingClientRect();
    let x = (event.clientX - (left + width / 2)) * strength;
    let y = (event.clientY - (top + height / 2)) * strength;
    const distance = Math.hypot(x, y);
    if (distance > maxDistance) {
      const scale = maxDistance / distance;
      x *= scale;
      y *= scale;
    }
    setPosition({ x, y });
  }

  const engaged = position.x !== 0 || position.y !== 0;

  return (
    <motion.button
      ref={ref}
      type="button"
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPosition({ x: 0, y: 0 })}
      animate={reduceMotion ? undefined : { x: position.x, y: position.y, scale: engaged ? 1.06 : 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 15, mass: 0.5 }}
      className={cn(
        "relative inline-flex items-center justify-center rounded-full bg-primary px-8 py-3 text-sm font-medium text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      <motion.span
        animate={reduceMotion ? undefined : { x: position.x * 0.25, y: position.y * 0.25 }}
        transition={{ type: "spring", stiffness: 180, damping: 14 }}
        className="relative z-10"
      >
        {children}
      </motion.span>
    </motion.button>
  );
}

export default MagneticButton;
