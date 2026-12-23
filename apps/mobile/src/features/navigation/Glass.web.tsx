import { useEffect, useId, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

import type { GlassProps } from './Glass.types';
import { GlassRim } from './GlassRim';

/**
 * Vidro na web. No Chrome a borda da lente também entorta o que passa atrás,
 * como uma de verdade; os outros navegadores ficam só com o desfoque, porque
 * ignoram filtros SVG no fundo.
 */
export function Glass({ width, height, radius, lens = false }: GlassProps) {
  const id = `vidro${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // Só depois de montar: a página é gerada antes de existir um navegador.
  const [refracts, setRefracts] = useState(false);
  // A barra fica só com o desfoque: somada à distorção, ela deixa de desfocar.
  useEffect(() => setRefracts(lens && /Chrome\//.test(navigator.userAgent)), [lens]);

  const blur = lens ? 'blur(1px) saturate(1.5) brightness(1.1)' : 'blur(14px) saturate(1.7)';
  const filter = refracts ? `url(#${id}) ${blur}` : blur;
  const backdrop = { backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle;

  return (
    <View
      style={[
        styles.root,
        { width, height, borderRadius: radius, backgroundColor: lens ? colors.glassLens : colors.glass },
        backdrop,
      ]}
      pointerEvents="none"
    >
      {refracts ? (
        <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden>
          <filter id={id} colorInterpolationFilters="sRGB">
            <feImage
              href={displacementMap(width, height, radius)}
              x={0}
              y={0}
              width={width}
              height={height}
              preserveAspectRatio="none"
              result="mapa"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="mapa"
              scale={-30}
              xChannelSelector="R"
              yChannelSelector="B"
            />
          </filter>
        </svg>
      ) : null}
      <GlassRim width={width} height={height} radius={radius} strong={lens} />
    </View>
  );
}

/**
 * Mapa da curvatura: o vermelho desloca na horizontal e o azul na vertical. O
 * miolo cinza não desloca nada, então só a borda do vidro entorta.
 */
function displacementMap(width: number, height: number, round: number) {
  const edge = height * 0.12;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
<defs>
<linearGradient id="x" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>
<linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient>
</defs>
<rect width="${width}" height="${height}"/>
<rect width="${width}" height="${height}" rx="${round}" fill="url(#x)"/>
<rect width="${width}" height="${height}" rx="${round}" fill="url(#y)" style="mix-blend-mode:screen"/>
<rect x="${edge}" y="${edge}" width="${Math.max(0, width - edge * 2)}" height="${height - edge * 2}" rx="${round - edge}" fill="#808080" style="filter:blur(${edge * 0.8}px)"/>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
  },
});
