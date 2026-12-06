import React from 'react';
import { initials, hash } from './helpers';

export const AVATAR_BGS = [
  { id: 'ocean', label: 'Sky Blue', grad: ['#38BDF8', '#1D4ED8'] },
  { id: 'sunny', label: 'Sunny Gold', grad: ['#FDE047', '#F97316'] },
  { id: 'mint', label: 'Lime Mint', grad: ['#4ADE80', '#0D9488'] },
  { id: 'grape', label: 'Galaxy Purple', grad: ['#C084FC', '#6D28D9'] },
  { id: 'berry', label: 'Coral Pop', grad: ['#FB7185', '#E11D48'] },
  { id: 'peach', label: 'Sunset Peach', grad: ['#FDBA74', '#EA580C'] }
];

const BG_MAP = Object.fromEntries(AVATAR_BGS.map(b => [b.id, b]));

export const CARTOON_AVATARS = [
  {
    id: 'bot',
    name: 'Robo Spark',
    defaultBg: 'ocean',
    svg: () => (
      <g>
        <line x1="32" y1="7" x2="32" y2="16" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="7" r="3.5" fill="#FDE047" stroke="#1E293B" strokeWidth="2" />
        <rect x="14" y="16" width="36" height="32" rx="11" fill="#E2E8F0" stroke="#1E293B" strokeWidth="2.5" />
        <rect x="19" y="23" width="26" height="13" rx="6" fill="#0F172A" />
        <circle cx="26" cy="29.5" r="3.2" fill="#38BDF8" />
        <circle cx="38" cy="29.5" r="3.2" fill="#38BDF8" />
        <circle cx="27" cy="28.5" r="1" fill="#fff" />
        <circle cx="39" cy="28.5" r="1" fill="#fff" />
        <path d="M25 41q7 5 14 0" fill="none" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="9" y="27" width="5" height="10" rx="2.5" fill="#F97316" stroke="#1E293B" strokeWidth="2" />
        <rect x="50" y="27" width="5" height="10" rx="2.5" fill="#F97316" stroke="#1E293B" strokeWidth="2" />
      </g>
    )
  },
  {
    id: 'cat',
    name: 'Astro Cat',
    defaultBg: 'grape',
    svg: () => (
      <g>
        <polygon points="15,24 18,10 27,19" fill="#FB923C" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
        <polygon points="49,24 46,10 37,19" fill="#FB923C" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
        <polygon points="17.5,22 19.5,14 24.5,19" fill="#FDA4AF" />
        <polygon points="46.5,22 44.5,14 39.5,19" fill="#FDA4AF" />
        <circle cx="32" cy="34" r="17" fill="#FDBA74" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="25.5" cy="31.5" r="3" fill="#1E293B" />
        <circle cx="38.5" cy="31.5" r="3" fill="#1E293B" />
        <circle cx="26.5" cy="30.5" r="1" fill="#fff" />
        <circle cx="39.5" cy="30.5" r="1" fill="#fff" />
        <polygon points="32,37 29.5,34.5 34.5,34.5" fill="#F43F5E" />
        <path d="M27 40q5 4 10 0" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="12" y1="34" x2="20" y2="35" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="52" y1="34" x2="44" y2="35" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    )
  },
  {
    id: 'fox',
    name: 'Rocket Fox',
    defaultBg: 'sunny',
    svg: () => (
      <g>
        <polygon points="14,26 15,10 28,20" fill="#EA580C" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
        <polygon points="50,26 49,10 36,20" fill="#EA580C" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="32" cy="35" rx="18" ry="15" fill="#F97316" stroke="#1E293B" strokeWidth="2.5" />
        <path d="M16 37q8-4 16 11q8-15 16-11q-2 12-16 14q-14-2-16-14z" fill="#FFF7ED" />
        <rect x="19" y="25" width="11" height="8" rx="4" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
        <rect x="34" y="25" width="11" height="8" rx="4" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
        <line x1="30" y1="29" x2="34" y2="29" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="24.5" cy="29" r="1.7" fill="#0F172A" />
        <circle cx="39.5" cy="29" r="1.7" fill="#0F172A" />
        <circle cx="32" cy="40" r="2.6" fill="#1E293B" />
      </g>
    )
  },
  {
    id: 'owl',
    name: 'Cyber Owl',
    defaultBg: 'mint',
    svg: () => (
      <g>
        <polygon points="16,20 14,11 23,16" fill="#7C3AED" stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="48,20 50,11 41,16" fill="#7C3AED" stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="32" cy="34" r="17" fill="#8B5CF6" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="24.5" cy="31" r="6.5" fill="#fff" stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="39.5" cy="31" r="6.5" fill="#fff" stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="25" cy="31" r="3" fill="#0F172A" />
        <circle cx="39" cy="31" r="3" fill="#0F172A" />
        <circle cx="26" cy="30" r="1" fill="#fff" />
        <circle cx="40" cy="30" r="1" fill="#fff" />
        <polygon points="32,41 28.5,36 35.5,36" fill="#FBBF24" stroke="#1E293B" strokeWidth="1.8" strokeLinejoin="round" />
      </g>
    )
  },
  {
    id: 'dino',
    name: 'Dino Maker',
    defaultBg: 'peach',
    svg: () => (
      <g>
        <path d="M22 14 L26 9 L30 14 L34 9 L38 14 L42 10 L44 16" fill="#FACC15" stroke="#1E293B" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="32" cy="34" r="17" fill="#22C55E" stroke="#1E293B" strokeWidth="2.5" />
        <path d="M18 19q14-8 28 0z" fill="#FACC15" stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="25" cy="31" r="3" fill="#1E293B" />
        <circle cx="39" cy="31" r="3" fill="#1E293B" />
        <circle cx="26" cy="30" r="1" fill="#fff" />
        <circle cx="40" cy="30" r="1" fill="#fff" />
        <path d="M23 40q9 6 18 0" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        <polygon points="27,42 29,45 31,42" fill="#fff" />
        <polygon points="33,42 35,45 37,42" fill="#fff" />
      </g>
    )
  },
  {
    id: 'panda',
    name: 'Panda Coder',
    defaultBg: 'berry',
    svg: () => (
      <g>
        <circle cx="17" cy="17" r="6" fill="#1E293B" />
        <circle cx="47" cy="17" r="6" fill="#1E293B" />
        <circle cx="32" cy="34" r="17" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
        <rect x="16" y="18" width="32" height="5" rx="2.5" fill="#22C55E" stroke="#1E293B" strokeWidth="1.8" />
        <ellipse cx="24" cy="32" rx="5" ry="6" transform="rotate(-15 24 32)" fill="#1E293B" />
        <ellipse cx="40" cy="32" rx="5" ry="6" transform="rotate(15 40 32)" fill="#1E293B" />
        <circle cx="25" cy="31" r="2" fill="#fff" />
        <circle cx="39" cy="31" r="2" fill="#fff" />
        <ellipse cx="32" cy="38" rx="3.2" ry="2.2" fill="#1E293B" />
        <path d="M27 42q5 4 10 0" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    )
  },
  {
    id: 'bunny',
    name: 'Spark Bunny',
    defaultBg: 'ocean',
    svg: () => (
      <g>
        <ellipse cx="23" cy="16" rx="5" ry="12" fill="#F9A8D4" stroke="#1E293B" strokeWidth="2.3" />
        <ellipse cx="41" cy="16" rx="5" ry="12" fill="#F9A8D4" stroke="#1E293B" strokeWidth="2.3" />
        <ellipse cx="23" cy="16" rx="2.3" ry="7" fill="#F472B6" />
        <ellipse cx="41" cy="16" rx="2.3" ry="7" fill="#F472B6" />
        <circle cx="32" cy="36" r="15.5" fill="#FCE7F3" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="26" cy="34" r="2.8" fill="#1E293B" />
        <circle cx="38" cy="34" r="2.8" fill="#1E293B" />
        <circle cx="27" cy="33" r="1" fill="#fff" />
        <circle cx="39" cy="33" r="1" fill="#fff" />
        <circle cx="22" cy="38" r="2.5" fill="#F472B6" opacity="0.6" />
        <circle cx="42" cy="38" r="2.5" fill="#F472B6" opacity="0.6" />
        <path d="M28 41q4 4 8 0" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    )
  },
  {
    id: 'lion',
    name: 'Mecha Lion',
    defaultBg: 'mint',
    svg: () => (
      <g>
        <circle cx="32" cy="33" r="20" fill="#EA580C" stroke="#1E293B" strokeWidth="2.5" strokeDasharray="7 3" />
        <circle cx="32" cy="34" r="14" fill="#FACC15" stroke="#1E293B" strokeWidth="2.4" />
        <circle cx="26.5" cy="31.5" r="2.8" fill="#1E293B" />
        <circle cx="37.5" cy="31.5" r="2.8" fill="#1E293B" />
        <circle cx="27.5" cy="30.5" r="0.9" fill="#fff" />
        <circle cx="38.5" cy="30.5" r="0.9" fill="#fff" />
        <polygon points="32,38 29,34.5 35,34.5" fill="#9A3412" />
        <path d="M27 41q5 4 10 0" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    )
  },
  {
    id: 'frog',
    name: 'Turbo Frog',
    defaultBg: 'sunny',
    svg: () => (
      <g>
        <circle cx="22" cy="21" r="7" fill="#4ADE80" stroke="#1E293B" strokeWidth="2.4" />
        <circle cx="42" cy="21" r="7" fill="#4ADE80" stroke="#1E293B" strokeWidth="2.4" />
        <ellipse cx="32" cy="36" rx="18" ry="14" fill="#4ADE80" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="22" cy="21" r="4" fill="#fff" stroke="#1E293B" strokeWidth="1.5" />
        <circle cx="42" cy="21" r="4" fill="#fff" stroke="#1E293B" strokeWidth="1.5" />
        <circle cx="22.5" cy="21" r="2" fill="#0F172A" />
        <circle cx="42.5" cy="21" r="2" fill="#0F172A" />
        <path d="M21 37q11 8 22 0" fill="none" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="19" cy="35" r="2.5" fill="#FB7185" opacity="0.65" />
        <circle cx="45" cy="35" r="2.5" fill="#FB7185" opacity="0.65" />
      </g>
    )
  },
  {
    id: 'unicorn',
    name: 'Star Unicorn',
    defaultBg: 'grape',
    svg: () => (
      <g>
        <polygon points="32,6 27,21 37,21" fill="#FDE047" stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="20" cy="23" r="5" fill="#F472B6" stroke="#1E293B" strokeWidth="2" />
        <circle cx="44" cy="23" r="5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
        <circle cx="32" cy="35" r="15.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="26" cy="33" r="2.8" fill="#1E293B" />
        <circle cx="38" cy="33" r="2.8" fill="#1E293B" />
        <circle cx="27" cy="32" r="1" fill="#fff" />
        <circle cx="39" cy="32" r="1" fill="#fff" />
        <ellipse cx="32" cy="40" rx="8" ry="5" fill="#FBCFE8" />
        <path d="M28 40q4 3 8 0" fill="none" stroke="#1E293B" strokeWidth="2.1" strokeLinecap="round" />
      </g>
    )
  },
  {
    id: 'penguin',
    name: 'Pixel Penguin',
    defaultBg: 'ocean',
    svg: () => (
      <g>
        <circle cx="32" cy="33" r="17" fill="#1E293B" stroke="#0F172A" strokeWidth="2.4" />
        <path d="M19 34q6-11 13-4q7-7 13 4q-2 14-13 15q-11-1-13-15z" fill="#FFFFFF" />
        <circle cx="26" cy="30" r="2.8" fill="#0F172A" />
        <circle cx="38" cy="30" r="2.8" fill="#0F172A" />
        <circle cx="27" cy="29" r="1" fill="#fff" />
        <circle cx="39" cy="29" r="1" fill="#fff" />
        <polygon points="32,38 27,33.5 37,33.5" fill="#F97316" stroke="#1E293B" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="20" y="44" width="24" height="5" rx="2.5" fill="#EF4444" stroke="#1E293B" strokeWidth="1.6" />
      </g>
    )
  },
  {
    id: 'dolphin',
    name: 'Galaxy Dolphin',
    defaultBg: 'peach',
    svg: () => (
      <g>
        <circle cx="32" cy="33" r="16.5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2.5" />
        <path d="M20 35q12-7 24 0q-3 12-12 13q-9-1-12-13z" fill="#E0F2FE" />
        <circle cx="25.5" cy="29.5" r="2.8" fill="#0F172A" />
        <circle cx="38.5" cy="29.5" r="2.8" fill="#0F172A" />
        <circle cx="26.5" cy="28.5" r="1" fill="#fff" />
        <circle cx="39.5" cy="28.5" r="1" fill="#fff" />
        <path d="M27 38q5 4.5 10 0" fill="none" stroke="#0F172A" strokeWidth="2.3" strokeLinecap="round" />
        <polygon points="32,12 36,19 28,19" fill="#0284C7" stroke="#1E293B" strokeWidth="2" strokeLinejoin="round" />
      </g>
    )
  }
];

