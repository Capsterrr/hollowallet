import { Box } from '@mui/material';

interface HolloMarkProps {
  size?: number;
  muted?: boolean;
}

export function HolloMark({ size = 40, muted = false }: HolloMarkProps) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={{
        width: size,
        height: size,
        flex: '0 0 auto',
        borderRadius: `${Math.max(10, Math.round(size * 0.32))}px`,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: muted
          ? 'rgba(143, 169, 255, 0.14)'
          : 'linear-gradient(140deg, #FF954A 0%, #F1662B 52%, #CF3F14 100%)',
        boxShadow: muted ? 'none' : '0 10px 24px rgba(241, 102, 43, 0.3)',
        border: muted ? '1px solid rgba(143, 169, 255, 0.2)' : '1px solid rgba(255,255,255,0.16)',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <svg viewBox="0 0 48 48" width={size} height={size} fill="none">
        <circle cx="40" cy="28" r="22" stroke="rgba(255,255,255,0.16)" strokeWidth="2.5" />
        <circle cx="40" cy="28" r="15" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
        <path
          d="M16 13.5V34.5M32 13.5V34.5M16 24H32"
          stroke={muted ? '#B7C8FF' : '#FFFFFF'}
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="35" cy="11" r="3.4" fill={muted ? '#8FA9FF' : '#FFE3D1'} />
      </svg>
    </Box>
  );
}

interface HolloBrandProps {
  size?: number;
  subtitle?: string;
  align?: 'left' | 'center';
  compact?: boolean;
}

export function HolloBrand({ size = 42, subtitle = 'WALLET', align = 'left', compact = false }: HolloBrandProps) {
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 1 : 1.4,
        flexDirection: 'row',
        textAlign: align,
      }}
    >
      <HolloMark size={size} />
      {!compact && (
        <Box sx={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <Box
            component="span"
            sx={{
              fontSize: size * 0.45,
              fontWeight: 800,
              letterSpacing: '0.12em',
              color: '#F5F8FF',
              lineHeight: 1.05,
            }}
          >
            HOLLO
          </Box>
          <Box
            component="span"
            sx={{
              fontSize: Math.max(9, size * 0.2),
              fontWeight: 700,
              letterSpacing: '0.34em',
              color: '#8FA9FF',
              mt: 0.45,
            }}
          >
            {subtitle}
          </Box>
        </Box>
      )}
    </Box>
  );
}
