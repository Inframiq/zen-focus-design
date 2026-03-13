import { motion } from "framer-motion";

const ChibiMonk = () => {
  return (
    <div className="absolute top-0 right-0 w-40 h-52 pointer-events-none select-none">
      <svg
        viewBox="0 0 160 208"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <radialGradient id="mainGlow" cx="50%" cy="58%" r="50%">
            <stop offset="0%"   stopColor="hsl(46 96% 72%)"  stopOpacity="0.6"  />
            <stop offset="48%"  stopColor="hsl(44 88% 60%)"  stopOpacity="0.25" />
            <stop offset="100%" stopColor="hsl(44 80% 55%)"  stopOpacity="0"    />
          </radialGradient>
          <radialGradient id="coreGlow" cx="50%" cy="58%" r="30%">
            <stop offset="0%"   stopColor="hsl(50 100% 84%)" stopOpacity="0.65" />
            <stop offset="100%" stopColor="hsl(46 96% 68%)"  stopOpacity="0"    />
          </radialGradient>
          <linearGradient id="robeGrad" x1="30%" y1="0%" x2="70%" y2="100%">
            <stop offset="0%"   stopColor="hsl(34 92% 58%)" />
            <stop offset="100%" stopColor="hsl(24 84% 43%)" />
          </linearGradient>
          <linearGradient id="robeDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%"   stopColor="hsl(26 82% 44%)" />
            <stop offset="100%" stopColor="hsl(20 76% 36%)" />
          </linearGradient>
          <linearGradient id="headGrad" x1="30%" y1="0%" x2="70%" y2="100%">
            <stop offset="0%"   stopColor="hsl(24 68% 78%)" />
            <stop offset="100%" stopColor="hsl(20 58% 66%)" />
          </linearGradient>
          <linearGradient id="petalOuter" x1="50%" y1="100%" x2="50%" y2="0%">
            <stop offset="0%"   stopColor="hsl(36 90% 40%)" />
            <stop offset="55%"  stopColor="hsl(44 96% 58%)" />
            <stop offset="100%" stopColor="hsl(50 98% 76%)" />
          </linearGradient>
          <linearGradient id="petalInner" x1="50%" y1="100%" x2="50%" y2="0%">
            <stop offset="0%"   stopColor="hsl(42 88% 54%)" />
            <stop offset="100%" stopColor="hsl(52 96% 82%)" />
          </linearGradient>
          <radialGradient id="lotusGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%"   stopColor="hsl(46 96% 72%)" stopOpacity="0.65" />
            <stop offset="100%" stopColor="hsl(44 90% 62%)"  stopOpacity="0"   />
          </radialGradient>
        </defs>

        {/* ── MAIN DIVINE AURA ── */}
        <motion.ellipse cx="80" cy="122" rx="72" ry="76"
          fill="url(#mainGlow)"
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "80px 122px" }}
        />
        <motion.ellipse cx="80" cy="122" rx="50" ry="54"
          fill="url(#coreGlow)"
          animate={{ scale: [1, 1.13, 1] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "80px 122px" }}
        />

        {/* ── ROTATING MANDALA RINGS ── */}
        {[52, 40].map((r, i) => (
          <motion.circle key={r} cx="80" cy="122" r={r}
            stroke="hsl(44 86% 66%)"
            strokeWidth={i === 0 ? "0.7" : "0.5"}
            strokeDasharray={i === 0 ? "4 8" : "2.5 6"}
            fill="none" opacity="0.3"
            animate={{ rotate: i === 0 ? 360 : -360 }}
            transition={{ duration: i === 0 ? 26 : 18, repeat: Infinity, ease: "linear" }}
            style={{ transformOrigin: "80px 122px" }}
          />
        ))}

        {/* ── GOLDEN LIGHT RAYS ── */}
        {Array.from({ length: 12 }, (_, i) => i * 30).map((deg, i) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <motion.line key={deg}
              x1={80 + Math.cos(rad) * 20} y1={122 + Math.sin(rad) * 20}
              x2={80 + Math.cos(rad) * 56} y2={122 + Math.sin(rad) * 56}
              stroke="hsl(46 92% 68%)"
              strokeWidth={i % 3 === 0 ? "1.0" : "0.45"}
              strokeLinecap="round"
              animate={{ opacity: i % 3 === 0 ? [0.25, 0.52, 0.25] : [0.07, 0.18, 0.07] }}
              transition={{ duration: 3 + (i % 4) * 0.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.15 }}
            />
          );
        })}

        {/* ── GOLDEN LOTUS ── */}
        <motion.ellipse cx="80" cy="192" rx="32" ry="9"
          fill="url(#lotusGlow)"
          animate={{ scaleX: [1, 1.2, 1], opacity: [0.45, 0.85, 0.45] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "80px 192px" }}
        />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <motion.ellipse key={`lo${deg}`}
            cx="80" cy="180" rx="6.5" ry="12"
            fill="url(#petalOuter)"
            stroke="hsl(36 80% 38%)" strokeWidth="0.5"
            transform={`rotate(${deg},80,192)`}
            animate={{ scaleY: [1, 1.04, 1] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut", delay: deg * 0.004 }}
          />
        ))}
        {[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((deg) => (
          <motion.ellipse key={`li${deg}`}
            cx="80" cy="185" rx="4.5" ry="8.5"
            fill="url(#petalInner)"
            stroke="hsl(46 88% 54%)" strokeWidth="0.35"
            transform={`rotate(${deg},80,192)`}
            animate={{ scaleY: [1, 1.05, 1] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut", delay: deg * 0.003 }}
          />
        ))}
        <circle cx="80" cy="192" r="7.5" fill="hsl(38 90% 50%)" />
        <circle cx="80" cy="192" r="5"   fill="hsl(44 96% 66%)" />
        <circle cx="80" cy="192" r="2.8" fill="hsl(50 98% 82%)" />
        <circle cx="80" cy="192" r="1.1" fill="hsl(38 82% 46%)" />

        {/* ── FLOATING MONK VECTOR FIGURE ── */}
        <motion.g
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* ROBE BACK SHADOW (depth layer) */}
          <path
            d="M 62,101 Q 44,110 42,132 Q 40,154 50,169 Q 64,178 80,179 Q 96,178 110,169 Q 120,154 118,132 Q 116,110 98,101 Q 89,97 80,97 Q 71,97 62,101 Z"
            fill="hsl(24 82% 42%)"
          />

          {/* ROBE MAIN BODY */}
          <path
            d="M 67,100 Q 53,107 51,128 Q 49,150 57,164 Q 67,174 80,175 Q 93,174 103,164 Q 111,150 109,128 Q 107,107 93,100 Q 87,97 80,97 Q 73,97 67,100 Z"
            fill="url(#robeGrad)"
          />

          {/* ROBE CENTER FOLD */}
          <path
            d="M 76,100 Q 73,122 75,152 Q 77,163 80,167 Q 83,163 85,152 Q 87,122 84,100"
            fill="hsl(24 78% 40%)"
            opacity="0.45"
          />

          {/* LEFT SHOULDER DRAPE */}
          <path
            d="M 67,100 Q 52,107 47,122 Q 43,138 46,152 Q 51,163 60,166"
            fill="url(#robeDark)"
            stroke="hsl(22 72% 36%)" strokeWidth="0.5"
          />

          {/* RIGHT SHOULDER DRAPE */}
          <path
            d="M 93,100 Q 108,107 113,122 Q 117,138 114,152 Q 109,163 100,166"
            fill="url(#robeDark)"
            stroke="hsl(22 72% 36%)" strokeWidth="0.5"
          />

          {/* CROSS-LEGGED ROBE BASE */}
          <path
            d="M 46,156 Q 48,164 60,169 Q 70,174 80,175 Q 90,174 100,169 Q 112,164 114,156 Q 106,151 80,150 Q 54,151 46,156 Z"
            fill="hsl(26 84% 46%)"
          />

          {/* LEFT FOOT */}
          <ellipse cx="53" cy="169" rx="12" ry="6" fill="hsl(22 60% 70%)" />
          <path d="M 43,167 Q 48,173 57,171" stroke="hsl(22 50% 58%)" strokeWidth="0.7" fill="none" opacity="0.5" strokeLinecap="round"/>

          {/* RIGHT FOOT */}
          <ellipse cx="107" cy="169" rx="12" ry="6" fill="hsl(22 60% 70%)" />
          <path d="M 117,167 Q 112,173 103,171" stroke="hsl(22 50% 58%)" strokeWidth="0.7" fill="none" opacity="0.5" strokeLinecap="round"/>

          {/* HANDS IN MUDRA */}
          <ellipse cx="70" cy="157" rx="11" ry="7" fill="hsl(22 62% 72%)" />
          <ellipse cx="90" cy="157" rx="11" ry="7" fill="hsl(22 62% 72%)" />
          <path d="M 62,155 Q 66,158 70,157" stroke="hsl(22 46% 57%)" strokeWidth="0.8" fill="none" opacity="0.6" strokeLinecap="round"/>
          <path d="M 98,155 Q 94,158 90,157" stroke="hsl(22 46% 57%)" strokeWidth="0.8" fill="none" opacity="0.6" strokeLinecap="round"/>
          <ellipse cx="80" cy="159" rx="5" ry="3.5" fill="hsl(22 56% 67%)" opacity="0.6"/>

          {/* NECK */}
          <path
            d="M 75,95 L 74,101 Q 80,103 86,101 L 85,95 Q 83,93 80,93 Q 77,93 75,95 Z"
            fill="hsl(22 62% 73%)"
          />

          {/* HEAD */}
          <circle cx="80" cy="70" r="24" fill="url(#headGrad)" />

          {/* HEAD SHADOW */}
          <ellipse cx="80" cy="91" rx="11" ry="3.5" fill="hsl(22 52% 58%)" opacity="0.22"/>

          {/* LEFT EAR */}
          <ellipse cx="56.5" cy="72" rx="4.2" ry="5.5" fill="hsl(22 58% 68%)" />
          <ellipse cx="57"   cy="72" rx="2.2" ry="3.2" fill="hsl(22 48% 60%)" opacity="0.35"/>

          {/* RIGHT EAR */}
          <ellipse cx="103.5" cy="72" rx="4.2" ry="5.5" fill="hsl(22 58% 68%)" />
          <ellipse cx="103"   cy="72" rx="2.2" ry="3.2" fill="hsl(22 48% 60%)" opacity="0.35"/>

          {/* SHAVED HEAD (dark cap, subtle) */}
          <path
            d="M 58,62 Q 60,46 80,44 Q 100,46 102,62 Q 100,53 80,51 Q 60,53 58,62 Z"
            fill="hsl(215 18% 22%)"
            opacity="0.78"
          />

          {/* EYEBROWS */}
          <path d="M 66,65 Q 70.5,62.5 75,63.5" stroke="hsl(215 20% 28%)" strokeWidth="1.3" fill="none" strokeLinecap="round"/>
          <path d="M 85,63.5 Q 89.5,62.5 94,65"  stroke="hsl(215 20% 28%)" strokeWidth="1.3" fill="none" strokeLinecap="round"/>

          {/* CLOSED EYES (meditation) */}
          <path d="M 65.5,70 Q 70.5,74 75,70"    stroke="hsl(20 38% 30%)" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
          <path d="M 85,70  Q 89.5,74 94.5,70"    stroke="hsl(20 38% 30%)" strokeWidth="1.8" fill="none" strokeLinecap="round"/>

          {/* NOSE */}
          <path d="M 77.5,76 Q 80,79 82.5,76" stroke="hsl(22 42% 55%)" strokeWidth="1.1" fill="none" strokeLinecap="round" opacity="0.7"/>

          {/* PEACEFUL SMILE */}
          <path d="M 74,82.5 Q 80,86.5 86,82.5" stroke="hsl(22 42% 50%)" strokeWidth="1.3" fill="none" strokeLinecap="round"/>

          {/* CHEEK BLUSH */}
          <ellipse cx="67"   cy="77" rx="5" ry="3" fill="hsl(5 65% 72%)"  opacity="0.18"/>
          <ellipse cx="93.5" cy="77" rx="5" ry="3" fill="hsl(5 65% 72%)"  opacity="0.18"/>

          {/* ROBE COLLAR DETAIL */}
          <path d="M 72,97 Q 76,101 80,102 Q 84,101 88,97" stroke="hsl(36 88% 58%)" strokeWidth="1.2" fill="none" opacity="0.6" strokeLinecap="round"/>
        </motion.g>

        {/* ── FLOATING PARTICLES ── */}
        {[
          { cx: 10,  cy: 85,  r: 2.6, col: "hsl(44 92% 68%)",  dur: 3.3, d: 0   },
          { cx: 148, cy: 75,  r: 2.1, col: "hsl(262 62% 74%)", dur: 2.9, d: 0.7 },
          { cx: 12,  cy: 52,  r: 1.7, col: "hsl(235 62% 70%)", dur: 3.9, d: 1.5 },
          { cx: 146, cy: 108, r: 2.3, col: "hsl(44 84% 70%)",  dur: 4.1, d: 0.3 },
          { cx: 8,   cy: 128, r: 1.5, col: "hsl(340 68% 76%)", dur: 3.0, d: 2.0 },
          { cx: 150, cy: 58,  r: 1.8, col: "hsl(46 90% 66%)",  dur: 3.6, d: 1.2 },
        ].map((p, i) => (
          <motion.circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill={p.col}
            animate={{ cy: [p.cy, p.cy - 9, p.cy], opacity: [0.45, 1, 0.45] }}
            transition={{ duration: p.dur, repeat: Infinity, ease: "easeInOut", delay: p.d }}
          />
        ))}

        {/* ── SPARKLES ── */}
        {[
          { x: 136, y: 20,  col: "hsl(46 98% 68%)",  d: 0.4, dur: 2.3 },
          { x: 14,  y: 28,  col: "hsl(262 65% 76%)", d: 1.2, dur: 2.8 },
          { x: 144, y: 145, col: "hsl(44 86% 66%)",  d: 2.0, dur: 2.9 },
          { x: 10,  y: 152, col: "hsl(235 60% 73%)", d: 0.8, dur: 2.5 },
        ].map((s, i) => (
          <motion.g key={i}
            animate={{ opacity: [0, 1, 0], scale: [0.5, 1, 0.5] }}
            transition={{ duration: s.dur, repeat: Infinity, ease: "easeInOut", delay: s.d }}
            style={{ transformOrigin: `${s.x}px ${s.y}px` }}
          >
            <line x1={s.x}     y1={s.y-5}   x2={s.x}     y2={s.y+5}   stroke={s.col} strokeWidth="1.5" strokeLinecap="round" />
            <line x1={s.x-5}   y1={s.y}     x2={s.x+5}   y2={s.y}     stroke={s.col} strokeWidth="1.5" strokeLinecap="round" />
            <line x1={s.x-3.5} y1={s.y-3.5} x2={s.x+3.5} y2={s.y+3.5} stroke={s.col} strokeWidth="0.9" strokeLinecap="round" opacity="0.55" />
            <line x1={s.x+3.5} y1={s.y-3.5} x2={s.x-3.5} y2={s.y+3.5} stroke={s.col} strokeWidth="0.9" strokeLinecap="round" opacity="0.55" />
          </motion.g>
        ))}
      </svg>

      {/* Ground shadow */}
      <motion.div
        className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full"
        style={{ width: 44, height: 6, background: "hsl(235 30% 28% / 0.10)" }}
        animate={{ scaleX: [1, 0.6, 1], opacity: [0.45, 0.1, 0.45] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
};

export default ChibiMonk;
