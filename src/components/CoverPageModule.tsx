import React from 'react';
import { jsPDF } from 'jspdf';
import { Check, Minus, Plus, Users } from 'lucide-react';
import { CoverTemplateId, ExposeCoverMetadata, ExposeDocument, PlanPart } from '../types';

export interface CountryPreset {
  name: string;
  republicTitle: string;
  motto: string;
  ministry: string;
}

export const COUNTRY_PRESETS: CountryPreset[] = [
  {
    name: 'Sénégal',
    republicTitle: 'République du Sénégal',
    motto: 'Un Peuple - Un But - Une Foi',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: 'Gabon',
    republicTitle: 'République Gabonaise',
    motto: 'Union - Travail - Justice',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: "Côte d'Ivoire",
    republicTitle: "République de Côte d'Ivoire",
    motto: 'Union - Discipline - Travail',
    ministry: "Ministère de l'Éducation Nationale et de l'Alphabétisation",
  },
  {
    name: 'Cameroun',
    republicTitle: 'République du Cameroun',
    motto: 'Paix - Travail - Patrie',
    ministry: 'Ministère des Enseignements Secondaires',
  },
  {
    name: 'Mali',
    republicTitle: 'République du Mali',
    motto: 'Un Peuple - Un But - Une Foi',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: 'Guinée',
    republicTitle: 'République de Guinée',
    motto: 'Travail - Justice - Solidarité',
    ministry: "Ministère de l'Enseignement Pré-Universitaire",
  },
  {
    name: 'Burkina Faso',
    republicTitle: 'Burkina Faso',
    motto: 'Unité - Progrès - Justice',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: 'Togo',
    republicTitle: 'République Togolaise',
    motto: 'Travail - Liberté - Patrie',
    ministry: 'Ministère des Enseignements Primaire et Secondaire',
  },
  {
    name: 'Bénin',
    republicTitle: 'République du Bénin',
    motto: 'Fraternité - Justice - Travail',
    ministry: 'Ministère des Enseignements Secondaire, Technique et de la Formation Professionnelle',
  },
  {
    name: 'Niger',
    republicTitle: 'République du Niger',
    motto: 'Fraternité - Travail - Progrès',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: 'Tchad',
    republicTitle: 'République du Tchad',
    motto: 'Unité - Travail - Progrès',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: 'Congo',
    republicTitle: 'République du Congo',
    motto: 'Unité - Travail - Progrès',
    ministry: "Ministère de l'Enseignement Préscolaire, Primaire, Secondaire",
  },
  {
    name: 'RD Congo',
    republicTitle: 'République Démocratique du Congo',
    motto: 'Justice - Paix - Travail',
    ministry: "Ministère de l'Éducation Nationale et Nouvelle Citoyenneté",
  },
  {
    name: 'France',
    republicTitle: 'République Française',
    motto: 'Liberté - Égalité - Fraternité',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: 'Maroc',
    republicTitle: 'Royaume du Maroc',
    motto: 'Dieu - La Patrie - Le Roi',
    ministry: "Ministère de l'Éducation Nationale",
  },
  {
    name: 'Autre pays',
    republicTitle: 'République / Pays',
    motto: 'Unité - Travail - Réussite',
    ministry: "Ministère de l'Éducation Nationale",
  },
];

export function createDefaultCoverMetadata(params: {
  subject?: string;
  classLevel?: string;
  title?: string;
  studentName?: string;
  country?: string;
}): ExposeCoverMetadata {
  const preset =
    COUNTRY_PRESETS.find((c) => c.name === (params.country || 'Sénégal')) || COUNTRY_PRESETS[0];
  const subj = (params.subject || 'Culture générale').trim();
  const level = (params.classLevel || '3e').trim();
  const participant1 = (params.studentName || 'Élève 1').trim();

  return {
    templateId: 'officiel',
    country: preset.name,
    republicTitle: preset.republicTitle,
    motto: preset.motto,
    ministry: preset.ministry,
    schoolName: 'Lycée / Collège d’Excellence',
    departmentOrClass: `Classe : ${level}`,
    subjectLabel: `Exposé de ${subj}`,
    themeTitle: (params.title || 'Thème de l’exposé').trim(),
    participantCount: 1,
    participants: [participant1],
    supervisorName: 'M. / Mme le Professeur',
    academicYear: '2025-2026',
  };
}

