import type { EventData } from "@/lib/events";

export function Cover({ theme }: { theme: EventData["cover"] }) {
  return (
    <svg
      className="cover"
      viewBox="0 0 400 200"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {theme === "Wave" && (
        <>
          <rect width="400" height="200" fill="#2538c5" />
          {Array.from({ length: 55 }, (_, i) => (
            <path
              key={i}
              stroke={i % 5 ? "#99caff" : "#d2faff"}
              strokeWidth="1.2"
              fill="none"
              d={`M-10 ${-38 + i * 6} C120 ${225 + i * 2} 239 ${-180 + i * 7} 410 ${55 + i * 2}`}
            />
          ))}
        </>
      )}
      {theme === "Sunset" && (
        <>
          <rect width="400" height="200" fill="#ffae70" />
          <circle cx="255" cy="98" r="64" fill="#fff2bc" />
          <path d="M0 80 Q105 42 222 120 T400 93 V200 H0Z" fill="#fa7946" />
          <path d="M0 179 Q100 155 266 101 T400 77 V200 H0Z" fill="#e54c2c" />
          <path d="M0 103 C160 112 282 213 400 132 V200 H0Z" fill="#a93134" />
          <path d="M0 189 Q110 138 270 200 H0Z" fill="#6a1835" />
        </>
      )}
      {theme === "Bloom" && (
        <>
          <rect width="400" height="200" fill="#09483f" />
          {Array.from({ length: 16 }, (_, i) => (
            <ellipse
              key={i}
              cx="247"
              cy="19"
              rx="24"
              ry="87"
              transform={`rotate(${i * 22.5} 247 100)`}
              fill={i % 2 ? "#a6e6a3" : "#cff584"}
            />
          ))}
          <circle cx="247" cy="100" r="37" fill="#09483f" />
          <circle cx="247" cy="100" r="26" fill="#ffc04a" />
        </>
      )}
    </svg>
  );
}
