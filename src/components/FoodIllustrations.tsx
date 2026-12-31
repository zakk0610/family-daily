import React from 'react';
import { FoodIconKey, StorageZone } from '../types/models';
import { extractCoreBadgeText } from '../utils/smartMatcher';

export const BotanicalEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path d="M16 26C16 19 16 13 17 7" stroke="#7E6553" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M16 18C12 17.5 9.5 15 9.5 11.5C13 11.5 15.5 14 16 18Z" fill="#DCE8DE" stroke="#7E6553" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M16.5 14C20.5 13 23 10.5 23 7C19.5 7 17 9.5 16.5 14Z" fill="#F4DFDC" stroke="#7E6553" strokeWidth="1.3" strokeLinejoin="round" />
    <circle cx="17.5" cy="5.5" r="1.5" fill="#D68C84" />
  </svg>
);

export const FoodIllustration: React.FC<{ icon: FoodIconKey; className?: string }> = ({
  icon,
  className = 'w-10 h-10',
}) => {
  switch (icon) {
    case 'milk':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <path d="M13 13L16 8H24L27 13V32C27 33.1 26.1 34 25 34H15C13.9 34 13 33.1 13 32V13Z" fill="#FFFDFB" stroke="#5C4738" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M13 13H27" stroke="#5C4738" strokeWidth="1.5" />
          <rect x="15" y="18" width="10" height="8" rx="1.5" fill="#DCE8F0" stroke="#7899B0" strokeWidth="1.2" />
        </svg>
      );
    case 'avocado':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <path d="M20 7C14.5 7 11 16 11 23C11 29.2 14.8 33 20 33C25.2 33 29 29.2 29 23C29 16 25.5 7 20 7Z" fill="#C9DCB8" stroke="#5C4738" strokeWidth="1.5" />
          <path d="M20 10C16.2 10 13.8 17 13.8 22.8C13.8 27.5 16.5 30.2 20 30.2C23.5 30.2 26.2 27.5 26.2 22.8C26.2 17 23.8 10 20 10Z" fill="#E9F1CE" />
          <circle cx="20" cy="24" r="4.5" fill="#9E7354" stroke="#5C4738" strokeWidth="1.3" />
        </svg>
      );
    case 'egg':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <ellipse cx="14" cy="18" rx="4.2" ry="5.5" fill="#FAF0E4" stroke="#5C4738" strokeWidth="1.4" />
          <ellipse cx="26" cy="18" rx="4.2" ry="5.5" fill="#FAF0E4" stroke="#5C4738" strokeWidth="1.4" />
          <ellipse cx="20" cy="16" rx="4.5" ry="6" fill="#FFFDFB" stroke="#5C4738" strokeWidth="1.4" />
          <path d="M9 21H31L28.5 30C28.1 31.2 27 32 25.8 32H14.2C13 32 11.9 31.2 11.5 30L9 21Z" fill="#E2C7A6" stroke="#5C4738" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'beef':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <path d="M10 22C10 15 16 11 23 11C28.5 11 32 14.5 32 19.5C32 26 26 30 18.5 30C13 30 10 26.8 10 22Z" fill="#E69E98" stroke="#5C4738" strokeWidth="1.5" />
          <path d="M14 21C14 16.8 18 14 23 14C26.5 14 28.8 16.2 28.8 19.5C28.8 23.8 24.5 26.8 19 26.8C15.5 26.8 14 24.5 14 21Z" fill="#D67C74" />
          <path d="M17 19C19 18 22 18.5 24 17M18 23C20.5 22.5 23 23 25.5 21.5" stroke="#FAF2EA" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'cabbage':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <circle cx="20" cy="21" r="11" fill="#C4DAB3" stroke="#5C4738" strokeWidth="1.5" />
          <path d="M12 18C14 14 20 13 24 16M14 26C18 28 24 27 28 22M20 11V30" stroke="#6E8F5E" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'strawberry':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <path d="M20 33C14 30 11 23 12 17C12.8 13 16 12 20 12C24 12 27.2 13 28 17C29 23 26 30 20 33Z" fill="#E38B85" stroke="#5C4738" strokeWidth="1.5" />
          <path d="M15 12L20 15L25 12L22 9L20 11L18 9L15 12Z" fill="#89A97B" stroke="#5C4738" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case 'tofu':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <ellipse cx="20" cy="28" rx="13" ry="4" fill="#EFE6DC" stroke="#5C4738" strokeWidth="1.4" />
          <path d="M12 17L20 13L28 17V25L20 29L12 25V17Z" fill="#FFFDF8" stroke="#5C4738" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'dumpling':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <path d="M9 24C9 17 14 13 20 13C26 13 31 17 31 24C31 27.5 27 29 20 29C13 29 9 27.5 9 24Z" fill="#F7E8CE" stroke="#5C4738" strokeWidth="1.5" />
        </svg>
      );
    case 'bread':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <path d="M11 18C9.5 14 12.5 10 20 10C27.5 10 30.5 14 29 18V29C29 30.6 27.6 32 26 32H14C12.4 32 11 30.6 11 29V18Z" fill="#E8C79B" stroke="#5C4738" strokeWidth="1.5" />
          <path d="M14 18C14 15.5 16.5 13.5 20 13.5C23.5 13.5 26 15.5 26 18V29H14V18Z" fill="#FFF8EC" />
        </svg>
      );
    case 'snack':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <rect x="12" y="10" width="16" height="21" rx="3" fill="#F4DFC1" stroke="#5C4738" strokeWidth="1.5" />
          <circle cx="20" cy="20.5" r="3" fill="#D68C84" />
        </svg>
      );
    case 'drink':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className}>
          <path d="M16 9H24L25 14V30C25 31.6 23.6 33 22 33H18C16.4 33 15 31.6 15 30V14L16 9Z" fill="#DCE8DE" stroke="#5C4738" strokeWidth="1.5" />
          <rect x="15" y="18" width="10" height="7" fill="#FFFDFB" stroke="#7E9A84" strokeWidth="1.2" />
        </svg>
      );
    default:
      return null;
  }
};

