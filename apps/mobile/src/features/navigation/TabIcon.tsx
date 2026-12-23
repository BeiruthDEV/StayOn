import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

type Glyph = {
  /** Forma principal: contorno em repouso, cheia na aba atual. */
  shape: string;
  /** Traço de dentro: fica vazado quando a forma está cheia. */
  detail?: string;
  /** Traço de fora, sempre na cor do ícone. */
  edge?: string;
  /** Formas só de traço engrossam em vez de encher. */
  strokeOnly?: boolean;
};

const glyphs = {
  home: {
    shape: 'M4.5 11.2a2 2 0 0 1 .7-1.5l5.5-4.7a2 2 0 0 1 2.6 0l5.5 4.7a2 2 0 0 1 .7 1.5V17a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z',
    detail: 'M10 16h4',
  },
  routine: {
    shape: 'M9 4h6a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z',
    detail: 'm8.7 12.3 2.3 2.3 4.4-4.8',
  },
  planner: {
    shape: 'M8 5.5h8a4 4 0 0 1 4 4V16a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9.5a4 4 0 0 1 4-4z',
    detail: 'M8 10.7h8',
    edge: 'M8.5 3.5v2M15.5 3.5v2',
  },
  focus: {
    shape: 'M12 6a7.2 7.2 0 1 1 0 14.4A7.2 7.2 0 0 1 12 6z',
    detail: 'M12 9.8v3.6l2.2 1.5',
    edge: 'M10 3.2h4',
  },
  insights: { shape: 'M6 13.5V19M12 5.5V19M18 9.5V19', strokeOnly: true },
  profile: {
    shape: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM5.2 18.6c.7-2.6 3.4-4 6.8-4s6.1 1.4 6.8 4c.2.8-.4 1.4-1.2 1.4H6.4c-.8 0-1.4-.6-1.2-1.4z',
  },
} as const satisfies Record<string, Glyph>;

export type TabIconName = keyof typeof glyphs;

type TabIconProps = {
  name: TabIconName;
  active: boolean;
  size?: number;
};

/** Ícones da navegação: traço fino em repouso, cheios em âmbar na aba atual. */
export function TabIcon({ name, active, size = 24 }: TabIconProps) {
  const { shape, detail, edge, strokeOnly }: Glyph = glyphs[name];
  const color = active ? colors.accent : colors.text;
  const line = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={shape}
        stroke={color}
        strokeWidth={strokeOnly ? (active ? 3.6 : 1.8) : 1.6}
        fill={active && !strokeOnly ? color : 'none'}
        {...line}
      />
      {edge ? <Path d={edge} stroke={color} strokeWidth={active ? 2 : 1.6} {...line} /> : null}
      {detail ? (
        <Path d={detail} stroke={active ? colors.onLight : color} strokeWidth={active ? 1.9 : 1.6} {...line} />
      ) : null}
    </Svg>
  );
}
