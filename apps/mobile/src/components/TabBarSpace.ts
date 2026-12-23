import { createContext } from 'react';

/**
 * Altura que a navegação flutuante cobre no pé das abas. Fora delas é zero.
 * As telas somam esse espaço para o fim do conteúdo não ficar escondido.
 */
export const TabBarSpace = createContext(0);
