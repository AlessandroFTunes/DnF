import { z } from 'zod';

export namespace Common {
  export const IdDescription = 'Unique identifier.';

  /** Parâmetros de listagem paginada + filtros específicos de cada módulo. */
  export function Query<S extends z.ZodRawShape>(shape: S) {
    return z.object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
      ...shape,
    });
  }

  export interface Page<T> {
    data: T[];
    page: number;
    pageSize: number;
    total: number;
  }
}

/** Edições de regras: `2014` (5e) e `2024` (5.5e). Na 5e-FastAPI, `fonte.edicao` é `5e` ou `5.5e`. */
export namespace DiferenteKey {
  export const EDITIONS = ['2014', '2024'] as const;
  export type Edition = (typeof EDITIONS)[number];
}
