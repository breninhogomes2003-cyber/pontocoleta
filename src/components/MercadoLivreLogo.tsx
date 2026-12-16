import React from 'react';

export function MercadoLivreLogo({ className = 'h-8 md:h-9 w-auto' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      {/* Official-style Handshake Oval Emblem */}
      <svg
        viewBox="0 0 68 48"
        className="h-full w-auto shrink-0"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <ellipse
          cx="34"
          cy="24"
          rx="32"
          ry="21.5"
          fill="#FFE600"
          stroke="#2D3277"
          strokeWidth="2.8"
        />
        <ellipse cx="34" cy="24" rx="28.5" ry="18" stroke="#2D3277" strokeWidth="1.2" />
        {/* Stylized Handshake Arms & Clasped Hands */}
        <path
          d="M11 21.5C15.5 21.5 19.5 19 23.5 16.5L29 21.5C30.5 23 33 23 34.5 21.5L39.5 17C44 19.5 49.5 21.5 56.5 21.5"
          stroke="#2D3277"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13 28.5C17.5 28.5 21.5 27 25 25L31 30C33.5 31.8 36.8 31.5 39 29.5L43.5 25.5C47.5 27.5 51.5 28.5 55 28.5"
          stroke="#2D3277"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Fingers detail */}
        <path
          d="M27.5 26.5L30.5 23.5M31 28.5L34 25.5M34.5 30L37.5 27"
          stroke="#2D3277"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <div className="flex flex-col leading-[0.92] text-[#2D3277] font-extrabold tracking-tight text-left">
        <span className="text-[15px] md:text-[17px]">mercado</span>
        <span className="text-[15px] md:text-[17px]">livre</span>
      </div>
    </div>
  );
}
