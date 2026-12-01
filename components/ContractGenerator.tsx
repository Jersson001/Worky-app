import React, { useState, useEffect, useRef } from 'react';
// Empaquetado, no pedido a un CDN: generar el contrato tenía que
// funcionar también sin cobertura.
// @ts-ignore — el paquete no trae tipos.
import html2pdf from 'html2pdf.js';
import { createPortal } from 'react-dom';
import { FileSignature } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { nombreDeArchivoDelContrato } from '../utils/contratoPdf';
import { construirDocumentoDelContrato, textoDelPie } from '../utils/contratoHtml';
import { enPesosCO, formaDePagoDeLaCotizacion, rotuloDeLaCotizacion, type CotizacionAdjunta } from '../utils/cotizacionParaContrato';
import { detectarPlataforma, esCelular } from '../utils/notificaciones';

interface ContractGeneratorProps {
  defaultContractorName?: string;
  defaultContractorId?: string;
  defaultLogo?: string;
  digitalSignature?: string;
  documents?: Array<{ id: string, name: string, type: string, file: string, uploadDate: Date, description?: string }>;
  contacts?: Array<{ id: string, clientName: string, role: string }>;
  onShareContractPdf?: (contactId: string, pdfBlob: Blob, filename: string) => Promise<void>;
  onUploadContractPdf?: (pdfBlob: Blob, filename: string) => Promise<string>;
  /** Las cotizaciones hechas en Worky, para adjuntar una al contrato. */
  cotizaciones?: Array<CotizacionAdjunta & { contactoId: string }>;
}

