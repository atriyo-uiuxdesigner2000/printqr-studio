import { useEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  text: string;
  label?: string;
  align?: 'left' | 'right' | 'center';
}

export function InfoTooltip({ text, label = 'More info', align = 'center' }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'left'
        ? 'left-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={label}
        aria-expanded={open}
        className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[#5F6662] dark:text-[#94A09F] hover:text-[#1E6B6B] dark:hover:text-[#4CA6A6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E6B6B] transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute bottom-full mb-2 ${alignClass} z-40 w-60 max-w-[calc(100vw-2rem)] p-2.5 rounded-lg text-xs leading-relaxed bg-[#1F2421] dark:bg-[#242C2C] text-[#FDFCFA] dark:text-[#E8ECEB] border border-[#2C3535] shadow-md pointer-events-none`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
