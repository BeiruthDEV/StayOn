import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/** Fundo pintado fora do React, para não haver branco entre o HTML e a tela. */
const fundo = `
  html, body, #root { background-color: #050505; }
  body { overscroll-behavior: none; }
  /* O campo em foco já mostra a borda âmbar; o contorno do navegador a cobria. */
  input:focus, textarea:focus { outline: none; }
  :focus-visible { outline: 2px solid #FF9F1A; outline-offset: 2px; }
`;

/**
 * Em desenvolvimento o pacote tem sempre o mesmo nome, e o cache do service
 * worker prenderia a pessoa numa versão antiga. Aqui ele é removido, junto do
 * que guardou, e a página recarrega uma vez. Os dados do app não são tocados.
 */
const limpeza = `
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(async function (registros) {
      if (!registros.length) return;
      await Promise.all(registros.map(function (r) { return r.unregister(); }));
      var nomes = await caches.keys();
      await Promise.all(nomes.filter(function (n) { return n.startsWith('stayon-'); }).map(function (n) { return caches.delete(n); }));
      location.reload();
    }).catch(function () {});
  }
`;

/** O registro fica inline porque precisa rodar antes do pacote principal. */
const registro = `
  if ('serviceWorker' in navigator) {
    addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
`;

/**
 * Casca HTML da versão web.
 *
 * O que está aqui existe para o aplicativo poder ser guardado na tela de início
 * do celular: o manifesto diz o nome, o ícone e que ele abre sem a barra do
 * navegador, e as marcações `apple-` são a parte que o Safari lê, porque o iOS
 * ignora o manifesto nesse ponto.
 */
export default function Html({ children }: PropsWithChildren) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />

        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#050505" />
        <meta name="mobile-web-app-capable" content="yes" />

        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="StayOn" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: fundo }} />
        <script dangerouslySetInnerHTML={{ __html: __DEV__ ? limpeza : registro }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
