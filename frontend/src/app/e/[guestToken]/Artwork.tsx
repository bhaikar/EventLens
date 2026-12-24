import type { PublicEvent } from "@/lib/event-api";
import { Cover } from "@/components/Cover";

export function Artwork({ theme, demo }: { theme: PublicEvent["coverTheme"]; demo: boolean }) {
  if (!demo) return <Cover theme={theme}/>;
  return <svg className="cover" viewBox="0 0 600 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="evening" x2=".17" y2="1">
        <stop stopColor="#4d4bb3"/><stop offset=".35" stopColor="#ec8b96"/>
        <stop offset=".59" stopColor="#ffc77c"/><stop offset="1" stopColor="#803661"/>
      </linearGradient>
      <linearGradient id="silk"><stop stopColor="#ffe8a6"/><stop offset=".32" stopColor="#ff823f"/><stop offset="1" stopColor="#9e234d"/></linearGradient>
      <g id="flight">
        <path fill="#3c2044" d="M-14 68h28l-5 23h-18z"/>
        <path fill="url(#silk)" d="M-15 74C-31 36-96 0-71-69C-45-132 47-132 71-69C96 0 31 36 15 74Z"/>
        <path fill="#ffdfa0" d="M-7 73C-48 10-60-79 0-117C-32-78-30-12 0 73M7 73C48 10 60-79 0-117C70-92 79-14 7 73"/>
        <path fill="#4c204d" opacity=".34" d="M0-117C72-113 104-36 44 26L15 74H1C50-5 48-69 0-117Z"/>
      </g>
    </defs>
    <rect width="600" height="620" fill="url(#evening)"/>
    <circle cx="183" cy="299" r="92" fill="#ffe2a0"/>
    <path d="M0 325L82 293L162 332L251 306L288 320L427 265L546 324L600 301V620H0" fill="#be5872"/>
    <path d="M0 300Q107 314 256 394Q437 310 600 351V620H0" fill="#7d416e"/>
    <path d="M0 372Q174 331 305 403Q512 391 600 343V620H0" fill="#452e60"/>
    <path d="M0 400Q277 504 600 403V620H0" fill="#241d48"/>
    <use href="#flight" transform="translate(396 191) scale(1.05) rotate(10)"/>
    <use href="#flight" transform="translate(140 165) scale(.39) rotate(-7)"/>
    <use href="#flight" transform="translate(286 267) scale(.21)"/>
    <use href="#flight" transform="translate(516 259) scale(.28)"/>
  </svg>;
}