export default function ContractGenerator({
  defaultContractorName = '',
  defaultContractorId = '',
  defaultLogo = '',
  digitalSignature = '',
  documents = [],
  contacts = [],
  onShareContractPdf,
  onUploadContractPdf,
  cotizaciones = [],
}: ContractGeneratorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [showShareOptions, setShowShareOptions] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [selectedContactForShare, setSelectedContactForShare] = useState('');
  const [shareSuccess, setShareSuccess] = useState(false);
  const [sharingWorky, setSharingWorky] = useState(false);
  const [sharingWhatsapp, setSharingWhatsapp] = useState(false);
  const [descargando, setDescargando] = useState(false);
  /** La cotización de Worky adjunta al contrato, si se eligió una. */
  const [cotizacionId, setCotizacionId] = useState('');
  /** Lo que pasó con el último intento de descargar o compartir. Antes los fallos solo iban a la consola. */
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  /**
   * El PDF ya generado, a la vista. Descargarlo «en silencio» no servía: en el
   * celular el navegador lo guarda en Archivos sin enseñar nada, y quien tocaba
   * el botón no veía que hubiera pasado algo. Con la tarjeta, el PDF aparece y se
   * abre, se guarda o se comparte con un toque propio (que además es lo que
   * exige el navegador para abrir ventanas y para compartir archivos).
   */
  const [pdfListo, setPdfListo] = useState<{ url: string; nombre: string; archivo: File; kb: number } | null>(null);

  const [formData, setFormData] = useState({
    contractorName: '',
    contractorId: '',
    clientName: '',
    clientId: '',
    description: '',
    totalValue: '',
    paymentTerms: '50% de anticipo, 50% al finalizar la obra',
    startDate: '',
    endDate: '',
    penaltyPercent: '10',
  });

  const [hasPenaltyClause, setHasPenaltyClause] = useState(false);
  const [showSignatureBoxes, setShowSignatureBoxes] = useState(true);
  const [logoBase64, setLogoBase64] = useState<string>('');
  const [contractorSignature, setContractorSignature] = useState<string>('');
  const [contractPreview, setContractPreview] = useState('');

  // Efecto para inicializar datos automáticos (nombre, CC/NIT, logo y firma)
  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      contractorName: prev.contractorName || defaultContractorName || '',
      contractorId: prev.contractorId || defaultContractorId || '',
    }));

    // Auto-detectar Logo
    let detectedLogo = defaultLogo || '';
    if (!detectedLogo && documents && documents.length > 0) {
      const logoDoc = documents.find(doc =>
        doc.name.toLowerCase().includes('logo') &&
        doc.file.startsWith('data:image/')
      );
      if (logoDoc) {
        detectedLogo = logoDoc.file;
      }
    }
    if (detectedLogo) {
      setLogoBase64(detectedLogo);
    }

    // Auto-detectar Firma
    let detectedSignature = digitalSignature || '';
    if (!detectedSignature && documents && documents.length > 0) {
      const signatureDoc = documents.find(doc =>
        doc.name.toLowerCase().includes('firma') &&
        doc.file.startsWith('data:image/')
      );
      if (signatureDoc) {
        detectedSignature = signatureDoc.file;
      }
    }
    if (detectedSignature) {
      setContractorSignature(detectedSignature);
    }
  }, [defaultContractorName, defaultContractorId, defaultLogo, digitalSignature, documents]);

  useEffect(() => () => { if (pdfListo) URL.revokeObjectURL(pdfListo.url); }, [pdfListo]);

  // La tarjeta del PDF queda al final de una pantalla larga: se lleva la vista hasta
  // ella, o quien tocó «Descargar» no se entera de que ya está.
  const tarjetaPdf = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (pdfListo) tarjetaPdf.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [pdfListo]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const cotizacionAdjunta = cotizaciones.find(q => q.id === cotizacionId) ?? null;

  /** Elegir una cotización rellena el cliente, el valor y la forma de pago; todo se puede corregir después. */
  const elegirCotizacion = (id: string) => {
    setCotizacionId(id);
    const q = cotizaciones.find(x => x.id === id);
    if (!q) return;
    setFormData(prev => ({
      ...prev,
      clientName: q.cliente || prev.clientName,
      clientId: q.documento || prev.clientId,
      description: q.lineas.length === 1 ? q.lineas[0].descripcion : `Los ${q.lineas.length} ítems detallados en el cuadro siguiente`,
      // El campo es numérico: solo dígitos. Los puntos de miles los pone el texto del contrato.
      totalValue: String(Math.round(q.total)),
      paymentTerms: formaDePagoDeLaCotizacion(q.anticipoPorcentaje) || prev.paymentTerms,
    }));
  };

  const generateContract = () => {
    let text = `CONTRATO DE PRESTACIÓN DE SERVICIOS DE OBRA CIVIL\n\n`;
    text += `Entre los suscritos a saber: de una parte el CONTRATISTA ${formData.contractorName.toUpperCase() || '[NOMBRE DEL CONTRATISTA]'}, identificado con CC/NIT ${formData.contractorId || '[DOCUMENTO CONTRATISTA]'} y de la otra ${formData.clientName.toUpperCase() || '[NOMBRE DEL CLIENTE]'}, identificado con CC/NIT ${formData.clientId || '[DOCUMENTO CLIENTE]'}, denominado el CLIENTE, acuerdan celebrar el presente contrato bajo las siguientes cláusulas:\n\n`;
    text += cotizacionAdjunta
      ? `PRIMERA - OBJETO: El CONTRATISTA se compromete a realizar a favor del CLIENTE la siguiente obra o labor, detallada en el cuadro siguiente (cotización No. ${cotizacionAdjunta.numero || 's/n'}), que hace parte integral de este contrato: ${formData.description || '[DESCRIPCIÓN DE LA OBRA]'}.\n\n`
      : `PRIMERA - OBJETO: El CONTRATISTA se compromete a realizar a favor del CLIENTE la siguiente obra o labor: ${formData.description || '[DESCRIPCIÓN DE LA OBRA]'}.\n\n`;
    const valor = formData.totalValue.trim() !== '' && Number.isFinite(Number(formData.totalValue))
      ? Math.round(Number(formData.totalValue)).toLocaleString('es-CO')
      : formData.totalValue;
    text += `SEGUNDA - VALOR: El valor total acordado para la ejecución de esta obra es de $${valor || '[VALOR]'} (Moneda Corriente).\n\n`;
    text += `TERCERA - FORMA DE PAGO: El CLIENTE pagará al CONTRATISTA el valor estipulado de la siguiente manera: ${formData.paymentTerms}.\n\n`;
    text += `CUARTA - TIEMPO DE EJECUCIÓN: Las labores iniciarán el ${formData.startDate || '[FECHA INICIO]'} y se estiman finalizar el ${formData.endDate || '[FECHA FIN]'}, sujeto a novedades climáticas o retrasos en entrega de materiales por parte del CLIENTE.`;

    if (hasPenaltyClause) {
      text += `\n\nQUINTA - CLÁUSULA PENAL: En caso de incumplimiento de cualquiera de las obligaciones del presente contrato, la parte incumplida pagará a la otra parte una penalidad equivalente al ${formData.penaltyPercent}% del valor total del contrato como estimación anticipada de perjuicios.`;
    }

    text += `\n\nPara constancia se firma a través de la plataforma o físicamente.`;

    setContractPreview(text);
    setStep(2);
    setShowShareOptions(false);
  };

  /** El documento con formato, a partir de lo que hay en pantalla. Lo usan la vista previa, el PDF y la impresión. */
  const documentoHtml = () => construirDocumentoDelContrato({
    texto: contractPreview,
    logo: logoBase64,
    firmaContratista: contractorSignature,
    contratista: { nombre: formData.contractorName, documento: formData.contractorId },
    cliente: { nombre: formData.clientName, documento: formData.clientId },
    mostrarFirmas: showSignatureBoxes,
    cotizacion: cotizacionAdjunta,
  });

  const getContractHtmlElement = () => {
    const element = document.createElement('div');
    element.innerHTML = documentoHtml();
    return element;
  };

  const nombreDeArchivo = () => nombreDeArchivoDelContrato(formData.clientName);

  const generatePdfBlob = async (): Promise<Blob> => {
    const element = getContractHtmlElement();
    const opt = {
      // Arriba, izquierda, abajo, derecha: abajo queda sitio para el pie.
      margin: [0.7, 0.8, 0.95, 0.8],
      filename: nombreDeArchivo(),
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
      // Una cláusula o las firmas no se parten entre dos páginas.
      pagebreak: { mode: ['css', 'legacy'], avoid: ['.clausula', '.firmas'] },
    };

    // El paquete tipa `format` y `unit` como uniones cerradas y estas opciones
    // llegan como texto suelto. Son las válidas —carta, en pulgadas— y llevan
    // años funcionando, así que se afirma en vez de reescribir el objeto.
    const negocio = formData.contractorName;
    // `then` de html2pdf devuelve el mismo trabajador (se puede seguir encadenando); el tipado del
    // paquete lo da como una promesa, así que se afirma.
    const worker: any = (html2pdf().from(element).set(opt as any).toPdf().get('pdf') as any).then((pdf: any) => {
      // El pie de cada página: el nombre del contrato y «Página x de y».
      const paginas = pdf.internal.getNumberOfPages();
      const ancho = pdf.internal.pageSize.getWidth();
      const alto = pdf.internal.pageSize.getHeight();
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(107, 114, 128);
      for (let i = 1; i <= paginas; i++) {
        pdf.setPage(i);
        // La unidad del documento es la pulgada: sin fijar el grosor, la línea sale de 0,2 pulgadas.
        pdf.setLineWidth(0.006);
        pdf.setDrawColor(214, 219, 228);
        pdf.line(0.8, alto - 0.62, ancho - 0.8, alto - 0.62);
        pdf.text(textoDelPie(negocio), 0.8, alto - 0.42);
        pdf.text(`Página ${i} de ${paginas}`, ancho - 0.8, alto - 0.42, { align: 'right' });
      }
    });
    return await worker.output('blob');
  };

  /** Descarga un blob como archivo. */
  const guardarArchivo = (blob: Blob, nombre: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Se suelta después: revocarla al instante cancela la descarga en algunos navegadores.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  /**
   * «Descargar PDF». Reemplaza al antiguo «Imprimir / Descargar», que abría una
   * ventana nueva y llamaba a `window.print()`: en el celular esa ventana se
   * bloquea o no puede guardar un PDF, y dentro de la app de Android no existe.
   * No pasaba nada al tocarlo.
   *
   * - App de Android: sube el PDF y lo abre en el visor del teléfono, desde donde
   *   se guarda o se manda. (No hay un plugin de archivos; sería una versión nueva.)
   * - Celular con el menú de compartir del navegador: lo ofrece.
   * - El resto, y si lo anterior falla: lo descarga.
   */
  const descargarPdf = async () => {
    setMensaje(null);
    setDescargando(true);
    try {
      const blob = await generatePdfBlob();
      const nombre = nombreDeArchivo();

      if (Capacitor.isNativePlatform()) {
        if (!onUploadContractPdf) throw new Error('sin-subida');
        const url = await onUploadContractPdf(blob, nombre);
        await Browser.open({ url });
        setMensaje({ ok: true, texto: 'Abrimos tu contrato en PDF. Desde ahí lo puedes guardar o compartir.' });
        return;
      }

      const archivo = new File([blob], nombre, { type: 'application/pdf' });
      setPdfListo({ url: URL.createObjectURL(blob), nombre, archivo, kb: Math.max(1, Math.round(blob.size / 1024)) });

      // En el computador además se guarda de una vez. En el celular no: el
      // navegador la manda a Archivos sin avisar, y quien la pidió no la vería.
      // Ahí se espera a que toque «Abrir», «Guardar» o «Compartir» en la tarjeta.
      if (!esCelular(detectarPlataforma(navigator.userAgent, navigator.maxTouchPoints))) {
        guardarArchivo(blob, nombre);
        setMensaje({ ok: true, texto: 'Se descargó en la carpeta de Descargas de tu computador.' });
      } else {
        setMensaje(null);
      }
    } catch (err) {
      console.error('Error generando el PDF del contrato:', err);
      setMensaje({ ok: false, texto: 'No se pudo generar el PDF. Revisa tu conexión e inténtalo de nuevo.' });
    } finally {
      setDescargando(false);
    }
  };

  /** ¿Este navegador deja compartir un archivo? Se pregunta al pintar la tarjeta, no al generarlo. */
  const puedeCompartirArchivo = (archivo: File): boolean => {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    return typeof nav.canShare === 'function' && nav.canShare({ files: [archivo] });
  };

  const compartirArchivo = async () => {
    if (!pdfListo) return;
    try {
      await navigator.share({ files: [pdfListo.archivo], title: pdfListo.nombre });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setMensaje({ ok: false, texto: 'Este navegador no dejó compartir el archivo. Usa «Guardar» y compártelo desde tus archivos.' });
      }
    }
  };

  /** El resultado de descargar o compartir: el mensaje y, si hay, el PDF listo. Va en las dos pantallas. */
  const renderResultado = () => (
    <>
      {mensaje && (
        <p className={`text-xs rounded-xl p-3 leading-snug ${mensaje.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
          {mensaje.texto}
        </p>
      )}
      {pdfListo && (
        <div ref={tarjetaPdf} className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3.5 space-y-3" role="status">
          <div className="flex items-center gap-3">
            <i className="fa-solid fa-file-pdf text-3xl text-rose-600"></i>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-tight">Tu contrato en PDF está listo</p>
              <p className="text-xs text-slate-600 truncate">{pdfListo.nombre} · {pdfListo.kb} KB</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={pdfListo.url} target="_blank" rel="noopener noreferrer"
              className="bg-white border border-slate-300 text-slate-800 font-bold py-3 rounded-lg text-sm text-center hover:bg-slate-50"
            >
              <i className="fa-solid fa-eye mr-1.5"></i>Abrir
            </a>
            <a
              href={pdfListo.url} download={pdfListo.nombre}
              className="bg-white border border-slate-300 text-slate-800 font-bold py-3 rounded-lg text-sm text-center hover:bg-slate-50"
            >
              <i className="fa-solid fa-download mr-1.5"></i>Guardar
            </a>
          </div>
          {puedeCompartirArchivo(pdfListo.archivo) && (
            <button
              type="button" onClick={compartirArchivo}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-lg text-sm"
            >
              <i className="fa-solid fa-share-nodes mr-1.5"></i>Compartir el PDF
            </button>
          )}
        </div>
      )}
    </>
  );

  /** Imprimir sirve en el computador; en el celular no abre. */
  const puedeImprimir = !Capacitor.isNativePlatform() && !esCelular(detectarPlataforma(navigator.userAgent, navigator.maxTouchPoints));

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Contrato - Worky</title>
            <style>
              body { margin: 0; padding: 40px 48px; }
              @media print { body { padding: 0; } @page { margin: 18mm 16mm; } }
            </style>
          </head>
          <body>
            ${documentoHtml()}
            <script>
              window.onload = () => { window.print(); window.close(); }
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const handleShareToWorky = async () => {
    if (!selectedContactForShare || !onShareContractPdf) return;
    try {
      setSharingWorky(true);
      const blob = await generatePdfBlob();
      const filename = nombreDeArchivo();
      await onShareContractPdf(selectedContactForShare, blob, filename);
      setSharingWorky(false);
      setMensaje(null);
      setShareSuccess(true);
      setTimeout(() => {
        setShareSuccess(false);
        setSelectedContactForShare('');
        setShowShareOptions(false);
      }, 2000);
    } catch (err) {
      console.error('Error enviando contrato por chat de Worky:', err);
      setSharingWorky(false);
      setMensaje({ ok: false, texto: 'No se pudo enviar el contrato por el chat. Revisa tu conexión e inténtalo de nuevo.' });
    }
  };

  const handleShareToWhatsapp = async () => {
    if (!onUploadContractPdf) return;
    try {
      setSharingWhatsapp(true);
      const blob = await generatePdfBlob();
      const filename = nombreDeArchivo();
      const publicUrl = await onUploadContractPdf(blob, filename);

      const textMessage = `Hola, te comparto el contrato formalizado en formato PDF: ${publicUrl}`;
      const enlaceWhatsapp = `https://api.whatsapp.com/send?text=${encodeURIComponent(textMessage)}`;
      if (Capacitor.isNativePlatform()) {
        await Browser.open({ url: enlaceWhatsapp });
      } else if (!window.open(enlaceWhatsapp, '_blank')) {
        // El navegador bloqueó la ventana nueva: se abre en esta.
        window.location.href = enlaceWhatsapp;
      }
      setMensaje(null);
      setSharingWhatsapp(false);
      setShowShareOptions(false);
    } catch (err) {
      console.error('Error subiendo PDF para WhatsApp:', err);
      setSharingWhatsapp(false);
      setMensaje({ ok: false, texto: 'No se pudo preparar el PDF para WhatsApp. Revisa tu conexión e inténtalo de nuevo.' });
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="bg-white p-3.5 rounded-xl transition shadow-sm hover:shadow-md flex flex-col items-center gap-2 w-full"
      >
        <div className="w-11 h-11 rounded-xl bg-slate-800 flex items-center justify-center text-white shadow-md shadow-slate-900/20">
          <FileSignature size={22} strokeWidth={1.75} />
        </div>
        <div className="text-center">
          <div className="text-slate-800 text-[12.5px] font-semibold leading-tight">Contrato</div>
          <div className="text-slate-500 text-[11px] leading-tight mt-0.5">Acuerdo con firma</div>
        </div>
      </button>

      {isOpen && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-[999] animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto custom-scrollbar animate-scale-in">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-slate-900">Generador de Contratos</h2>
              <button onClick={() => { setIsOpen(false); setStep(1); }} className="text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 w-9 h-9 rounded-full flex items-center justify-center transition">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {step === 1 ? (
              <div className="space-y-4">
                {/* Adjuntar una cotización hecha en Worky */}
                {cotizaciones.length > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl space-y-2">
                    <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wide flex items-center gap-1.5">
                      <i className="fa-solid fa-paperclip"></i> Adjuntar una cotización de Worky
                    </h3>
                    <select
                      value={cotizacionId} onChange={e => elegirCotizacion(e.target.value)}
                      className="w-full bg-white text-slate-900 p-2.5 rounded-lg border border-emerald-200 outline-none text-sm"
                    >
                      <option value="">Sin cotización (escribiré la obra a mano)</option>
                      {cotizaciones.map(q => (
                        <option key={q.id} value={q.id}>{rotuloDeLaCotizacion(q)}</option>
                      ))}
                    </select>
                    {cotizacionAdjunta ? (
                      <p className="text-[11px] text-emerald-800 leading-snug">
                        Va como cuadro dentro de la cláusula Primera: {cotizacionAdjunta.lineas.length} {cotizacionAdjunta.lineas.length === 1 ? 'ítem' : 'ítems'},
                        total {enPesosCO(cotizacionAdjunta.total)}. Ya llené el cliente, el valor y la forma de pago; puedes corregirlos.
                      </p>
                    ) : (
                      <p className="text-[11px] text-emerald-800 leading-snug">Si eliges una, el contrato trae sus ítems y su valor, sin volver a escribirlos.</p>
                    )}
                  </div>
                )}

                {/* Datos del Contratista */}
                <div className="bg-slate-50 p-3 rounded-xl space-y-3">
                  <h3 className="text-xs font-bold text-blue-600 uppercase tracking-wide">Datos del Contratista</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-1">Nombre Contratista</label>
                      <input type="text" name="contractorName" value={formData.contractorName} onChange={handleInputChange} className="w-full bg-white rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" placeholder="Tu nombre" required />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-1">CC / NIT Contratista</label>
                      <input type="text" name="contractorId" value={formData.contractorId} onChange={handleInputChange} className="w-full bg-white rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" placeholder="Tu identificación" required />
                    </div>
                  </div>
                </div>

                {/* Datos del Cliente */}
                <div className="bg-slate-50 p-3 rounded-xl space-y-3">
                  <h3 className="text-xs font-bold text-violet-600 uppercase tracking-wide">Datos del Cliente</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-1">Nombre Cliente</label>
                      <input type="text" name="clientName" value={formData.clientName} onChange={handleInputChange} className="w-full bg-white rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" placeholder="Ej. Juan Pérez" required />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-1">CC / NIT Cliente</label>
                      <input type="text" name="clientId" value={formData.clientId} onChange={handleInputChange} className="w-full bg-white rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" placeholder="Ej. 12345678" required />
                    </div>
                  </div>
                </div>

                {/* Datos del Proyecto */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Descripción de la Obra</label>
                    <textarea name="description" value={formData.description} onChange={handleInputChange} className="w-full bg-slate-50 rounded-lg p-2 text-slate-900 border border-slate-200 h-20 outline-none focus:border-blue-500 text-xs" placeholder="Ej. Instalación de pisos y enchape en baños..." required></textarea>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Valor Total ($)</label>
                      <input type="number" name="totalValue" value={formData.totalValue} onChange={handleInputChange} className="w-full bg-slate-50 rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" required />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Forma de Pago</label>
                      <input type="text" name="paymentTerms" value={formData.paymentTerms} onChange={handleInputChange} className="w-full bg-slate-50 rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" required />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Fecha de Inicio</label>
                      <input type="date" name="startDate" value={formData.startDate} onChange={handleInputChange} className="w-full bg-slate-50 rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" required />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Fecha Estimada Fin</label>
                      <input type="date" name="endDate" value={formData.endDate} onChange={handleInputChange} className="w-full bg-slate-50 rounded-lg p-2 text-slate-900 border border-slate-200 outline-none focus:border-blue-500 text-xs" required />
                    </div>
                  </div>
                </div>

                {/* Subidas y Configuraciones */}
                <div className="bg-slate-50 p-3 rounded-xl space-y-3 text-xs">
                  <h3 className="text-xs font-bold text-amber-600 uppercase tracking-wide">Opciones del Documento</h3>

                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Logo del Contratista (Imagen)</label>
                    <input type="file" accept="image/*" onChange={handleLogoChange} className="w-full text-slate-500 text-xs file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:cursor-pointer" />
                    {logoBase64 && (
                      <div className="mt-2 flex items-center gap-2">
                        <img src={logoBase64} alt="Previsualización" className="h-8 max-w-[80px] rounded object-contain border border-slate-200" />
                        <button type="button" onClick={() => setLogoBase64('')} className="text-rose-500 hover:text-rose-600">Remover</button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <label className="flex items-center gap-2 text-slate-600 select-none cursor-pointer">
                      <input type="checkbox" checked={hasPenaltyClause} onChange={e => setHasPenaltyClause(e.target.checked)} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 w-4 h-4" />
                      <span>Incluir Cláusula Penal (Multa por incumplimiento)</span>
                    </label>

                    {hasPenaltyClause && (
                      <div className="pl-6 animate-fade-in">
                        <label className="inline-flex items-center gap-1.5 text-slate-500">
                          <span>Porcentaje de multa:</span>
                          <input type="number" name="penaltyPercent" value={formData.penaltyPercent} onChange={handleInputChange} min="1" max="100" className="w-16 bg-white rounded-lg p-1 text-slate-900 border border-slate-200 text-center outline-none focus:border-blue-500 text-xs" />
                          <span>%</span>
                        </label>
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-slate-600 select-none cursor-pointer">
                      <input type="checkbox" checked={showSignatureBoxes} onChange={e => setShowSignatureBoxes(e.target.checked)} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 w-4 h-4" />
                      <span>Mostrar cajas para firmas físicas</span>
                    </label>
                  </div>
                </div>

                <button onClick={generateContract} className="w-full bg-gradient-to-br from-blue-600 to-blue-700 text-white font-bold py-3 rounded-xl mt-4 shadow-md shadow-blue-500/30 hover:shadow-lg transition">
                  Generar Borrador
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <textarea
                  value={contractPreview}
                  onChange={e => setContractPreview(e.target.value)}
                  className="w-full bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-900 h-64 outline-none focus:border-blue-500 custom-scrollbar resize-none leading-relaxed"
                />

                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setStep(1)} className="flex-1 min-w-[70px] bg-slate-100 text-slate-700 font-bold py-2.5 rounded-xl hover:bg-slate-200 transition text-xs">
                    Editar
                  </button>
                  <button onClick={() => setShowPreviewModal(true)} className="flex-1 min-w-[70px] bg-blue-600 text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 transition text-xs">
                    Preview
                  </button>
                  <button
                    onClick={descargarPdf} disabled={descargando}
                    className="flex-1 min-w-[70px] bg-rose-600 text-white font-bold py-2.5 rounded-xl hover:bg-rose-700 transition text-xs disabled:opacity-60 flex items-center justify-center gap-1"
                  >
                    {descargando ? <><i className="fa-solid fa-circle-notch animate-spin"></i> Generando…</> : <><i className="fa-solid fa-file-pdf"></i> PDF</>}
                  </button>
                  <button
                    onClick={() => setShowShareOptions(!showShareOptions)}
                    className={`flex-1 min-w-[70px] text-white font-bold py-2.5 rounded-xl transition text-xs flex items-center justify-center gap-1 ${showShareOptions ? 'bg-violet-600 hover:bg-violet-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
                  >
                    <i className="fa-solid fa-share-nodes"></i> Compartir
                  </button>
                </div>

                {renderResultado()}

                {showShareOptions && (
                  <div className="bg-slate-50 p-4 rounded-xl space-y-4 animate-scale-in">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                      <i className="fa-solid fa-share text-blue-600"></i> Opciones de Envío (PDF)
                    </h3>

                    {/* WhatsApp Button */}
                    <button
                      onClick={handleShareToWhatsapp}
                      disabled={sharingWhatsapp}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition text-xs"
                    >
                      {sharingWhatsapp ? (
                        <>
                          <i className="fa-solid fa-circle-notch animate-spin"></i> Generando PDF...
                        </>
                      ) : (
                        <>
                          <i className="fa-brands fa-whatsapp text-sm"></i> Compartir por WhatsApp
                        </>
                      )}
                    </button>

                    {/* Worky Chat Dropdown */}
                    {onShareContractPdf && contacts.length > 0 && (
                      <div className="space-y-2 border-t border-slate-200 pt-3">
                        <label className="block text-[10px] text-slate-500 font-bold uppercase">Enviar al chat de Worky</label>
                        <div className="flex gap-2">
                          <select
                            value={selectedContactForShare}
                            onChange={e => setSelectedContactForShare(e.target.value)}
                            className="flex-1 bg-white text-slate-900 p-2 rounded-lg border border-slate-200 outline-none text-xs"
                          >
                            <option value="">-- Elige un contacto --</option>
                            {contacts.map(c => (
                              <option key={c.id} value={c.id}>{c.clientName}</option>
                            ))}
                          </select>
                          <button
                            onClick={handleShareToWorky}
                            disabled={!selectedContactForShare || shareSuccess || sharingWorky}
                            className="bg-gradient-to-br from-blue-600 to-blue-700 hover:shadow-lg disabled:opacity-50 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-md shadow-blue-500/30 transition flex items-center justify-center min-w-[85px]"
                          >
                            {sharingWorky ? (
                              <i className="fa-solid fa-circle-notch animate-spin"></i>
                            ) : shareSuccess ? (
                              '¡Enviado!'
                            ) : (
                              'Enviar PDF'
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* High-Fidelity Paper sheet preview overlay */}
      {showPreviewModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-[1000] animate-fade-in" onClick={() => setShowPreviewModal(false)}>
          <div
            className="bg-white text-black w-full max-w-2xl rounded-2xl shadow-xl p-6 md:p-8 max-h-[90vh] overflow-y-auto relative animate-scale-in flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Control Bar */}
            <div className="flex justify-between items-center pb-4 mb-4 border-b border-slate-200">
              <span className="font-bold text-slate-700 text-sm flex items-center gap-1.5">
                <i className="fa-solid fa-file-pdf text-red-500 text-base"></i> Vista Previa de Impresión
              </span>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-700 flex items-center justify-center transition"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            {/* La hoja: exactamente el documento que saldrá en el PDF. El texto del
                usuario ya viene escapado por el constructor. */}
            <div
              className="flex-1 bg-white p-8 md:p-12 shadow-inner border border-slate-200 rounded-lg max-w-[800px] mx-auto w-full"
              dangerouslySetInnerHTML={{ __html: documentoHtml() }}
            />

            {/* Actions inside Preview */}
            <div className="flex flex-col gap-4 mt-5 pt-3 border-t border-slate-100">
              {renderResultado()}
              <div className="flex gap-3">
                <button
                  onClick={descargarPdf} disabled={descargando}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold py-2.5 rounded-lg text-xs transition flex items-center justify-center gap-1.5"
                >
                  {descargando ? <><i className="fa-solid fa-circle-notch animate-spin"></i> Generando…</> : <><i className="fa-solid fa-file-pdf"></i> Descargar PDF</>}
                </button>
                {puedeImprimir && (
                  <button
                    onClick={handlePrint}
                    className="bg-white border border-slate-300 text-slate-700 font-bold py-2.5 px-3 rounded-lg text-xs transition hover:bg-slate-50"
                    title="Imprimir"
                  >
                    <i className="fa-solid fa-print"></i>
                  </button>
                )}
                <button
                  onClick={() => setShowShareOptions(!showShareOptions)}
                  className={`flex-1 text-white font-bold py-2.5 rounded-lg transition text-xs flex items-center justify-center gap-1.5 ${showShareOptions ? 'bg-violet-600 hover:bg-violet-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
                >
                  <i className="fa-solid fa-share-nodes"></i> Compartir PDF
                </button>
                <button
                  onClick={() => { setShowPreviewModal(false); setShowShareOptions(false); }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-6 rounded-lg text-xs transition"
                >
                  Cerrar
                </button>
              </div>

              {showShareOptions && (
                <div className="bg-slate-50 p-4 rounded-xl space-y-4 animate-scale-in text-black">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-share text-blue-600"></i> Enviar Contrato en PDF
                  </h3>

                  {/* WhatsApp Button */}
                  <button
                    onClick={handleShareToWhatsapp}
                    disabled={sharingWhatsapp}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition text-xs"
                  >
                    {sharingWhatsapp ? (
                      <>
                        <i className="fa-solid fa-circle-notch animate-spin"></i> Generando PDF...
                      </>
                    ) : (
                      <>
                        <i className="fa-brands fa-whatsapp text-sm"></i> Enviar por WhatsApp
                      </>
                    )}
                  </button>

                  {/* Worky Chat Dropdown */}
                  {onShareContractPdf && contacts.length > 0 && (
                    <div className="space-y-2 border-t border-slate-200 pt-3">
                      <label className="block text-[10px] text-slate-500 font-bold uppercase">Enviar al chat de Worky</label>
                      <div className="flex gap-2">
                        <select
                          value={selectedContactForShare}
                          onChange={e => setSelectedContactForShare(e.target.value)}
                          className="flex-1 bg-white text-slate-900 p-2 rounded-lg border border-slate-200 outline-none text-xs"
                        >
                          <option value="">-- Elige un contacto --</option>
                          {contacts.map(c => (
                            <option key={c.id} value={c.id}>{c.clientName}</option>
                          ))}
                        </select>
                        <button
                          onClick={handleShareToWorky}
                          disabled={!selectedContactForShare || shareSuccess || sharingWorky}
                          className="bg-gradient-to-br from-blue-600 to-blue-700 hover:shadow-lg disabled:opacity-50 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-md shadow-blue-500/30 transition flex items-center justify-center min-w-[85px]"
                        >
                          {sharingWorky ? (
                            <i className="fa-solid fa-circle-notch animate-spin"></i>
                          ) : shareSuccess ? (
                            '¡Enviado!'
                          ) : (
                            'Enviar PDF'
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
