import React, { useState, useEffect, useRef } from 'react';
import { Headset, Phone, Copy, Check } from 'lucide-react';

const CONTACTS = [
  {
    name: 'P S L Sampath Kumar',
    role: 'Chairperson',
    phone: '8985013124',
  },
  {
    name: 'Yaswanth',
    role: 'Vice Chairperson',
    phone: '8185021205',
  },
  {
    name: 'Saranya',
    role: 'Secretary',
    phone: '9493601066',
  },
  {
    name: 'Lohith',
    role: 'Web Master',
    phone: '9100521109',
  },
  {
    name: 'B. Lakshmi Priya',
    role: 'Web Team Lead',
    phone: '9030322025',
  },
];

const getInitials = (name) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const first = parts[0].replace(/[^a-zA-Z]/g, '')[0] || parts[0][0];
  const last =
    parts[parts.length - 1].replace(/[^a-zA-Z]/g, '')[0] ||
    parts[parts.length - 1][0];
  return `${first}${last}`.toUpperCase();
};

const ContactCard = ({ contacts = CONTACTS, className = '', style }) => {
  const [copiedPhone, setCopiedPhone] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (phone) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(phone);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = phone;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedPhone(phone);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopiedPhone(null);
      }, 2000);
    } catch (err) {
      console.error('Failed to copy phone number:', err);
    }
  };

  return (
    <section
      aria-labelledby="contact-us-heading"
      className={`mbu-enter rounded-[20px] bg-white border border-[#EAE6F7] shadow-[0_4px_20px_-4px_rgba(109,40,217,0.06),0_1px_3px_rgba(25,22,59,0.04)] p-5 sm:p-6 space-y-4 ${className}`}
      style={style}
    >
      {/* Header */}
      <div className="flex items-center gap-3 pb-3.5 border-b border-[#F3F0FC]">
        <div className="w-9 h-9 rounded-xl bg-[#F5F3FF] border border-[#E2D9FD] text-[#6D28D9] flex items-center justify-center shrink-0">
          <Headset className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2
            id="contact-us-heading"
            className="font-display text-lg font-bold text-[#19163B] leading-tight"
          >
            Contact Us
          </h2>
          <p className="text-[13px] text-[#6B7280] mt-0.5">
            Facing any issues? Reach out to our team.
          </p>
        </div>
      </div>

      {/* Compact 2-Column Contact Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {contacts.map((contact, idx) => {
          const isLastOdd =
            contacts.length % 2 === 1 && idx === contacts.length - 1;
          const isCopied = copiedPhone === contact.phone;

          return (
            <div
              key={contact.phone}
              className={`group rounded-xl border border-[#EAE6F7] bg-[#FAF9FF] hover:bg-[#F5F3FF]/80 hover:border-[#DDD6FE] transition-all duration-200 px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                isLastOdd ? 'sm:col-span-2' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-[#F5F3FF] border border-[#E2D9FD] text-[#6D28D9] text-[11px] font-bold flex items-center justify-center shrink-0"
                >
                  {getInitials(contact.name)}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-[#19163B] leading-snug truncate">
                    {contact.name}
                  </p>
                  <p className="text-[11px] font-medium text-[#6B7280] leading-snug truncate">
                    {contact.role}
                  </p>

                  <a
                    href={`https://wa.me/91${contact.phone}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Chat with ${contact.name} on WhatsApp (${contact.phone})`}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] focus-visible:ring-offset-1 rounded"
                  >
                    <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{contact.phone}</span>
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(contact.phone)}
                aria-label={
                  isCopied
                    ? `Copied ${contact.name}'s phone number`
                    : `Copy ${contact.name}'s phone number`
                }
                className={`inline-flex items-center justify-center gap-1 h-7 rounded-lg border text-[11px] font-semibold transition-all duration-150 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] focus-visible:ring-offset-1 ${
                  isCopied
                    ? 'px-2.5 bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]'
                    : 'w-7 bg-white border-[#EAE6F7] text-[#6B7280] hover:text-[#6D28D9] hover:border-[#DDD6FE]'
                }`}
              >
                {isCopied ? (
                  <>
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ContactCard;
