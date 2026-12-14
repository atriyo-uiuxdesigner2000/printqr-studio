import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'dpi',
    question: 'How does 300 DPI sizing calculate exact pixels?',
    answer:
      'Commercial print shops expect 300 pixels per inch (118.11 pixels per cm). For example, a 5 cm sticker exports at 591 × 591 px so lines stay razor-sharp without blurry upscaling.',
  },
  {
    id: 'quiet-zone',
    question: 'What is a Quiet Zone and why does it matter?',
    answer:
      'The Quiet Zone is the blank margin around the QR pattern. Camera scanners use it to separate the code from nearby text or sticker edges. Standard (4 modules) is recommended for reliable scanning.',
  },
  {
    id: 'a4-print',
    question: 'How do I print A4 Sticker Sheets or Table Tents cleanly?',
    answer:
      'Click "Print / Save A4 PDF" in the Print Studio tab. In your browser print dialog, choose Paper Size: A4, Scale: 100% (Actual Size), and turn off Headers and Footers.',
  },
  {
    id: 'privacy',
    question: 'Are my links, CSV lists, or scanned images uploaded anywhere?',
    answer:
      'Never. QR generation, ZIP packaging, 300 DPI canvas rendering, and jsQR image decoding all run 100% locally inside your browser tab with zero network requests.',
  },
];

export function FaqAccordion() {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section
      aria-label="Frequently Asked Questions"
      className="no-print bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535] rounded-xl overflow-hidden"
    >
      <div className="px-4 sm:px-6 py-4 border-b border-[#E2DFD7] dark:border-[#2C3535]">
        <h2 className="text-sm font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
          Print & Privacy Notes
        </h2>
      </div>

      <div className="divide-y divide-[#E2DFD7] dark:divide-[#2C3535]">
        {FAQ_ITEMS.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="w-full min-h-[48px] px-4 sm:px-6 py-3 text-left flex items-center justify-between gap-4 hover:bg-[#F5F4F0]/60 dark:hover:bg-[#141818]/60 transition-colors cursor-pointer"
              >
                <span className="text-sm font-medium text-[#1F2421] dark:text-[#E8ECEB]">
                  {item.question}
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-[#5F6662] dark:text-[#94A09F] transition-transform duration-150 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-4 sm:px-6 pb-4 text-xs sm:text-sm leading-relaxed text-[#5F6662] dark:text-[#94A09F]">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
