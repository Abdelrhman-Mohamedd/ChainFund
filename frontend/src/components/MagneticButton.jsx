import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

// Real physics Magnetic Button: pulls smoothly toward cursor, sweeps specular sheen, and ripples on click.
export default function MagneticButton({
  children,
  className = "",
  onClick,
  type = "button",
  disabled = false,
  strength = 0.24,
  ...rest
}) {
  const ref = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 20, mass: 0.45 });
  const springY = useSpring(y, { stiffness: 320, damping: 20, mass: 0.45 });
  const [ripples, setRipples] = useState([]);

  function handleMouseMove(e) {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  }

  function handleMouseLeave() {
    x.set(0);
    y.set(0);
  }

  function handleClick(e) {
    if (disabled) return;
    const rect = ref.current?.getBoundingClientRect();
    if (rect) {
      const id = Date.now() + Math.random();
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      setRipples((prev) => [...prev.slice(-2), { id, x: rx, y: ry }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 650);
    }
    if (onClick) onClick(e);
  }

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      style={{ x: springX, y: springY }}
      whileHover={disabled ? undefined : { scale: 1.025 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className={`group relative overflow-hidden ${className}`}
      {...rest}
    >
      {/* Animated Specular Hover Sweep */}
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />

      {/* Expanding Click Ripple Rings */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="animate-ripple pointer-events-none absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/45"
          style={{ left: r.x, top: r.y }}
        />
      ))}

      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </motion.button>
  );
}

