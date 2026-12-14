interface AdSlotProps {
  variant: 'top' | 'bottom';
}

export function AdSlot({ variant }: AdSlotProps) {
  const sizeClasses =
    variant === 'top'
      ? 'w-full max-w-[320px] sm:max-w-[468px] md:max-w-[728px] min-h-[50px] md:min-h-[90px]'
      : 'w-full max-w-[320px] sm:max-w-[468px] md:max-w-[728px] min-h-[50px] md:min-h-[90px]';

  return (
    <aside
      aria-label="Advertisement"
      className={`no-print print:hidden my-6 mx-auto ${sizeClasses} rounded-lg border border-dashed border-[#E2DFD7] dark:border-[#2C3535] bg-[#FDFCFA]/60 dark:bg-[#1C2222]/60 flex items-center justify-center px-3 overflow-hidden`}
    >
      <span className="text-[11px] font-mono text-[#5F6662]/70 dark:text-[#94A09F]/70 select-none text-center truncate">
        {variant === 'top' ? 'Responsive Display Slot · 728×90 / 320×50' : 'Responsive Display Slot · 728×90'}
      </span>
    </aside>
  );
}
