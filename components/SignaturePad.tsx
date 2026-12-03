import React, { useRef, useState, useEffect } from 'react';

interface SignaturePadProps {
  onSave: (signature: string) => void;
  onClose: () => void;
  currentSignature?: string;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({ onSave, onClose, currentSignature }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [context, setContext] = useState<CanvasRenderingContext2D | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        setContext(ctx);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        // Si hay firma existente, cargarla
        if (currentSignature) {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, 0, 0);
          };
          img.src = currentSignature;
        }
      }
    }
  }, [currentSignature]);

  // El lienzo se dibuja a 600×300 pero se muestra al ancho de la caja (`w-full`),
  // que casi nunca es 600. Sin escalar, el trazo caía donde no era y solo una
  // zona de la caja "reconocía" la firma.
  const puntoDe = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const origen = 'touches' in e ? e.touches[0] : e;
    return {
      x: (origen.clientX - rect.left) * (canvas.width / rect.width),
      y: (origen.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!context) return;
    setIsDrawing(true);
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const { x, y } = puntoDe(e, canvas);
    
    context.beginPath();
    context.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !context) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    if ('touches' in e) e.preventDefault();
    const { x, y } = puntoDe(e, canvas);

    context.lineTo(x, y);
    context.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    if (!context || !canvasRef.current) return;
    context.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
  };

  const saveSignature = () => {
    if (!canvasRef.current) return;
    const dataURL = canvasRef.current.toDataURL('image/png');
    onSave(dataURL);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl animate-scale-in">
        {/* Header */}
        <div className="bg-[#2563EB] p-6 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <i className="fa-solid fa-signature text-white text-xl"></i>
              </div>
              <h2 className="text-white text-xl font-bold tracking-tight">Firma Digital</h2>
            </div>
            <button onClick={onClose} className="text-white/80 hover:text-white min-w-[44px] min-h-[44px] rounded-xl hover:bg-white/10 flex items-center justify-center text-xl">
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>

        {/* Canvas Area */}
        <div className="p-6">
          <div className="mb-4 text-sm text-gray-600 bg-blue-50 p-3 rounded-lg border border-blue-200">
            <i className="fa-solid fa-info-circle text-blue-600 mr-2"></i>
            Dibuja tu firma con el mouse o dedo en el área a continuación
          </div>
          
          <div className="border-2 border-gray-300 rounded-lg overflow-hidden bg-white mb-6 shadow-inner">
            <canvas
              ref={canvasRef}
              width={600}
              height={300}
              className="w-full cursor-crosshair touch-none"
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-3">
            <button
              onClick={clearCanvas}
              className="flex-1 bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg font-semibold transition flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-eraser"></i>
              Borrar
            </button>
            <button
              onClick={saveSignature}
              className="flex-1 min-h-[44px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-6 py-3 rounded-xl font-semibold transition flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-check"></i>
              Guardar Firma
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
