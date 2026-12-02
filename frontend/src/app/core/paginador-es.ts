import { Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

/** Textos del paginador de Angular Material en castellano. */
@Injectable()
export class PaginadorEs extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Por página';
  override nextPageLabel = 'Página siguiente';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primera página';
  override lastPageLabel = 'Última página';
  override getRangeLabel = (pagina: number, tam: number, total: number) => {
    if (!total) return '0 de 0';
    const desde = pagina * tam + 1;
    const hasta = Math.min(total, (pagina + 1) * tam);
    return `${desde.toLocaleString('es-AR')}–${hasta.toLocaleString('es-AR')} de ${total.toLocaleString('es-AR')}`;
  };
}
