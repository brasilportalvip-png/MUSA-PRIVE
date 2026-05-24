import React from 'react';

export default function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative w-10 h-10 flex items-center justify-center">
        {/* Glow effect */}
        <div className="absolute inset-0 bg-musa-pink/20 blur-xl rounded-full" />
        
        {/* Animated background rings */}
        <div className="absolute inset-0 border border-musa-gold/20 rounded-xl rotate-45 animate-[spin_10s_linear_infinite]" />
        <div className="absolute inset-0 border border-musa-pink/20 rounded-xl -rotate-12 animate-[spin_15s_linear_infinite]" />
        
        {/* Main logo mark */}
        <div className="relative w-8 h-8 bg-black border-2 border-musa-gold rounded-xl flex items-center justify-center transform hover:rotate-12 transition-transform duration-500 shadow-lg shadow-musa-gold/10">
          <span className="text-musa-gold font-serif italic font-bold text-xl leading-none select-none">M</span>
          {/* Sparkles */}
          <div className="absolute -top-1 -right-1 w-2 h-2 bg-musa-pink rounded-full blur-[1px] animate-pulse" />
        </div>
      </div>
      
      <div className="flex flex-col">
        <span className="text-white font-serif italic text-xl tracking-tighter leading-none">
          Musa<span className="text-musa-gold ml-1">Privê</span>
        </span>
        <span className="text-[8px] text-gray-500 uppercase tracking-[0.3em] font-black leading-none mt-1">
          Luxury Experience
        </span>
      </div>
    </div>
  );
}