const ZONE_BADGE_STYLE: Record<StorageZone['kind'], string> = {
  fridge: 'bg-[#F4EDE4] text-[#6B5445] border-[#E4D7C8]',
  freezer: 'bg-[#E9F0F4] text-[#4F6B7B] border-[#D3E0E8]',
  produce: 'bg-[#EAF1EB] text-[#537059] border-[#D3E2D5]',
  door: 'bg-[#FAF0EE] text-[#A9625B] border-[#ECD5D1]',
  pantry: 'bg-[#FBF3E2] text-[#956E32] border-[#EEDDBB]',
  custom: 'bg-[#F3ECE4] text-[#6B5445] border-[#E4D7C8]',
};

/**
 * 3-tier smart visual display:
 * 1) Real user photo (if captured)
 * 2) Matched category SVG icon (if non-'box')
 * 3) Clean Morandi serif core-word badge (extracts 1-2 core Chinese characters, stripping brand prefixes)
 */
export const FoodAvatar: React.FC<{
  name: string;
  photoDataUrl?: string;
  icon?: FoodIconKey;
  zoneKind?: StorageZone['kind'];
  sizeClass?: string;
  roundedClass?: string;
}> = ({
  name,
  photoDataUrl,
  icon,
  zoneKind = 'fridge',
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-2xl',
}) => {
  if (photoDataUrl) {
    return (
      <div className={`${sizeClass} ${roundedClass} overflow-hidden border border-[#E6DACD] shrink-0 bg-[#F4EDE4]`}>
        <img src={photoDataUrl} alt={name} className="w-full h-full object-cover" />
      </div>
    );
  }
  if (icon && icon !== 'box') {
    return (
      <div className={`${sizeClass} ${roundedClass} bg-[#F4EDE4] border border-[#EAE0D5] flex items-center justify-center shrink-0`}>
        <FoodIllustration icon={icon} className="w-[72%] h-[72%]" />
      </div>
    );
  }
  const coreText = extractCoreBadgeText(name);
  const style = ZONE_BADGE_STYLE[zoneKind] || ZONE_BADGE_STYLE.fridge;
  return (
    <div
      className={`${sizeClass} ${roundedClass} ${style} border flex items-center justify-center shrink-0 font-serif font-semibold tracking-tight ${
        coreText.length >= 2 ? 'text-xs' : 'text-sm'
      }`}
    >
      {coreText}
    </div>
  );
};