const AVATAR_MAP = Object.fromEntries(CARTOON_AVATARS.map(a => [a.id, a]));

export function parseAvatar(val) {
  if (!val || typeof val !== 'string') return null;
  const [charId, bgId] = val.split(':');
  const char = AVATAR_MAP[charId];
  if (!char) return null;
  const bg = BG_MAP[bgId] || BG_MAP[char.defaultBg] || AVATAR_BGS[0];
  return { char, bg };
}

export function formatAvatar(charId, bgId) {
  const char = AVATAR_MAP[charId] || CARTOON_AVATARS[0];
  const bg = BG_MAP[bgId] ? bgId : char.defaultBg;
  return `${char.id}:${bg}`;
}

export function defaultAvatarForName(name = '') {
  const idx = hash(name) % CARTOON_AVATARS.length;
  const char = CARTOON_AVATARS[idx];
  return `${char.id}:${char.defaultBg}`;
}

export function CartoonAvatar({ avatar, name = '', size = 40, className = '', style = {} }) {
  const parsed = parseAvatar(avatar);
  if (!parsed) {
    return (
      <span
        className={`avatar ${className}`.trim()}
        aria-hidden="true"
        style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)), flex: 'none', ...style }}
      >
        {initials(name || 'RB')}
      </span>
    );
  }
  const { char, bg } = parsed;
  return (
    <span
      className={`c-av ${className}`.trim()}
      title={char.name}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'inline-grid',
        placeItems: 'center',
        background: `linear-gradient(135deg, ${bg.grad[0]}, ${bg.grad[1]})`,
        border: '2px solid rgba(255,255,255,0.85)',
        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.16)',
        overflow: 'hidden',
        flex: 'none',
        ...style
      }}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        {char.svg()}
      </svg>
    </span>
  );
}