export function CountryFlagSvg({
  country,
  className = 'w-14 h-9',
}: {
  country: string;
  className?: string;
}) {
  switch (country) {
    case 'Sénégal':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Sénégal">
          <rect x="0" y="0" width="30" height="60" fill="#00853F" />
          <rect x="30" y="0" width="30" height="60" fill="#FDEF42" />
          <rect x="60" y="0" width="30" height="60" fill="#E31B23" />
          <polygon
            points="45,19 48,28 57,28 50,33 52,42 45,37 38,42 40,33 33,28 42,28"
            fill="#00853F"
          />
        </svg>
      );
    case 'Gabon':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Gabon">
          <rect x="0" y="0" width="90" height="20" fill="#009E60" />
          <rect x="0" y="20" width="90" height="20" fill="#FCD116" />
          <rect x="0" y="40" width="90" height="20" fill="#3A75C4" />
        </svg>
      );
    case "Côte d'Ivoire":
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau de Côte d'Ivoire">
          <rect x="0" y="0" width="30" height="60" fill="#F77F00" />
          <rect x="30" y="0" width="30" height="60" fill="#FFFFFF" />
          <rect x="60" y="0" width="30" height="60" fill="#009E60" />
        </svg>
      );
    case 'Cameroun':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Cameroun">
          <rect x="0" y="0" width="30" height="60" fill="#007A5E" />
          <rect x="30" y="0" width="30" height="60" fill="#CE1126" />
          <rect x="60" y="0" width="30" height="60" fill="#FCD116" />
          <polygon
            points="45,20 47.5,27.5 55.5,27.5 49,32 51.5,39.5 45,35 38.5,39.5 41,32 34.5,27.5 42.5,27.5"
            fill="#FCD116"
          />
        </svg>
      );
    case 'Mali':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Mali">
          <rect x="0" y="0" width="30" height="60" fill="#14B53A" />
          <rect x="30" y="0" width="30" height="60" fill="#FCD116" />
          <rect x="60" y="0" width="30" height="60" fill="#CE1126" />
        </svg>
      );
    case 'Guinée':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau de Guinée">
          <rect x="0" y="0" width="30" height="60" fill="#CE1126" />
          <rect x="30" y="0" width="30" height="60" fill="#FCD116" />
          <rect x="60" y="0" width="30" height="60" fill="#009460" />
        </svg>
      );
    case 'Burkina Faso':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Burkina Faso">
          <rect x="0" y="0" width="90" height="30" fill="#EF2B2D" />
          <rect x="0" y="30" width="90" height="30" fill="#009E49" />
          <polygon
            points="45,20 47.5,27.5 55.5,27.5 49,32 51.5,39.5 45,35 38.5,39.5 41,32 34.5,27.5 42.5,27.5"
            fill="#FCD116"
          />
        </svg>
      );
    case 'Togo':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Togo">
          <rect x="0" y="0" width="90" height="12" fill="#006A4E" />
          <rect x="0" y="12" width="90" height="12" fill="#FFCE00" />
          <rect x="0" y="24" width="90" height="12" fill="#006A4E" />
          <rect x="0" y="36" width="90" height="12" fill="#FFCE00" />
          <rect x="0" y="48" width="90" height="12" fill="#006A4E" />
          <rect x="0" y="0" width="36" height="36" fill="#D21034" />
          <polygon
            points="18,8 20.5,15.5 28,15.5 22,20 24.5,27.5 18,23 11.5,27.5 14,20 8,15.5 15.5,15.5"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'Bénin':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Bénin">
          <rect x="0" y="0" width="34" height="60" fill="#008751" />
          <rect x="34" y="0" width="56" height="30" fill="#FCD116" />
          <rect x="34" y="30" width="56" height="30" fill="#E8112D" />
        </svg>
      );
    case 'Niger':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Niger">
          <rect x="0" y="0" width="90" height="20" fill="#E05206" />
          <rect x="0" y="20" width="90" height="20" fill="#FFFFFF" />
          <rect x="0" y="40" width="90" height="20" fill="#0DB02B" />
          <circle cx="45" cy="30" r="7.5" fill="#E05206" />
        </svg>
      );
    case 'Tchad':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Tchad">
          <rect x="0" y="0" width="30" height="60" fill="#002664" />
          <rect x="30" y="0" width="30" height="60" fill="#FECB00" />
          <rect x="60" y="0" width="30" height="60" fill="#C60C30" />
        </svg>
      );
    case 'Congo':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Congo">
          <rect x="0" y="0" width="90" height="60" fill="#FBDE4A" />
          <polygon points="0,0 60,0 0,60" fill="#009543" />
          <polygon points="90,60 30,60 90,0" fill="#DC241F" />
        </svg>
      );
    case 'RD Congo':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau de RD Congo">
          <rect x="0" y="0" width="90" height="60" fill="#007FFF" />
          <polygon points="0,48 75,0 90,0 90,12 15,60 0,60" fill="#F7D618" />
          <polygon points="0,51 80,0 90,0 90,9 10,60 0,60" fill="#CE1021" />
          <polygon points="15,8 17.5,15 25,15 19,19.5 21,26.5 15,22 9,26.5 11,19.5 5,15 12.5,15" fill="#F7D618" />
        </svg>
      );
    case 'France':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau de France">
          <rect x="0" y="0" width="30" height="60" fill="#002395" />
          <rect x="30" y="0" width="30" height="60" fill="#FFFFFF" />
          <rect x="60" y="0" width="30" height="60" fill="#ED2939" />
        </svg>
      );
    case 'Maroc':
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Drapeau du Maroc">
          <rect x="0" y="0" width="90" height="60" fill="#C1272D" />
          <polygon
            points="45,17 48.5,27 59,27 50.5,33 54,43 45,37 36,43 39.5,33 31,27 41.5,27"
            fill="none"
            stroke="#006233"
            strokeWidth="2.5"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 90 60" className={className} aria-label="Emblème académique">
          <rect x="0" y="0" width="90" height="60" fill="#0B1E42" />
          <rect x="6" y="6" width="78" height="48" fill="none" stroke="#FF7A18" strokeWidth="2.5" />
          <circle cx="45" cy="30" r="13" fill="#FF7A18" />
        </svg>
      );
  }
}

