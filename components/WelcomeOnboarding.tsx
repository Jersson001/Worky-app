import React, { useState } from 'react';
import { FAMILIAS, tiposDe } from '../utils/tiposDeNegocio';
import { UserProfileData } from '../types';
import { normalizarContactoWhatsApp } from '../utils/contactoWhatsApp';

interface WelcomeOnboardingProps {
  onComplete: (userData: UserProfileData) => Promise<void>;
  onBack?: () => void;
  initialEmail?: string;
  initialPhone?: string;
  initialName?: string;
}

export const WelcomeOnboarding: React.FC<WelcomeOnboardingProps> = ({ onComplete, onBack, initialEmail = '', initialPhone = '', initialName = '' }) => {
  // Cargar credenciales temporales si existen
  const tempCreds = localStorage.getItem('tempCredentials');
  const savedCreds = tempCreds ? JSON.parse(tempCreds) : null;

  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [businessType, setBusinessType] = useState('');
  const [businessLogo, setBusinessLogo] = useState('');
  const [username, setUsername] = useState(savedCreds?.username || '');
  const [password, setPassword] = useState(savedCreds?.password || '');
  const [email, setEmail] = useState(savedCreds?.email || initialEmail);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [nit, setNit] = useState('');
  const [address, setAddress] = useState('');
  // Dónde está el punto de venta. Sale en el catálogo, debajo del nombre, para
  // quien escanea el QR y quiere volver.
  const [local, setLocal] = useState('');
  const [centroComercial, setCentroComercial] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('Colombia');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setBusinessLogo(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSkip = async () => {
    setIsSubmitting(true);
    setSubmitError('');
    const nombre = ownerName.trim() || initialName;
    const userData: UserProfileData = {
      businessName: nombre,
      ownerName: nombre,
      phone: normalizarContactoWhatsApp(phone || initialPhone),
      businessType: '',
      businessLogo: '',
      username: '',
      password: '',
      email: email || initialEmail,
      nit: '',
      address: '',
      local: '',
      centroComercial: '',
      city: '',
      country: 'Colombia',
    };
    try {
      await onComplete(userData);
      localStorage.removeItem('tempCredentials');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Error desconocido';
      setSubmitError(errorMsg);
      setIsSubmitting(false);
    }
  };

  const handleComplete = async () => {
    setIsSubmitting(true);
    setSubmitError('');

    const userData: UserProfileData = {
      businessName,
      ownerName,
      phone: normalizarContactoWhatsApp(phone),
      businessType,
      businessLogo,
      username: '',
      password: '',
      email: email || initialEmail,
      nit,
      address,
      local,
      centroComercial,
      city,
      country,
    };

    try {
      // Guardar perfil en Supabase. Esperar a que termine.
      await onComplete(userData);
      // Si llegamos aquí, guardó exitosamente.
      localStorage.removeItem('tempCredentials');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Error desconocido';
      setSubmitError(errorMsg);
      setIsSubmitting(false);
      // No continuar hasta que se arregle
    }
  };

  const canComplete = businessName.trim() && ownerName.trim() && city.trim() && country.trim() && phone.trim() && businessType.trim();

  return (
    <div className="flex h-screen w-screen bg-[#F8FAFC] font-sans overflow-hidden">
      {/* Fondo sutil */}
      <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:28px_28px] opacity-40 pointer-events-none"></div>

      {/* Contenido */}
      <div className="relative z-10 w-full flex items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-2xl">
          {/* Header */}
          <div className="text-center mb-8 animate-fade-in">
            <img src="/worky-logo.png" alt="Worky" className="w-44 mx-auto mb-4" />
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2 tracking-tight">
              ¡Bienvenido a Worky!
            </h1>
            <p className="text-slate-500 text-base sm:text-lg">
              Configura tu perfil de negocio
            </p>
          </div>

          {/* Card del formulario */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-10 animate-scale-in max-h-[70vh] overflow-y-auto">
            <div className="space-y-6">
              {/* Botón atrás y título */}
              <div className="flex items-center gap-4">
                {onBack && (
                  <button
                    onClick={onBack}
                    className="w-11 h-11 flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                  >
                    <i className="fa-solid fa-arrow-left"></i>
                  </button>
                )}
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <i className="fa-solid fa-briefcase text-[#2563EB]"></i>
                  Información de tu negocio
                </h2>
              </div>

              {/* Aviso: para qué sirve registrar el negocio */}
              <div className="flex items-start gap-3 bg-indigo-50 border border-indigo-200 rounded-xl p-4">
                <i className="fa-solid fa-file-invoice text-indigo-500 mt-0.5 flex-shrink-0"></i>
                <p className="text-sm text-indigo-800 leading-snug">
                  <span className="font-bold">Registra tu negocio</span> para crear tus documentos personalizados —cotizaciones, facturas y cuentas de cobro— con tu logo y datos.
                </p>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Nombre del Negocio *
                </label>
                <input 
                  type="text" 
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                  placeholder="Ej: Carpintería El Roble"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Tu Nombre Completo *
                </label>
                <input 
                  type="text" 
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                  placeholder="Ej: Juan Pérez"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Tipo de Negocio *
                </label>
                <select 
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                >
                  <option value="">Selecciona una opción</option>
                  {FAMILIAS.map(f => {
                    const tipos = tiposDe(f.key);
                    if (!tipos.length) return null;
                    const opciones = tipos.map(t => (
                      <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>
                    ));
                    // «Otro» no necesita encabezado: va suelto al final.
                    return f.label
                      ? <optgroup key={f.key} label={f.label}>{opciones}</optgroup>
                      : <React.Fragment key={f.key}>{opciones}</React.Fragment>;
                  })}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Celular o usuario de WhatsApp *
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                  placeholder="+57 300 123 4567 o @usuario"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">
                    Ciudad *
                  </label>
                  <input 
                    type="text" 
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                    placeholder="Ej: Bogotá"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">
                    País *
                  </label>
                  <input 
                    type="text" 
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                    placeholder="Colombia"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  NIT / RUT / Cédula (opcional)
                </label>
                <input 
                  type="text" 
                  value={nit}
                  onChange={(e) => setNit(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                  placeholder="Ej: 900.123.456-7 o 12.345.678-9"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Dirección (opcional)
                </label>
                <input 
                  type="text" 
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                  placeholder="Ej: Calle 123 # 45-67, Of. 301"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Local (opcional)
                </label>
                <input
                  type="text"
                  value={local}
                  onChange={(e) => setLocal(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                  placeholder="Ej: Local 203"
                />
                <p className="text-xs text-slate-500 mt-1.5">Sale en tu catálogo, para que quien escanee el QR sepa dónde encontrarte.</p>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Centro comercial (opcional)
                </label>
                <input
                  type="text"
                  value={centroComercial}
                  onChange={(e) => setCentroComercial(e.target.value)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition font-medium text-slate-800"
                  placeholder="Ej: Centro Comercial Titán Plaza"
                />
                <p className="text-xs text-slate-500 mt-1.5">Déjalo vacío si tu negocio no está en uno.</p>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Logo del Negocio (opcional)
                </label>
                <div className="flex items-center gap-4">
                  {businessLogo ? (
                    <div className="w-24 h-24 rounded-xl bg-slate-100 border-2 border-slate-200 flex items-center justify-center overflow-hidden">
                      <img src={businessLogo} alt="Logo" className="max-w-full max-h-full object-contain" />
                    </div>
                  ) : (
                    <div className="w-24 h-24 rounded-xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                      <i className="fa-solid fa-image text-3xl"></i>
                    </div>
                  )}
                  <div className="flex-1">
                    <label className="cursor-pointer inline-block px-6 py-3 bg-indigo-100 text-indigo-700 rounded-xl font-semibold hover:bg-indigo-200 transition">
                      <i className="fa-solid fa-upload mr-2"></i>
                      {businessLogo ? 'Cambiar Logo' : 'Subir Logo'}
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden"
                        onChange={handleLogoUpload}
                      />
                    </label>
                    {businessLogo && (
                      <button
                        onClick={() => setBusinessLogo('')}
                        className="ml-2 px-4 py-3 text-red-600 hover:bg-red-50 rounded-xl font-semibold transition"
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {submitError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {submitError}
                </div>
              )}

              <button
                onClick={handleComplete}
                disabled={!canComplete || isSubmitting}
                className="w-full min-h-[44px] bg-[#2563EB] text-white py-3.5 rounded-xl font-semibold text-base hover:bg-[#1D4ED8] transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                    Guardando...
                  </>
                ) : (
                  <>
                    Completar Registro
                    <i className="fa-solid fa-check"></i>
                  </>
                )}
              </button>

              <button
                onClick={() => void handleSkip()}
                disabled={isSubmitting}
                className="w-full text-slate-500 hover:text-slate-700 py-2 text-sm font-semibold transition disabled:opacity-50"
              >
                Saltar paso — lo completo después
              </button>
            </div>
          </div>

          {/* Footer */}
          <p className="mt-6 text-center text-slate-500 text-sm">
            Podrás modificar esta información más tarde en Configuración
          </p>
        </div>
      </div>

      <style>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes scale-in {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .animate-fade-in {
          animation: fade-in 0.6s ease-out;
        }

        .animate-scale-in {
          animation: scale-in 0.4s ease-out;
        }
      `}</style>
    </div>
  );
};
