import React, { useEffect, useRef } from "react";

// Full-screen seamless looping HD Spatial Glass video background + interactive 60fps cursor particle canvas.
export default function SpatialBackdrop({ videoEnabled = true }) {
  const canvasRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (videoEnabled) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [videoEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: width * 0.5, y: height * 0.35, active: false };

    const count = Math.min(48, Math.max(24, Math.floor((width * height) / 36000)));
    const colors = [
      "rgba(0, 113, 227, 0.32)",
      "rgba(14, 165, 233, 0.32)",
      "rgba(99, 102, 241, 0.26)",
      "rgba(52, 199, 89, 0.24)",
    ];

    const nodes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.55,
      vy: (Math.random() - 0.5) * 0.55,
      r: 1.8 + Math.random() * 2.6,
      color: colors[i % colors.length],
    }));

    function onResize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    function onMouseMove(e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    }

    function onMouseLeave() {
      mouse.active = false;
    }

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mouseleave", onMouseLeave);

    function draw() {
      ctx.clearRect(0, 0, width, height);

      // Soft interactive cursor spotlight aura
      if (mouse.active) {
        const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 260);
        grad.addColorStop(0, "rgba(0, 113, 227, 0.08)");
        grad.addColorStop(0.5, "rgba(56, 189, 248, 0.04)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 260, 0, Math.PI * 2);
        ctx.fill();
      }

      // Move nodes & interact smoothly with cursor
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;

        if (n.x < -20) n.x = width + 20;
        if (n.x > width + 20) n.x = -20;
        if (n.y < -20) n.y = height + 20;
        if (n.y > height + 20) n.y = -20;

        if (mouse.active) {
          const dx = n.x - mouse.x;
          const dy = n.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 165) {
            const force = (165 - dist) / 165;
            n.x += (dx / dist) * force * 1.45;
            n.y += (dy / dist) * force * 1.45;
          }
        }
      }

      // Draw faint futuristic spatial mesh links
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 145) {
            const alpha = (1 - dist / 145) * 0.14;
            ctx.strokeStyle = `rgba(0, 113, 227, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // Link to cursor when close
        if (mouse.active) {
          const mDist = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (mDist < 175) {
            const alpha = (1 - mDist / 175) * 0.22;
            ctx.strokeStyle = `rgba(14, 165, 233, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }

      // Draw luminous glass particles
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(draw);
    }

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#eef3fa]">
      {/* Seamless Looping 720p Apple Spatial Glass Video Background */}
      <video
        ref={videoRef}
        src="/bg-spatial.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
          videoEnabled ? "opacity-90" : "opacity-0"
        }`}
      />

      {/* Fallback Morphing Aurora Blobs (visible when video is paused or loading) */}
      <div className="aurora-blob-1 absolute -top-28 -left-24 h-[34rem] w-[34rem] rounded-full bg-gradient-to-br from-[#0071E3]/16 via-[#38BDF8]/14 to-transparent blur-3xl" />
      <div className="aurora-blob-2 absolute top-[12%] -right-28 h-[32rem] w-[32rem] rounded-full bg-gradient-to-bl from-[#6366F1]/14 via-[#0EA5E9]/12 to-transparent blur-3xl" />

      {/* Subtle Pearl Luminous Veil for Effortless Apple Contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-white/15 to-white/30" />

      {/* Live 60fps Interactive Spatial Particle Mesh Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

