/* Les imports d'images (`import x from './a.webp'`) sans attendre `next-env.d.ts`, qui n'est
   pas dans git et n'existe qu'après un `next build` : la CI lance tsc AVANT le build (28/11). */
/// <reference types="next/image-types/global" />