export function CoverPageConfigurator({
  cover,
  onChange,
  compact = false,
}: {
  cover: ExposeCoverMetadata;
  onChange: (next: ExposeCoverMetadata) => void;
  compact?: boolean;
}) {
  const handleSelectCountry = (countryName: string) => {
    const preset = COUNTRY_PRESETS.find((c) => c.name === countryName);
    if (!preset) {
      onChange({ ...cover, country: countryName });
      return;
    }
    onChange({
      ...cover,
      country: preset.name,
      republicTitle: preset.republicTitle,
      motto: preset.motto,
      ministry: preset.ministry,
    });
  };

  const handleParticipantCountChange = (nextCount: number) => {
    const clamped = Math.min(10, Math.max(1, nextCount));
    const nextParticipants = Array.from({ length: clamped }, (_, i) => {
      return cover.participants[i] ?? `Participant ${i + 1}`;
    });
    onChange({
      ...cover,
      participantCount: clamped,
      participants: nextParticipants,
    });
  };

  const handleParticipantName = (index: number, value: string) => {
    const updated = [...cover.participants];
    updated[index] = value;
    onChange({ ...cover, participants: updated });
  };

  return (
    <div className={`space-y-5 ${compact ? '' : 'bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0B1E42]">
            Page de garde (1ère page) & Participants
          </h3>
          <p className="text-xs text-slate-500">
            Choisis ton modèle, ton pays, le nombre de personnes et modifie librement chaque champ.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CountryFlagSvg country={cover.country} className="w-9 h-6 rounded border border-slate-200 shadow-xs" />
          <span className="text-xs font-bold text-[#0B1E42]">{cover.country}</span>
        </div>
      </div>

      {/* Model Selector (2 models matching the uploaded designs) */}
      <div>
        <label className="block text-xs font-bold text-[#0B1E42] mb-2">
          1. Choisis le modèle de ta 1ère page
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              {
                id: 'classique' as CoverTemplateId,
                name: 'Modèle 1 · Classique Académique',
                desc: 'Page encadrée épurée, bannière de matière, thème, participants & tuteur.',
              },
              {
                id: 'officiel' as CoverTemplateId,
                name: 'Modèle 2 · Officiel avec Plan & Drapeau',
                desc: 'Bordure décorative, drapeau du pays, plan complet encadré & liste numérotée.',
              },
            ] as const
          ).map((tpl) => {
            const active = cover.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onChange({ ...cover, templateId: tpl.id })}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                  active
                    ? 'border-[#FF7A18] bg-orange-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs sm:text-sm text-[#0B1E42]">
                    {tpl.name}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                      active
                        ? 'bg-[#FF7A18] border-[#FF7A18] text-white'
                        : 'border-slate-300'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1 leading-snug">{tpl.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Country + Participant Count */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-[#0B1E42] mb-1.5">
            2. C’est quel pays ?
          </label>
          <select
            value={cover.country}
            onChange={(e) => handleSelectCountry(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-sm font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          >
            {COUNTRY_PRESETS.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E42] mb-1.5">
            3. Présenté par : il y a combien de personnes ?
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleParticipantCountChange(cover.participantCount - 1)}
              className="w-11 h-11 rounded-xl bg-[#F2F5FA] border border-slate-200 hover:bg-slate-200 flex items-center justify-center text-[#0B1E42]"
            >
              <Minus className="w-4 h-4" />
            </button>
            <div className="flex-1 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center gap-2 font-display font-extrabold text-base text-[#0B1E42] tabular-nums">
              <Users className="w-4 h-4 text-[#FF7A18]" />
              {cover.participantCount} personne{cover.participantCount > 1 ? 's' : ''}
            </div>
            <button
              type="button"
              onClick={() => handleParticipantCountChange(cover.participantCount + 1)}
              className="w-11 h-11 rounded-xl bg-[#F2F5FA] border border-slate-200 hover:bg-slate-200 flex items-center justify-center text-[#0B1E42]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Participant Name Fields */}
      <div className="p-4 rounded-2xl bg-[#F2F5FA] border border-slate-200/80 space-y-2.5">
        <p className="text-xs font-bold text-[#0B1E42]">
          Noms des participants ({cover.participantCount}) :
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {Array.from({ length: cover.participantCount }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#0B1E42] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <input
                type="text"
                value={cover.participants[idx] || ''}
                onChange={(e) => handleParticipantName(idx, e.target.value)}
                placeholder={`Nom complet du participant ${idx + 1}`}
                className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Editable Institutional Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Intitulé officiel du pays
          </label>
          <input
            type="text"
            value={cover.republicTitle}
            onChange={(e) => onChange({ ...cover, republicTitle: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Devise du pays
          </label>
          <input
            type="text"
            value={cover.motto}
            onChange={(e) => onChange({ ...cover, motto: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Ministère / Tutelle
          </label>
          <input
            type="text"
            value={cover.ministry}
            onChange={(e) => onChange({ ...cover, ministry: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Établissement (Lycée / Collège / École)
          </label>
          <input
            type="text"
            value={cover.schoolName}
            onChange={(e) => onChange({ ...cover, schoolName: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Classe / Filière / Département
          </label>
          <input
            type="text"
            value={cover.departmentOrClass}
            onChange={(e) => onChange({ ...cover, departmentOrClass: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Titre de l’exposé (ex: Exposé de SVT)
          </label>
          <input
            type="text"
            value={cover.subjectLabel}
            onChange={(e) => onChange({ ...cover, subjectLabel: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Thème affiché sur la 1ère page
          </label>
          <input
            type="text"
            value={cover.themeTitle}
            onChange={(e) => onChange({ ...cover, themeTitle: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Professeur / Sous la direction de
          </label>
          <input
            type="text"
            value={cover.supervisorName}
            onChange={(e) => onChange({ ...cover, supervisorName: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Année scolaire
          </label>
          <input
            type="text"
            value={cover.academicYear}
            onChange={(e) => onChange({ ...cover, academicYear: e.target.value })}
            placeholder="2025-2026"
            className="w-full h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 text-xs font-semibold text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
          />
        </div>
      </div>
    </div>
  );
}

export function CoverPagePreview({
  cover,
  planParts,
}: {
  cover: ExposeCoverMetadata;
  planParts: Array<Pick<PlanPart, 'roman' | 'title'>>;
}) {
  const cleanParticipants = cover.participants.filter((p) => p.trim().length > 0);
  const participantList =
    cleanParticipants.length > 0 ? cleanParticipants : ['Participant 1'];

  if (cover.templateId === 'classique') {
    return (
      <div className="bg-[#DCEEFF] p-3 sm:p-5 rounded-2xl border-2 border-[#0B1E42] shadow-sm text-[#0B1E42]">
        <div className="border-2 border-[#0B1E42] bg-[#E8F4FF] p-5 sm:p-8 min-h-[540px] flex flex-col justify-between">
          {/* Top Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-[11px] sm:text-xs font-semibold leading-snug">
            <div className="space-y-1 max-w-xs text-center sm:text-left">
              <p className="font-bold">{cover.ministry}</p>
              <p className="tracking-widest text-slate-600">********</p>
              <p className="font-bold">{cover.schoolName}</p>
              <p className="tracking-widest text-slate-600">********</p>
              <p>{cover.departmentOrClass}</p>
            </div>
            <div className="text-center sm:text-right space-y-1">
              <p className="font-bold text-[#0B1E42]">{cover.republicTitle}</p>
              <p className="text-[11px] font-semibold text-emerald-700 italic">{cover.motto}</p>
            </div>
          </div>

          {/* Center Scroll Banner */}
          <div className="my-6 space-y-6 text-center">
            <div className="mx-auto max-w-lg bg-white border-2 border-[#0B1E42] rounded-xl px-6 py-3.5 shadow-sm">
              <p className="font-display text-lg sm:text-2xl font-extrabold uppercase tracking-wide text-[#0B1E42]">
                {cover.subjectLabel}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-widest underline underline-offset-4">
                SOUS LE THÈME :
              </p>
              <p className="font-display text-base sm:text-xl font-extrabold uppercase text-[#0B1E42] px-4">
                {cover.themeTitle}
              </p>
            </div>
          </div>

          {/* Participants & Supervisor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs sm:text-sm my-4 px-2">
            <div className="space-y-1.5">
              <p className="font-bold underline underline-offset-4">Participants :</p>
              <ul className="space-y-1 pl-2">
                {participantList.map((name, i) => (
                  <li key={i} className="font-semibold">
                    • {name}
                  </li>
                ))}
              </ul>
            </div>
            <div className="sm:text-right space-y-1.5">
              <p className="font-bold underline underline-offset-4">Sous la tutelle de :</p>
              <p className="font-semibold">{cover.supervisorName}</p>
            </div>
          </div>

          {/* Bottom Year */}
          <div className="text-center pt-4 border-t border-[#0B1E42]/20">
            <p className="font-display text-xs sm:text-sm font-extrabold">
              Année Scolaire : {cover.academicYear}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Modèle 2 : Officiel avec Plan & Drapeau
  return (
    <div
      className="p-2.5 sm:p-3.5 rounded-2xl border-4 border-[#1D4E89] bg-white shadow-sm text-[#0B1E42]"
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(29,78,137,0.12) 0, rgba(29,78,137,0.12) 6px, rgba(255,122,24,0.12) 6px, rgba(255,122,24,0.12) 12px)',
      }}
    >
      <div className="bg-white border-2 border-[#1D4E89] p-5 sm:p-7 min-h-[560px] flex flex-col justify-between gap-5">
        {/* Top Row: Flag + Republic/School + Crest */}
        <div className="flex items-start justify-between gap-3">
          <div className="shrink-0 pt-1">
            <CountryFlagSvg
              country={cover.country}
              className="w-12 h-8 sm:w-16 sm:h-10 border border-slate-200"
            />
          </div>

          <div className="text-center flex-1 space-y-0.5 text-[11px] sm:text-xs">
            <p className="font-bold">{cover.republicTitle}</p>
            <p className="text-[10px] sm:text-[11px] italic text-slate-600">{cover.motto}</p>
            <p className="font-semibold">{cover.ministry}</p>
            <p className="font-bold text-[#0B1E42]">{cover.schoolName}</p>
            <p className="font-semibold">{cover.departmentOrClass}</p>
            <p className="tracking-widest text-slate-400 pt-0.5">••••••••••••••••••••••••••••</p>
          </div>

          <div className="shrink-0 pt-1 hidden xs:block sm:block">
            <div className="w-12 h-10 sm:w-14 sm:h-10 border border-[#1D4E89]/30 rounded flex items-center justify-center bg-sky-50 text-[#1D4E89] font-display font-extrabold text-[10px]">
              EXPOSÉ+
            </div>
          </div>
        </div>

        {/* Title & Theme Frame */}
        <div className="text-center space-y-2.5">
          <p className="font-display text-lg sm:text-xl font-extrabold underline underline-offset-4">
            {cover.subjectLabel} :
          </p>
          <div className="mx-auto max-w-xl border-2 border-[#4A7EC7] bg-amber-50/70 px-4 py-2 rounded-md">
            <p className="font-display text-sm sm:text-base font-extrabold text-[#B45309]">
              Thème : {cover.themeTitle}
            </p>
          </div>
        </div>

        {/* Plan Card */}
        <div className="space-y-1.5">
          <p className="text-center font-display text-base sm:text-lg font-extrabold underline underline-offset-4">
            PLAN :
          </p>
          <div className="mx-auto max-w-xl border-2 border-[#4A7EC7] rounded-xl px-5 py-3.5 bg-white shadow-xs text-center space-y-1 text-xs sm:text-sm font-semibold">
            <p className="font-extrabold uppercase">INTRODUCTION</p>
            {planParts.map((part) => (
              <p key={part.roman}>
                {part.roman}/ {part.title}
              </p>
            ))}
            <p className="font-extrabold uppercase">CONCLUSION</p>
          </div>
        </div>

        {/* Bottom Presenters & Supervisor */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="bg-[#7AA9E8] text-white rounded-2xl px-6 py-3.5 min-w-[210px] border border-[#5387CE] text-center space-y-1">
            <p className="text-xs font-extrabold underline underline-offset-2 italic">
              Présenté par :
            </p>
            {participantList.map((name, idx) => (
              <p key={idx} className="text-xs font-bold">
                {String(idx + 1).padStart(2, '0')}/ {name}
              </p>
            ))}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-bold text-[#0B1E42]">
              Sous la direction de {cover.supervisorName}
            </p>
          </div>
        </div>

        {/* Bottom Year Bar */}
        <div className="bg-[#8BB5EC] border border-[#5A8FD8] py-1.5 px-4 text-center rounded-sm">
          <p className="font-display text-xs font-extrabold text-[#B91C1C] tracking-wide">
            ANNÉE SCOLAIRE : {cover.academicYear}
          </p>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// REAL PDF & WORD (.doc) DOWNLOAD EXPORTS (works in iframes & mobile browsers)
// ============================================================================

function normalizePdfText(str: string): string {
  return String(str || '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/–|—/g, '-')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/\u00A0/g, ' ');
}

function drawFlagInPdf(doc: jsPDF, country: string, x: number, y: number, w: number, h: number) {
  doc.setDrawColor(180, 190, 205);
  doc.setLineWidth(0.2);
  switch (country) {
    case 'Sénégal': {
      doc.setFillColor(0, 133, 63);
      doc.rect(x, y, w / 3, h, 'F');
      doc.setFillColor(253, 239, 66);
      doc.rect(x + w / 3, y, w / 3, h, 'F');
      doc.setFillColor(227, 27, 35);
      doc.rect(x + (2 * w) / 3, y, w / 3, h, 'F');
      doc.setFillColor(0, 133, 63);
      doc.circle(x + w / 2, y + h / 2, Math.min(w, h) * 0.14, 'F');
      break;
    }
    case 'Gabon': {
      doc.setFillColor(0, 158, 96);
      doc.rect(x, y, w, h / 3, 'F');
      doc.setFillColor(252, 209, 22);
      doc.rect(x, y + h / 3, w, h / 3, 'F');
      doc.setFillColor(58, 117, 196);
      doc.rect(x, y + (2 * h) / 3, w, h / 3, 'F');
      break;
    }
    case "Côte d'Ivoire": {
      doc.setFillColor(247, 127, 0);
      doc.rect(x, y, w / 3, h, 'F');
      doc.setFillColor(255, 255, 255);
      doc.rect(x + w / 3, y, w / 3, h, 'F');
      doc.setFillColor(0, 158, 96);
      doc.rect(x + (2 * w) / 3, y, w / 3, h, 'F');
      break;
    }
    case 'Cameroun': {
      doc.setFillColor(0, 122, 94);
      doc.rect(x, y, w / 3, h, 'F');
      doc.setFillColor(206, 17, 38);
      doc.rect(x + w / 3, y, w / 3, h, 'F');
      doc.setFillColor(252, 209, 22);
      doc.rect(x + (2 * w) / 3, y, w / 3, h, 'F');
      doc.circle(x + w / 2, y + h / 2, Math.min(w, h) * 0.14, 'F');
      break;
    }
    case 'Mali': {
      doc.setFillColor(20, 181, 58);
      doc.rect(x, y, w / 3, h, 'F');
      doc.setFillColor(252, 209, 22);
      doc.rect(x + w / 3, y, w / 3, h, 'F');
      doc.setFillColor(206, 17, 38);
      doc.rect(x + (2 * w) / 3, y, w / 3, h, 'F');
      break;
    }
    case 'Guinée': {
      doc.setFillColor(206, 17, 38);
      doc.rect(x, y, w / 3, h, 'F');
      doc.setFillColor(252, 209, 22);
      doc.rect(x + w / 3, y, w / 3, h, 'F');
      doc.setFillColor(0, 148, 96);
      doc.rect(x + (2 * w) / 3, y, w / 3, h, 'F');
      break;
    }
    case 'Burkina Faso': {
      doc.setFillColor(239, 43, 45);
      doc.rect(x, y, w, h / 2, 'F');
      doc.setFillColor(0, 158, 73);
      doc.rect(x, y + h / 2, w, h / 2, 'F');
      doc.setFillColor(252, 209, 22);
      doc.circle(x + w / 2, y + h / 2, Math.min(w, h) * 0.14, 'F');
      break;
    }
    case 'Bénin': {
      doc.setFillColor(0, 135, 81);
      doc.rect(x, y, w * 0.38, h, 'F');
      doc.setFillColor(252, 209, 22);
      doc.rect(x + w * 0.38, y, w * 0.62, h / 2, 'F');
      doc.setFillColor(232, 17, 45);
      doc.rect(x + w * 0.38, y + h / 2, w * 0.62, h / 2, 'F');
      break;
    }
    case 'Niger': {
      doc.setFillColor(224, 82, 6);
      doc.rect(x, y, w, h / 3, 'F');
      doc.setFillColor(255, 255, 255);
      doc.rect(x, y + h / 3, w, h / 3, 'F');
      doc.setFillColor(13, 176, 43);
      doc.rect(x, y + (2 * h) / 3, w, h / 3, 'F');
      doc.setFillColor(224, 82, 6);
      doc.circle(x + w / 2, y + h / 2, Math.min(w, h) * 0.14, 'F');
      break;
    }
    case 'France': {
      doc.setFillColor(0, 35, 149);
      doc.rect(x, y, w / 3, h, 'F');
      doc.setFillColor(255, 255, 255);
      doc.rect(x + w / 3, y, w / 3, h, 'F');
      doc.setFillColor(237, 41, 57);
      doc.rect(x + (2 * w) / 3, y, w / 3, h, 'F');
      break;
    }
    case 'Tchad': {
      doc.setFillColor(0, 38, 100);
      doc.rect(x, y, w / 3, h, 'F');
      doc.setFillColor(254, 203, 0);
      doc.rect(x + w / 3, y, w / 3, h, 'F');
      doc.setFillColor(198, 12, 48);
      doc.rect(x + (2 * w) / 3, y, w / 3, h, 'F');
      break;
    }
    default: {
      doc.setFillColor(11, 30, 66);
      doc.rect(x, y, w, h, 'F');
      doc.setFillColor(255, 122, 24);
      doc.circle(x + w / 2, y + h / 2, Math.min(w, h) * 0.25, 'F');
      break;
    }
  }
  doc.rect(x, y, w, h, 'S');
}

function drawCoverPageInPdf(
  doc: jsPDF,
  cover: ExposeCoverMetadata,
  expose: ExposeDocument
) {
  const pageW = 210;
  const pageH = 297;
  const participants =
    cover.participants.filter((p) => p.trim()).length > 0
      ? cover.participants.filter((p) => p.trim())
      : ['Participant 1'];

  if (cover.templateId === 'classique') {
    doc.setFillColor(228, 242, 255);
    doc.rect(0, 0, pageW, pageH, 'F');

    doc.setDrawColor(11, 30, 66);
    doc.setLineWidth(1.0);
    doc.rect(10, 10, pageW - 20, pageH - 20, 'S');
    doc.setLineWidth(0.35);
    doc.rect(12.5, 12.5, pageW - 25, pageH - 25, 'S');

    // Top-left header
    doc.setTextColor(11, 30, 66);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const ministryLines = doc.splitTextToSize(normalizePdfText(cover.ministry), 88);
    doc.text(ministryLines, 20, 26);
    let yLeft = 26 + ministryLines.length * 5;
    doc.setFont('helvetica', 'normal');
    doc.text('********', 20, yLeft);
    yLeft += 5;
    doc.setFont('helvetica', 'bold');
    const schoolLines = doc.splitTextToSize(normalizePdfText(cover.schoolName), 88);
    doc.text(schoolLines, 20, yLeft);
    yLeft += schoolLines.length * 5;
    doc.setFont('helvetica', 'normal');
    doc.text('********', 20, yLeft);
    yLeft += 5;
    doc.text(normalizePdfText(cover.departmentOrClass), 20, yLeft);

    // Top-right country & motto
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(normalizePdfText(cover.republicTitle), pageW - 20, 26, { align: 'right' });
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 130, 80);
    doc.text(normalizePdfText(cover.motto), pageW - 20, 32, { align: 'right' });

    // Center Banner
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(11, 30, 66);
    doc.setLineWidth(0.8);
    doc.roundedRect(22, 88, pageW - 44, 22, 3, 3, 'FD');
    doc.setTextColor(11, 30, 66);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text(normalizePdfText(cover.subjectLabel.toUpperCase()), pageW / 2, 101.5, {
      align: 'center',
    });

    // Theme
    doc.setFontSize(11);
    doc.text('SOUS LE THEME :', pageW / 2, 136, { align: 'center' });
    doc.line(pageW / 2 - 18, 137.5, pageW / 2 + 18, 137.5);
    doc.setFontSize(14);
    const themeLines = doc.splitTextToSize(
      normalizePdfText(cover.themeTitle.toUpperCase()),
      pageW - 48
    );
    doc.text(themeLines, pageW / 2, 148, { align: 'center' });

    // Participants & Supervisor
    const yCols = 192;
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Participants :', 26, yCols);
    doc.line(26, yCols + 1.5, 52, yCols + 1.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    participants.forEach((p, idx) => {
      doc.text(`- ${normalizePdfText(p)}`, 28, yCols + 9 + idx * 7);
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Sous la tutelle de :', pageW - 26, yCols, { align: 'right' });
    doc.line(pageW - 62, yCols + 1.5, pageW - 26, yCols + 1.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(normalizePdfText(cover.supervisorName), pageW - 26, yCols + 9, { align: 'right' });

    // Academic year
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Annee Scolaire : ${normalizePdfText(cover.academicYear)}`, pageW / 2, 274, {
      align: 'center',
    });
    return;
  }

  // Modèle 2 : Officiel avec Plan & Drapeau
  doc.setDrawColor(29, 78, 137);
  doc.setLineWidth(1.6);
  doc.rect(8, 8, pageW - 16, pageH - 16, 'S');
  doc.setDrawColor(255, 122, 24);
  doc.setLineWidth(0.5);
  doc.rect(10.5, 10.5, pageW - 21, pageH - 21, 'S');
  doc.setDrawColor(29, 78, 137);
  doc.setLineWidth(0.6);
  doc.rect(12.5, 12.5, pageW - 25, pageH - 25, 'S');

  // Top Flag & Emblem
  drawFlagInPdf(doc, cover.country, 18, 20, 26, 17);
  doc.setDrawColor(74, 126, 199);
  doc.setFillColor(240, 247, 255);
  doc.roundedRect(pageW - 44, 20, 26, 17, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(29, 78, 137);
  doc.text('EXPOSE+', pageW - 31, 30, { align: 'center' });

  // Republic & School centered
  doc.setTextColor(11, 30, 66);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(normalizePdfText(cover.republicTitle), pageW / 2, 23, { align: 'center' });
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.text(normalizePdfText(cover.motto), pageW / 2, 28, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const minLines = doc.splitTextToSize(normalizePdfText(cover.ministry), 98);
  doc.text(minLines, pageW / 2, 33.5, { align: 'center' });
  let yHead = 33.5 + minLines.length * 4.5;
  doc.setFont('helvetica', 'bold');
  doc.text(normalizePdfText(cover.schoolName), pageW / 2, yHead, { align: 'center' });
  yHead += 5;
  doc.setFont('helvetica', 'normal');
  doc.text(normalizePdfText(cover.departmentOrClass), pageW / 2, yHead, { align: 'center' });
  yHead += 5;
  doc.setTextColor(130, 140, 160);
  doc.text('.................................................', pageW / 2, yHead, {
    align: 'center',
  });

  // Subject & Theme Box
  const yTitle = Math.max(66, yHead + 10);
  doc.setTextColor(11, 30, 66);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(normalizePdfText(`${cover.subjectLabel} :`), pageW / 2, yTitle, { align: 'center' });
  doc.line(pageW / 2 - 36, yTitle + 1.5, pageW / 2 + 36, yTitle + 1.5);

  doc.setDrawColor(74, 126, 199);
  doc.setFillColor(255, 251, 235);
  const themeLines = doc.splitTextToSize(
    normalizePdfText(`Theme : ${cover.themeTitle}`),
    pageW - 56
  );
  const boxH = Math.max(13, themeLines.length * 6 + 6);
  doc.roundedRect(24, yTitle + 6, pageW - 48, boxH, 2, 2, 'FD');
  doc.setTextColor(180, 83, 9);
  doc.setFontSize(12);
  doc.text(themeLines, pageW / 2, yTitle + 13.5, { align: 'center' });

  // PLAN Box
  const yPlan = yTitle + boxH + 16;
  doc.setTextColor(11, 30, 66);
  doc.setFontSize(14);
  doc.text('PLAN :', pageW / 2, yPlan, { align: 'center' });
  doc.line(pageW / 2 - 12, yPlan + 1.5, pageW / 2 + 12, yPlan + 1.5);

  const planItems = [
    'INTRODUCTION',
    ...expose.sections.map((s) => normalizePdfText(`${s.roman}/ ${s.title}`)),
    'CONCLUSION',
  ];
  const wrappedPlanLines: string[] = [];
  doc.setFontSize(10.5);
  planItems.forEach((item) => {
    const split = doc.splitTextToSize(item, pageW - 60);
    wrappedPlanLines.push(...split);
  });
  const planBoxH = wrappedPlanLines.length * 6 + 10;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(74, 126, 199);
  doc.roundedRect(24, yPlan + 5, pageW - 48, planBoxH, 3, 3, 'FD');
  let currPlanY = yPlan + 13;
  planItems.forEach((item, idx) => {
    const isEnd = idx === 0 || idx === planItems.length - 1;
    doc.setFont('helvetica', isEnd ? 'bold' : 'normal');
    const split = doc.splitTextToSize(item, pageW - 60);
    doc.text(split, pageW / 2, currPlanY, { align: 'center' });
    currPlanY += split.length * 6;
  });

  // Presenters Blue Card
  const cardH = Math.max(24, participants.length * 5.8 + 14);
  const yCard = Math.min(242 - cardH, Math.max(yPlan + planBoxH + 14, 195));
  doc.setFillColor(122, 169, 232);
  doc.setDrawColor(83, 135, 206);
  doc.roundedRect(22, yCard, 88, cardH, 4, 4, 'FD');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Presente par :', 66, yCard + 7, { align: 'center' });
  doc.setFontSize(9.5);
  participants.forEach((p, idx) => {
    doc.text(
      `${String(idx + 1).padStart(2, '0')}/ ${normalizePdfText(p)}`,
      66,
      yCard + 13.5 + idx * 5.5,
      { align: 'center' }
    );
  });

  // Supervisor on bottom-right
  doc.setTextColor(11, 30, 66);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    normalizePdfText(`Sous la direction de ${cover.supervisorName}`),
    pageW - 22,
    yCard + cardH - 3,
    { align: 'right' }
  );

  // Bottom Year Bar
  doc.setFillColor(139, 181, 236);
  doc.rect(18, 266, pageW - 36, 9, 'F');
  doc.setTextColor(185, 28, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `ANNEE SCOLAIRE : ${normalizePdfText(cover.academicYear)}`,
    pageW / 2,
    272,
    { align: 'center' }
  );
}

function drawSimpleBodyPagesInPdf(doc: jsPDF, expose: ExposeDocument) {
  const pageW = 210;
  const margin = 20;
  const maxLineW = pageW - margin * 2;
  let y = 24;
  let pageNum = 2;

  const addPageHeader = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(120, 130, 145);
    doc.text(normalizePdfText(expose.title), margin, 12);
    doc.text(`Page ${pageNum}`, pageW - margin, 12, { align: 'right' });
    doc.setDrawColor(220, 226, 235);
    doc.setLineWidth(0.25);
    doc.line(margin, 14.5, pageW - margin, 14.5);
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 276) {
      doc.addPage();
      pageNum += 1;
      addPageHeader();
      y = 24;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(11, 30, 66);
    doc.text(normalizePdfText(text), margin, y);
    y += 7;
  };

  const writeParagraph = (text: string, italic = false) => {
    if (!text) return;
    doc.setFont('helvetica', italic ? 'italic' : 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(45, 55, 72);
    const lines = doc.splitTextToSize(normalizePdfText(text), maxLineW);
    lines.forEach((line: string) => {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 5.4;
    });
    y += 3;
  };

  doc.addPage();
  addPageHeader();

  writeHeading('Introduction');
  writeParagraph(expose.introduction);
  if (expose.hook) writeParagraph(`Accroche : "${expose.hook}"`, true);
  if (expose.problemStatement) writeParagraph(`Problematique : ${expose.problemStatement}`, true);

  expose.sections.forEach((sec) => {
    writeHeading(`${sec.roman}. ${sec.title}`);
    if (sec.subtitle) {
      writeParagraph(sec.subtitle, true);
    }
    writeParagraph(sec.content);
    if (sec.keyPoints && sec.keyPoints.length > 0) {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(11, 30, 66);
      doc.text("Points cles a retenir pour l'oral :", margin, y);
      y += 5.5;
      sec.keyPoints.forEach((kp) => writeParagraph(`- ${kp}`));
    }
  });

  writeHeading('Conclusion');
  writeParagraph(expose.conclusion);
  if (expose.openingQuestion) {
    writeParagraph(`Question d'ouverture : ${expose.openingQuestion}`, true);
  }

  if (expose.sources && expose.sources.length > 0) {
    writeHeading('Sources documentaires');
    expose.sources.forEach((src, i) => {
      writeParagraph(`${i + 1}. ${src.title} - ${src.url}`);
    });
  }
}

export function downloadExposePdf(
  expose: ExposeDocument,
  cover: ExposeCoverMetadata,
  mode: 'complete' | 'cover-only' | 'oral-summary'
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const slug = expose.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40) || 'expose';

  if (mode === 'cover-only') {
    drawCoverPageInPdf(doc, cover, expose);
    doc.save(`1ere-page-garde-${slug}.pdf`);
    return;
  }

  if (mode === 'oral-summary') {
    let y = 22;
    const margin = 18;
    const maxW = 174;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(11, 30, 66);
    doc.text(normalizePdfText(`Fiche Oral & Plan : ${expose.title}`), margin, y);
    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(90, 100, 115);
    doc.text(
      normalizePdfText(
        `${cover.country} | ${expose.subject} (${expose.classLevel}) | Presente par : ${cover.participants.join(', ')}`
      ),
      margin,
      y
    );
    y += 10;

    const addBlock = (heading: string, lines: string[]) => {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(11, 30, 66);
      doc.text(normalizePdfText(heading), margin, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(45, 55, 72);
      lines.forEach((l) => {
        const split = doc.splitTextToSize(normalizePdfText(l), maxW);
        split.forEach((s: string) => {
          if (y > 275) {
            doc.addPage();
            y = 20;
          }
          doc.text(s, margin, y);
          y += 5.4;
        });
      });
      y += 4;
    };

    if (expose.hook) addBlock('Accroche & Problematique', [`"${expose.hook}"`, expose.problemStatement]);
    expose.sections.forEach((s) =>
      addBlock(`${s.roman}. ${s.title}`, (s.keyPoints || []).map((kp) => `- ${kp}`))
    );
    if (expose.openingQuestion) addBlock("Question d'ouverture", [expose.openingQuestion]);
    if (expose.sources.length > 0) {
      addBlock(
        'Sources verifiees',
        expose.sources.map((src, i) => `${i + 1}. ${src.title} (${src.url})`)
      );
    }
    doc.save(`fiche-oral-sources-${slug}.pdf`);
    return;
  }

  // Complete exposé: Page 1 (Chosen Cover) + Page 2+ (Simple clean body)
  drawCoverPageInPdf(doc, cover, expose);
  drawSimpleBodyPagesInPdf(doc, expose);
  doc.save(`expose-complet-${slug}.pdf`);
}

function escapeHtml(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadExposeWord(
  expose: ExposeDocument,
  cover: ExposeCoverMetadata,
  mode: 'complete' | 'cover-only'
) {
  const slug =
    expose.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40) || 'expose';
  const participants =
    cover.participants.filter((p) => p.trim()).length > 0
      ? cover.participants.filter((p) => p.trim())
      : ['Participant 1'];

  const coverHtml =
    cover.templateId === 'classique'
      ? `
      <div style="background:#e8f4ff;border:3px solid #0b1e42;padding:28px;font-family:Calibri,Arial,sans-serif;color:#0b1e42;">
        <table width="100%" style="border-collapse:collapse;font-size:11pt;">
          <tr>
            <td valign="top" width="55%">
              <strong>${escapeHtml(cover.ministry)}</strong><br/>********<br/>
              <strong>${escapeHtml(cover.schoolName)}</strong><br/>********<br/>
              ${escapeHtml(cover.departmentOrClass)}
            </td>
            <td valign="top" align="right" width="45%">
              <strong>${escapeHtml(cover.republicTitle)}</strong><br/>
              <span style="color:#047857;font-style:italic;">${escapeHtml(cover.motto)}</span>
            </td>
          </tr>
        </table>
        <div style="margin:60px auto 30px;text-align:center;border:2px solid #0b1e42;background:#ffffff;padding:14px 20px;">
          <strong style="font-size:18pt;text-transform:uppercase;">${escapeHtml(cover.subjectLabel)}</strong>
        </div>
        <div style="text-align:center;margin:25px 0 50px;">
          <p style="font-weight:bold;text-decoration:underline;font-size:12pt;">SOUS LE THÈME :</p>
          <p style="font-weight:bold;font-size:15pt;text-transform:uppercase;">${escapeHtml(cover.themeTitle)}</p>
        </div>
        <table width="100%" style="border-collapse:collapse;font-size:11pt;margin:40px 0;">
          <tr>
            <td valign="top" width="55%">
              <strong style="text-decoration:underline;">Participants :</strong><br/>
              ${participants.map((p) => `• ${escapeHtml(p)}`).join('<br/>')}
            </td>
            <td valign="top" align="right" width="45%">
              <strong style="text-decoration:underline;">Sous la tutelle de :</strong><br/>
              ${escapeHtml(cover.supervisorName)}
            </td>
          </tr>
        </table>
        <p style="text-align:center;font-weight:bold;margin-top:50px;">Année Scolaire : ${escapeHtml(cover.academicYear)}</p>
      </div>`
      : `
      <div style="border:4px solid #1d4e89;padding:24px;font-family:Georgia,serif;color:#0b1e42;background:#ffffff;">
        <div style="text-align:center;font-size:11pt;line-height:1.4;">
          <strong>${escapeHtml(cover.republicTitle)}</strong><br/>
          <em>${escapeHtml(cover.motto)}</em><br/>
          ${escapeHtml(cover.ministry)}<br/>
          <strong>${escapeHtml(cover.schoolName)}</strong><br/>
          ${escapeHtml(cover.departmentOrClass)}<br/>
          <span style="color:#64748b;">••••••••••••••••••••••••</span>
        </div>
        <h2 style="text-align:center;text-decoration:underline;margin:22px 0 12px;font-size:16pt;">${escapeHtml(cover.subjectLabel)} :</h2>
        <div style="border:2px solid #4a7ec7;background:#fffbeb;padding:10px 14px;text-align:center;font-weight:bold;color:#b45309;font-size:13pt;">
          Thème : ${escapeHtml(cover.themeTitle)}
        </div>
        <h3 style="text-align:center;text-decoration:underline;margin:22px 0 8px;font-size:14pt;">PLAN :</h3>
        <div style="border:2px solid #4a7ec7;padding:12px 18px;text-align:center;font-size:11pt;line-height:1.6;">
          <strong>INTRODUCTION</strong><br/>
          ${expose.sections.map((s) => `${escapeHtml(s.roman)}/ ${escapeHtml(s.title)}`).join('<br/>')}<br/>
          <strong>CONCLUSION</strong>
        </div>
        <table width="100%" style="margin-top:28px;border-collapse:collapse;">
          <tr>
            <td width="55%" style="background:#7aa9e8;color:#ffffff;padding:12px 16px;text-align:center;border:1px solid #5387ce;">
              <strong style="text-decoration:underline;font-style:italic;">Présenté par :</strong><br/>
              ${participants.map((p, idx) => `${String(idx + 1).padStart(2, '0')}/ ${escapeHtml(p)}`).join('<br/>')}
            </td>
            <td width="45%" align="right" valign="bottom" style="padding:8px;font-weight:bold;font-size:11pt;">
              Sous la direction de ${escapeHtml(cover.supervisorName)}
            </td>
          </tr>
        </table>
        <div style="background:#8bb5ec;padding:6px;text-align:center;font-weight:bold;color:#b91c1c;margin-top:22px;">
          ANNÉE SCOLAIRE : ${escapeHtml(cover.academicYear)}
        </div>
      </div>`;

  const bodyHtml =
    mode === 'cover-only'
      ? ''
      : `
      <br clear="all" style="page-break-before:always;" />
      <div style="font-family:Calibri,Arial,sans-serif;color:#1e293b;line-height:1.55;">
        <h2 style="color:#0b1e42;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">Introduction</h2>
        <p>${escapeHtml(expose.introduction).replace(/\n/g, '<br/>')}</p>
        ${expose.hook ? `<p><em>Accroche : « ${escapeHtml(expose.hook)} »</em></p>` : ''}
        ${expose.problemStatement ? `<p><strong>Problématique :</strong> ${escapeHtml(expose.problemStatement)}</p>` : ''}
        ${expose.sections
          .map(
            (s) => `
          <h2 style="color:#0b1e42;margin-top:18px;">${escapeHtml(s.roman)}. ${escapeHtml(s.title)}</h2>
          ${s.subtitle ? `<p><em>${escapeHtml(s.subtitle)}</em></p>` : ''}
          <p>${escapeHtml(s.content).replace(/\n/g, '<br/>')}</p>
          ${
            s.keyPoints && s.keyPoints.length > 0
              ? `<p><strong>À retenir :</strong></p><ul>${s.keyPoints.map((k) => `<li>${escapeHtml(k)}</li>`).join('')}</ul>`
              : ''
          }
        `
          )
          .join('')}
        <h2 style="color:#0b1e42;margin-top:18px;">Conclusion</h2>
        <p>${escapeHtml(expose.conclusion).replace(/\n/g, '<br/>')}</p>
        ${expose.openingQuestion ? `<p><em>Question d’ouverture : ${escapeHtml(expose.openingQuestion)}</em></p>` : ''}
        ${
          expose.sources.length > 0
            ? `<h2 style="color:#0b1e42;margin-top:18px;">Sources documentaires</h2><ol>${expose.sources
                .map((src) => `<li>${escapeHtml(src.title)} (${escapeHtml(src.url)})</li>`)
                .join('')}</ol>`
            : ''
        }
      </div>`;

  const htmlDoc = `
  <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8"><title>${escapeHtml(expose.title)}</title></head>
    <body>${coverHtml}${bodyHtml}</body>
  </html>`;

  const blob = new Blob(['\ufeff', htmlDoc], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download =
    mode === 'cover-only' ? `1ere-page-garde-${slug}.doc` : `expose-complet-${slug}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
