import { useState } from 'react';
import { GENERATED_ASSETS } from '../game/constants';
import type { ExeId, SurvivorId } from '../types/game';

interface SurvivorAvatarProps {
  id: SurvivorId | ExeId | 'exe';
  alt: string;
  className?: string;
}

export function SurvivorAvatar({ id, alt, className = '' }: SurvivorAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (id === 'sonic' && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#0E1629] ${className}`}>
        <img
          src={GENERATED_ASSETS.survivorPortrait}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center scale-125"
        />
      </div>
    );
  }

  if ((id === 'exe' || id === 'x2011') && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#160B12] ${className}`}>
        <img
          src={GENERATED_ASSETS.exePortrait}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top scale-110"
        />
      </div>
    );
  }

  if (id === 'kolossos') {
    return (
      <div className={`relative overflow-hidden bg-[#1A090D] flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
          <rect width="100" height="100" fill="#1D0A0E" />
          {/* Heavy mutant silhouette */}
          <polygon points="15,48 4,24 28,36" fill="#7F1D1D" stroke="#090305" strokeWidth="2.5" />
          <polygon points="85,48 96,24 72,36" fill="#7F1D1D" stroke="#090305" strokeWidth="2.5" />
          <circle cx="50" cy="54" r="30" fill="#45121B" stroke="#090305" strokeWidth="2.5" />
          {/* Scar & jaw */}
          <path d="M28,60 Q50,52 72,60 Q68,82 50,84 Q32,82 28,60 Z" fill="#9F8589" />
          <path d="M36,68 L41,76 L46,68 L51,76 L56,68 L61,76 L65,68" fill="#FFFFFF" stroke="#090305" strokeWidth="1.2" />
          {/* Glowing crimson eyes */}
          <ellipse cx="38" cy="48" rx="8" ry="6" fill="#090305" />
          <ellipse cx="62" cy="48" rx="8" ry="6" fill="#090305" />
          <circle cx="38" cy="48" r="3.4" fill="#EF4444" />
          <circle cx="62" cy="48" r="3.4" fill="#EF4444" />
          <line x1="28" y1="34" x2="45" y2="56" stroke="#DC2626" strokeWidth="3" />
        </svg>
      </div>
    );
  }

  if (id === 'fleetway') {
    return (
      <div className={`relative overflow-hidden bg-[#1D1506] flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
          <rect width="100" height="100" fill="#211605" />
          {/* Golden flaring Super spikes */}
          <polygon points="22,42 14,12 40,28" fill="#EAB308" stroke="#1E1403" strokeWidth="2.5" />
          <polygon points="50,24 50,6 64,26" fill="#FACC15" stroke="#1E1403" strokeWidth="2.5" />
          <polygon points="78,42 86,12 60,28" fill="#EAB308" stroke="#1E1403" strokeWidth="2.5" />
          <circle cx="50" cy="54" r="28" fill="#FACC15" stroke="#1E1403" strokeWidth="2.5" />
          <path d="M30,58 Q50,52 70,58 Q66,78 50,80 Q34,78 30,58 Z" fill="#FDE68A" />
          {/* Manic spiral red eyes */}
          <ellipse cx="39" cy="48" rx="7.5" ry="9" fill="#FEF08A" stroke="#1E1403" strokeWidth="2" />
          <ellipse cx="61" cy="48" rx="7.5" ry="9" fill="#FEF08A" stroke="#1E1403" strokeWidth="2" />
          <circle cx="39" cy="49" r="4.5" fill="#DC2626" />
          <circle cx="61" cy="49" r="4.5" fill="#DC2626" />
          <circle cx="39" cy="49" r="1.8" fill="#FEF08A" />
          <circle cx="61" cy="49" r="1.8" fill="#FEF08A" />
          {/* Jagged chaotic grin */}
          <path d="M36,66 Q50,76 64,66" fill="none" stroke="#1E1403" strokeWidth="2.5" />
        </svg>
      </div>
    );
  }

  if (id === 'tripwire') {
    return (
      <div className={`relative overflow-hidden bg-[#19110A] flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
          <rect width="100" height="100" fill="#1A1009" />
          {/* Crimson Antenna Gem */}
          <line x1="50" y1="30" x2="50" y2="16" stroke="#94A3B8" strokeWidth="2.5" />
          <polygon points="50,6 57,15 50,24 43,15" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.5" />
          {/* Plush Doll Ears & Head */}
          <polygon points="20,44 24,20 40,32" fill="#B45309" stroke="#1C0F06" strokeWidth="2.5" />
          <polygon points="80,44 76,20 60,32" fill="#B45309" stroke="#1C0F06" strokeWidth="2.5" />
          <circle cx="50" cy="56" r="27" fill="#D97706" stroke="#1C0F06" strokeWidth="2.5" />
          <path d="M26,58 Q50,53 74,58 Q70,79 50,82 Q30,79 26,58 Z" fill="#FDE68A" />
          {/* Stitches */}
          <line x1="50" y1="29" x2="50" y2="56" stroke="#1C0F06" strokeWidth="1.8" strokeDasharray="3,2" />
          {/* Glowing red doll eyes */}
          <circle cx="38" cy="50" r="6" fill="#090604" />
          <circle cx="62" cy="50" r="6" fill="#090604" />
          <circle cx="38" cy="50" r="2.6" fill="#EF4444" />
          <circle cx="62" cy="50" r="2.6" fill="#EF4444" />
          <path d="M40,70 L60,70" stroke="#1C0F06" strokeWidth="2" strokeDasharray="3,2" />
        </svg>
      </div>
    );
  }

  if (id === 'tails') {
    return (
      <div className={`relative overflow-hidden bg-[#18130B] flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
          <defs>
            <radialGradient id="tailsBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#451A03" />
              <stop offset="100%" stopColor="#0F0B07" />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill="url(#tailsBg)" />
          <polygon points="20,42 24,14 42,28" fill="#D97706" stroke="#1E1B18" strokeWidth="2.5" />
          <polygon points="80,42 76,14 58,28" fill="#D97706" stroke="#1E1B18" strokeWidth="2.5" />
          <polygon points="24,36 27,21 37,29" fill="#FEF3C7" />
          <polygon points="76,36 73,21 63,29" fill="#FEF3C7" />
          <circle cx="50" cy="54" r="28" fill="#F59E0B" stroke="#1E1B18" strokeWidth="2.5" />
          <polygon points="46,27 50,15 55,27 60,19 57,30" fill="#FBBF24" />
          <path d="M22,56 Q34,52 50,62 Q66,52 78,56 Q72,78 50,82 Q28,78 22,56 Z" fill="#FFFBEB" />
          <ellipse cx="39" cy="49" rx="7" ry="9" fill="#FFFFFF" stroke="#1E1B18" strokeWidth="2" />
          <ellipse cx="61" cy="49" rx="7" ry="9" fill="#FFFFFF" stroke="#1E1B18" strokeWidth="2" />
          <circle cx="41" cy="50" r="4" fill="#0284C7" />
          <circle cx="59" cy="50" r="4" fill="#0284C7" />
          <circle cx="42" cy="49" r="1.5" fill="#0F172A" />
          <circle cx="60" cy="49" r="1.5" fill="#0F172A" />
          <ellipse cx="50" cy="61" rx="4" ry="2.5" fill="#1E1B18" />
          <path d="M43,69 Q50,67 57,69" fill="none" stroke="#1E1B18" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (id === 'knuckles') {
    return (
      <div className={`relative overflow-hidden bg-[#1D0B0F] flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
          <defs>
            <radialGradient id="knuxBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#4C0519" />
              <stop offset="100%" stopColor="#12070A" />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill="url(#knuxBg)" />
          <path d="M24,42 L14,76 L28,74 L30,48 Z" fill="#B91C1C" stroke="#18080A" strokeWidth="2.5" />
          <path d="M76,42 L86,76 L72,74 L70,48 Z" fill="#B91C1C" stroke="#18080A" strokeWidth="2.5" />
          <path d="M18,52 L10,84 L22,82 L26,56 Z" fill="#DC2626" stroke="#18080A" strokeWidth="2" />
          <path d="M82,52 L90,84 L78,82 L74,56 Z" fill="#DC2626" stroke="#18080A" strokeWidth="2" />
          <circle cx="50" cy="50" r="27" fill="#DC2626" stroke="#18080A" strokeWidth="2.5" />
          <path d="M31,56 Q50,50 69,56 Q66,76 50,79 Q34,76 31,56 Z" fill="#FDE68A" />
          <ellipse cx="40" cy="47" rx="6.5" ry="8.5" fill="#FFFFFF" stroke="#18080A" strokeWidth="2" />
          <ellipse cx="60" cy="47" rx="6.5" ry="8.5" fill="#FFFFFF" stroke="#18080A" strokeWidth="2" />
          <circle cx="42" cy="48" r="3.5" fill="#7C3AED" />
          <circle cx="58" cy="48" r="3.5" fill="#7C3AED" />
          <path d="M31,39 L47,44 M69,39 L53,44" stroke="#991B1B" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="50" cy="59" rx="4.5" ry="3" fill="#18080A" />
          <path d="M41,68 L59,66" stroke="#18080A" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (id === 'amy') {
    return (
      <div className={`relative overflow-hidden bg-[#1D0C19] flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
          <defs>
            <radialGradient id="amyBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#500724" />
              <stop offset="100%" stopColor="#120710" />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill="url(#amyBg)" />
          <polygon points="23,40 27,16 42,29" fill="#EC4899" stroke="#1E1019" strokeWidth="2.5" />
          <polygon points="77,40 73,16 58,29" fill="#EC4899" stroke="#1E1019" strokeWidth="2.5" />
          <path d="M22,52 Q16,74 28,78 L34,58 Z" fill="#DB2777" stroke="#1E1019" strokeWidth="2" />
          <path d="M78,52 Q84,74 72,78 L66,58 Z" fill="#DB2777" stroke="#1E1019" strokeWidth="2" />
          <circle cx="50" cy="53" r="27" fill="#F472B6" stroke="#1E1019" strokeWidth="2.5" />
          <path d="M25,41 Q50,28 75,41" fill="none" stroke="#EF4444" strokeWidth="7" strokeLinecap="round" />
          <path d="M32,58 Q50,53 68,58 Q65,77 50,80 Q35,77 32,58 Z" fill="#FDE68A" />
          <ellipse cx="40" cy="50" rx="6.5" ry="8.5" fill="#FFFFFF" stroke="#1E1019" strokeWidth="2" />
          <ellipse cx="60" cy="50" rx="6.5" ry="8.5" fill="#FFFFFF" stroke="#1E1019" strokeWidth="2" />
          <circle cx="42" cy="50" r="3.6" fill="#10B981" />
          <circle cx="58" cy="50" r="3.6" fill="#10B981" />
          <ellipse cx="50" cy="60" rx="4" ry="2.6" fill="#1E1019" />
          <path d="M43,68 Q50,73 57,68" fill="none" stroke="#1E1019" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (id === 'eggman') {
    return (
      <div className={`relative overflow-hidden bg-[#1D0B0E] flex items-center justify-center ${className}`}>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
          <defs>
            <radialGradient id="eggBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#7F1D1D" />
              <stop offset="100%" stopColor="#14070A" />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill="url(#eggBg)" />
          {/* Red coat shoulders */}
          <path d="M12,100 Q50,68 88,100 Z" fill="#DC2626" stroke="#180608" strokeWidth="2.5" />
          <rect x="44" y="80" width="12" height="5" rx="2" fill="#FACC15" />
          {/* Round bald head */}
          <circle cx="50" cy="48" r="26" fill="#F6C992" stroke="#180608" strokeWidth="2.5" />
          {/* Forehead green goggles */}
          <path d="M25,36 L75,36" stroke="#334155" strokeWidth="4" />
          <circle cx="39" cy="34" r="7" fill="#10B981" stroke="#334155" strokeWidth="2.2" />
          <circle cx="61" cy="34" r="7" fill="#10B981" stroke="#334155" strokeWidth="2.2" />
          {/* Blue pince-nez glasses */}
          <circle cx="38" cy="50" r="8" fill="#0284C7" stroke="#0F172A" strokeWidth="2" />
          <circle cx="62" cy="50" r="8" fill="#0284C7" stroke="#0F172A" strokeWidth="2" />
          <line x1="46" y1="50" x2="54" y2="50" stroke="#0F172A" strokeWidth="2.2" />
          {/* Nose */}
          <ellipse cx="50" cy="54" rx="5.5" ry="4.5" fill="#FB7185" stroke="#180608" strokeWidth="1.5" />
          {/* Iconic bushy mustache */}
          <path d="M50,58 L20,52 L14,62 L24,65 L18,74 L46,66 Z" fill="#78350F" stroke="#180608" strokeWidth="1.8" />
          <path d="M50,58 L80,52 L86,62 L76,65 L82,74 L54,66 Z" fill="#78350F" stroke="#180608" strokeWidth="1.8" />
        </svg>
      </div>
    );
  }

  const isExe = id === 'exe' || id === 'x2011';
  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center ${
        isExe ? 'bg-[#1D0B12]' : 'bg-[#0C1B33]'
      } ${className}`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={alt}>
        <circle
          cx="50"
          cy="50"
          r="30"
          fill={isExe ? '#1E293B' : '#2563EB'}
          stroke={isExe ? '#DC2626' : '#38BDF8'}
          strokeWidth="3"
        />
        <circle cx="40" cy="46" r="5" fill={isExe ? '#EF4444' : '#10B981'} />
        <circle cx="60" cy="46" r="5" fill={isExe ? '#EF4444' : '#10B981'} />
      </svg>
    </div>
  );
}
