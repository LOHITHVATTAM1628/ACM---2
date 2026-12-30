import React from 'react';
import { Users, ArrowRight, ArrowUpRight } from 'lucide-react';

const WhatsAppIcon = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
    <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
  </svg>
);

const InstagramIcon = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const LinkedInIcon = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const SOCIAL_LINKS = [
  {
    name: 'WhatsApp Community',
    description: 'Join our WhatsApp community.',
    cta: 'Join Community',
    url: 'https://chat.whatsapp.com/KRZuoygqx8tBP7MXv8JMP7',
    ariaLabel: 'Join our WhatsApp community (opens in a new tab)',
    Icon: WhatsAppIcon,
    iconWrapClass: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#16A34A]',
  },
  {
    name: 'Instagram',
    description: 'Follow ACM MBU on Instagram.',
    cta: 'Follow Us',
    url: 'https://www.instagram.com/acm_mbu/',
    ariaLabel: 'Follow ACM MBU on Instagram (opens in a new tab)',
    Icon: InstagramIcon,
    iconWrapClass: 'bg-gradient-to-br from-[#FDF2F8] to-[#F5F3FF] border-[#FBCFE8] text-[#E1306C]',
  },
  {
    name: 'LinkedIn',
    description: 'Connect with ACM MBU on LinkedIn.',
    cta: 'Connect With Us',
    url: 'https://linkedin.com/company/acm-student-chapter-club/',
    ariaLabel: 'Connect with ACM MBU on LinkedIn (opens in a new tab)',
    Icon: LinkedInIcon,
    iconWrapClass: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A66C2]',
  },
];

const StayConnectedCard = ({ className = '', style }) => {
  return (
    <section
      aria-labelledby="stay-connected-heading"
      className={`mbu-enter rounded-[20px] bg-white border border-[#EAE6F7] shadow-[0_4px_20px_-4px_rgba(109,40,217,0.06),0_1px_3px_rgba(25,22,59,0.04)] p-5 sm:p-6 space-y-4 ${className}`}
      style={style}
    >
      {/* Header */}
      <div className="flex items-center gap-3 pb-3.5 border-b border-[#F3F0FC]">
        <div className="w-9 h-9 rounded-xl bg-[#F5F3FF] border border-[#E2D9FD] text-[#6D28D9] flex items-center justify-center shrink-0">
          <Users className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2
            id="stay-connected-heading"
            className="font-display text-lg font-bold text-[#19163B] leading-tight"
          >
            Stay Connected with ACM MBU
          </h2>
          <p className="text-[13px] text-[#6B7280] mt-0.5">
            Join our community and follow us for the latest updates, events and opportunities.
          </p>
        </div>
      </div>

      {/* Social Media Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {SOCIAL_LINKS.map((item) => {
          const IconComponent = item.Icon;
          return (
            <a
              key={item.name}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={item.ariaLabel}
              className="group rounded-2xl border border-[#EAE6F7] bg-[#FAF9FF]/70 hover:bg-white hover:border-[#DDD6FE] shadow-[0_1px_2px_rgba(25,22,59,0.03)] hover:shadow-[0_8px_20px_-6px_rgba(109,40,217,0.12)] hover:-translate-y-0.5 transition-all duration-200 p-4 flex flex-col justify-between gap-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] focus-visible:ring-offset-2"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${item.iconWrapClass}`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <ArrowUpRight
                    className="w-4 h-4 text-[#9CA3AF] group-hover:text-[#6D28D9] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 shrink-0"
                    aria-hidden="true"
                  />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#19163B] leading-snug">
                    {item.name}
                  </h3>
                  <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#F3F0FC] flex items-center justify-between text-xs font-semibold text-[#6D28D9] group-hover:text-[#5B21B6] transition-colors">
                <span>{item.cta}</span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
};

export default StayConnectedCard;