export function AvatarPicker({ value, onChange, compact = false }) {
  const parsed = parseAvatar(value) || { char: CARTOON_AVATARS[0], bg: BG_MAP[CARTOON_AVATARS[0].defaultBg] };

  return (
    <div className="av-picker">
      <div className="av-preview-row">
        <CartoonAvatar avatar={formatAvatar(parsed.char.id, parsed.bg.id)} size={compact ? 54 : 68} />
        <div>
          <div className="muted small">Selected cartoon buddy</div>
          <b style={{ fontSize: 16 }}>{parsed.char.name}</b>
          <div className="av-bg-row" role="group" aria-label="Avatar background colour">
            {AVATAR_BGS.map(b => (
              <button
                key={b.id}
                type="button"
                className={`av-swatch ${parsed.bg.id === b.id ? 'on' : ''}`}
                title={b.label}
                aria-label={b.label}
                style={{ background: `linear-gradient(135deg, ${b.grad[0]}, ${b.grad[1]})` }}
                onClick={() => onChange(formatAvatar(parsed.char.id, b.id))}
              />
            ))}
          </div>
        </div>
      </div>

      <div className={`av-grid ${compact ? 'compact' : ''}`} role="radiogroup" aria-label="Choose a cartoon avatar">
        {CARTOON_AVATARS.map(c => {
          const on = parsed.char.id === c.id;
          const bg = on ? parsed.bg.id : c.defaultBg;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              className={`av-opt ${on ? 'on' : ''}`}
              onClick={() => onChange(formatAvatar(c.id, parsed.bg.id || c.defaultBg))}
            >
              <CartoonAvatar avatar={formatAvatar(c.id, bg)} size={compact ? 38 : 44} />
              <span>{c.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
