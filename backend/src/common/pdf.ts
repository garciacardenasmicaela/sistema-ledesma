/**
 * Generador de PDF mínimo, sin dependencias: texto con Helvetica, líneas y rectángulos.
 * Alcanza para reportes tabulares (historiales, listados). Acentos y ñ en WinAnsi (Latin-1).
 */
type Fuente = 'normal' | 'negrita';
type Color = [number, number, number];

interface Pagina {
  ops: string[];
}

const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
/** Texto a Latin-1: lo que no entra se reemplaza por '?'. */
const latin1 = (t: string) => Buffer.from(Array.from(t.normalize('NFC')).map((c) => {
  const cp = c.codePointAt(0)!;
  if (cp === 0x2013) return 0x96; // – (WinAnsi)
  if (cp === 0x2014) return 0x97; // —
  if (cp === 0x2026) return 0x85; // …
  if (cp === 0x00b7) return 0xb7; // ·
  return cp <= 0xff ? cp : 0x3f;
}));

/** Ancho aproximado de Helvetica (milésimas de em), para recortar textos largos. */
const ANCHO_PROMEDIO: Record<Fuente, number> = { normal: 520, negrita: 570 };

export class DocumentoPdf {
  private paginas: Pagina[] = [];
  private actual = -1;
  readonly ancho: number;
  readonly alto: number;

  constructor(horizontal = false) {
    [this.ancho, this.alto] = horizontal ? [842, 595] : [595, 842]; // A4
  }

  nuevaPagina() {
    this.paginas.push({ ops: [] });
    this.actual = this.paginas.length - 1;
    return this.paginas.length;
  }

  private get pag() {
    if (!this.paginas.length) this.nuevaPagina();
    return this.paginas[this.actual];
  }

  /** Dibuja algo en todas las páginas ya creadas (pie con "Página X de N", por ejemplo). */
  enCadaPagina(dibujar: (numero: number, total: number) => void) {
    const antes = this.actual;
    this.paginas.forEach((_, i) => {
      this.actual = i;
      dibujar(i + 1, this.paginas.length);
    });
    this.actual = antes;
  }

  /** y se mide desde arriba (más cómodo para maquetar). */
  texto(x: number, y: number, t: string, tam = 10, fuente: Fuente = 'normal', color: Color = [0.1, 0.14, 0.25]) {
    const f = fuente === 'negrita' ? 'F2' : 'F1';
    this.pag.ops.push(`${color.map((c) => c.toFixed(3)).join(' ')} rg BT /${f} ${tam} Tf ${x.toFixed(2)} ${(this.alto - y).toFixed(2)} Td (\u0000${esc(t)}\u0001) Tj ET`);
  }

  /** Recorta el texto para que entre en `max` puntos. */
  recortar(t: string, max: number, tam = 10, fuente: Fuente = 'normal') {
    const entra = Math.floor((max * 1000) / (ANCHO_PROMEDIO[fuente] * tam));
    return t.length <= entra ? t : t.slice(0, Math.max(1, entra - 1)) + '…';
  }

  rect(x: number, y: number, w: number, h: number, color: Color) {
    this.pag.ops.push(`${color.map((c) => c.toFixed(3)).join(' ')} rg ${x} ${(this.alto - y - h).toFixed(2)} ${w} ${h} re f`);
  }

  linea(x1: number, y1: number, x2: number, y2: number, color: Color = [0.87, 0.9, 0.95], grosor = 0.6) {
    this.pag.ops.push(`${color.map((c) => c.toFixed(3)).join(' ')} RG ${grosor} w ${x1} ${(this.alto - y1).toFixed(2)} m ${x2} ${(this.alto - y2).toFixed(2)} l S`);
  }

  get cantidadPaginas() {
    return this.paginas.length;
  }

  /** Arma el archivo PDF final. */
  generar(titulo = 'Documento'): Buffer {
    const objetos: Buffer[] = [];
    const agregar = (contenido: Buffer | string) => {
      objetos.push(typeof contenido === 'string' ? Buffer.from(contenido, 'latin1') : contenido);
      return objetos.length; // número de objeto (1-based)
    };
    const catalogo = agregar(''); // se completa al final
    const paginasObj = agregar('');
    const f1 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const hijos: number[] = [];
    for (const p of this.paginas) {
      // los textos se pasan a Latin-1 recién acá (marcados entre \u0000 y \u0001)
      const partes = p.ops.join('\n').split(/\u0000|\u0001/);
      const cuerpo = Buffer.concat(partes.map((s, i) => (i % 2 ? latin1(s) : Buffer.from(s, 'latin1'))));
      const cont = agregar(Buffer.concat([Buffer.from(`<< /Length ${cuerpo.length} >>\nstream\n`, 'latin1'), cuerpo, Buffer.from('\nendstream', 'latin1')]));
      hijos.push(agregar(`<< /Type /Page /Parent ${paginasObj} 0 R /MediaBox [0 0 ${this.ancho} ${this.alto}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cont} 0 R >>`));
    }
    objetos[paginasObj - 1] = Buffer.from(`<< /Type /Pages /Kids [${hijos.map((h) => `${h} 0 R`).join(' ')}] /Count ${hijos.length} >>`, 'latin1');
    objetos[catalogo - 1] = Buffer.from(`<< /Type /Catalog /Pages ${paginasObj} 0 R >>`, 'latin1');
    const info = agregar(Buffer.concat([Buffer.from('<< /Title (', 'latin1'), latin1(esc(titulo)), Buffer.from(') /Producer (Sistema Complejo Ledesma) >>', 'latin1')]));

    const partes: Buffer[] = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
    const offsets: number[] = [];
    let largo = partes[0].length;
    objetos.forEach((o, i) => {
      offsets.push(largo);
      const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, 'latin1'), o, Buffer.from('\nendobj\n', 'latin1')]);
      partes.push(b);
      largo += b.length;
    });
    const xref = [`xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)].join('');
    partes.push(Buffer.from(`${xref}trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R /Info ${info} 0 R >>\nstartxref\n${largo}\n%%EOF\n`, 'latin1'));
    return Buffer.concat(partes);
  }
}
