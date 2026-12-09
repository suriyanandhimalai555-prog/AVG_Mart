import React from "react";
import Logo from "../assets/logo.png";

export const EcommerceLoader = ({ message = "Processing..." }) => (
  <div role="status" aria-live="polite" className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-2xl bg-white/95 p-6 text-center backdrop-blur-sm">
    <style>{`
      @keyframes avg-bar { 0% { transform: translateX(-100%); } 100% { transform: translateX(250%); } }
      @keyframes avg-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
      .avg-bar { animation: avg-bar 1.2s ease-in-out infinite; }
      .avg-float { animation: avg-float 1.6s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) { .avg-bar, .avg-float { animation: none; } }
    `}</style>

    <div className="relative flex h-20 w-20 items-center justify-center">
      <div className="absolute inset-0 rounded-full border-[3px] border-primary/10" />
      <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-r-primary border-t-accent" />
      <img src={Logo} alt="" className="avg-float h-9 w-9 object-contain" />
    </div>

    <p className="mt-5 text-sm font-bold text-primary">{message}</p>
    <div className="mt-3 h-1 w-32 overflow-hidden rounded-full bg-primary/10">
      <div className="avg-bar h-full w-2/5 rounded-full bg-accent" />
    </div>
  </div>
);

export const ButtonCartLoader = ({ text = "Processing..." }) => (
  <span className="flex items-center justify-center gap-2">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
    <span className="font-bold">{text}</span>
  </span>
);

export default EcommerceLoader;
