export function AuthHeroIllustration() {
  return (
    <svg
      viewBox="0 0 420 260"
      className="w-full h-auto max-w-[380px] mx-auto drop-shadow-[0_18px_36px_rgba(21,15,54,0.45)]"
      role="img"
      aria-label="Illustration of career growth tools, skills, and AI guidance"
    >
      <defs>
        <linearGradient id="jd-screen-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9BE8F5" />
          <stop offset="100%" stopColor="#6EC1F0" />
        </linearGradient>
        <linearGradient id="jd-card-coral" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F2A58E" />
          <stop offset="100%" stopColor="#E88FA8" />
        </linearGradient>
      </defs>

      {/* Organic Wavy Background Blobs */}
      <path
        d="M52 178 C22 128, 56 54, 134 46 C206 38, 224 14, 296 28 C372 42, 396 122, 366 184 C338 242, 240 248, 168 232 C104 218, 76 218, 52 178 Z"
        fill="#3A3270"
        opacity="0.72"
      />
      <circle cx="72" cy="72" r="14" fill="#F6C177" opacity="0.88" />
      <circle cx="352" cy="64" r="9" fill="#9BE8F5" opacity="0.75" />
      <circle cx="366" cy="196" r="16" fill="#E88FA8" opacity="0.55" />

      {/* Main Laptop Frame */}
      <rect
        x="88"
        y="76"
        width="238"
        height="146"
        rx="18"
        fill="#2B2457"
        stroke="#9BE8F5"
        strokeWidth="2.5"
      />
      <rect x="102" y="90" width="210" height="114" rx="10" fill="#4B4286" />
      <path d="M62 224 H352 C352 234 342 240 328 240 H86 C72 240 62 234 62 224 Z" fill="#6EC1F0" opacity="0.9" />
      <rect x="182" y="224" width="50" height="5" rx="2.5" fill="#2B2457" opacity="0.65" />

      {/* Inside Screen UI Blocks */}
      <rect x="114" y="102" width="112" height="14" rx="7" fill="url(#jd-screen-grad)" />
      <rect x="114" y="124" width="144" height="8" rx="4" fill="#E4E0FF" opacity="0.7" />
      <rect x="114" y="138" width="96" height="8" rx="4" fill="#E4E0FF" opacity="0.45" />

      {/* Mini Progress Tiles inside Screen */}
      <rect x="114" y="156" width="54" height="36" rx="8" fill="#3A3270" stroke="#6EC1F0" strokeWidth="1.5" />
      <rect x="176" y="156" width="54" height="36" rx="8" fill="#3A3270" stroke="#F6C177" strokeWidth="1.5" />
      <rect x="238" y="156" width="60" height="36" rx="8" fill="#3A3270" stroke="#E88FA8" strokeWidth="1.5" />
      <circle cx="141" cy="174" r="9" fill="#9BE8F5" />
      <rect x="188" y="168" width="30" height="6" rx="3" fill="#F6C177" />
      <rect x="188" y="178" width="20" height="5" rx="2.5" fill="#E4E0FF" opacity="0.7" />
      <rect x="250" y="168" width="36" height="6" rx="3" fill="#E88FA8" />
      <rect x="250" y="178" width="24" height="5" rx="2.5" fill="#9BE8F5" opacity="0.75" />

      {/* Floating Megaphone / Broadcast Card (Reference 1 nod) */}
      <g transform="translate(268, 42)">
        <rect x="0" y="0" width="94" height="64" rx="16" fill="url(#jd-card-coral)" />
        <path
          d="M28 38 L52 24 L52 46 L28 38 Z"
          fill="#2B2457"
        />
        <rect x="52" y="22" width="8" height="26" rx="3" fill="#F6C177" />
        <line x1="68" y1="22" x2="77" y2="16" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        <line x1="70" y1="34" x2="82" y2="34" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        <line x1="68" y1="46" x2="77" y2="52" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* Floating Skill Badge */}
      <g transform="translate(46, 124)">
        <rect x="0" y="0" width="76" height="44" rx="14" fill="#3A3270" stroke="#F6C177" strokeWidth="2" />
        <circle cx="20" cy="22" r="9" fill="#F6C177" />
        <rect x="35" y="15" width="28" height="6" rx="3" fill="#FFFFFF" />
        <rect x="35" y="25" width="20" height="5" rx="2.5" fill="#9BE8F5" />
      </g>
    </svg>
  );
}

export function EmptyStateIllustration({
  accent = "aqua",
}: {
  accent?: "aqua" | "coral" | "yellow";
}) {
  const primary =
    accent === "coral"
      ? "#F2A58E"
      : accent === "yellow"
      ? "#F6C177"
      : "#9BE8F5";

  return (
    <svg
      viewBox="0 0 180 120"
      className="w-40 h-auto mx-auto"
      aria-hidden="true"
    >
      <path
        d="M28 76 C14 48, 38 18, 86 20 C134 22, 162 42, 152 78 C142 110, 82 112, 52 102 C36 96, 36 90, 28 76 Z"
        fill="#3A3270"
        opacity="0.8"
      />
      <circle cx="38" cy="34" r="7" fill="#F6C177" opacity="0.85" />
      <circle cx="146" cy="36" r="5" fill="#E88FA8" opacity="0.85" />
      <rect
        x="52"
        y="34"
        width="76"
        height="54"
        rx="14"
        fill="#4B4286"
        stroke={primary}
        strokeWidth="2.5"
      />
      <rect x="64" y="48" width="38" height="7" rx="3.5" fill={primary} />
      <rect x="64" y="61" width="52" height="5" rx="2.5" fill="#E4E0FF" opacity="0.65" />
      <rect x="64" y="71" width="34" height="5" rx="2.5" fill="#E4E0FF" opacity="0.45" />
    </svg>
  );
}
