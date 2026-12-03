import { SPECIALTY_SCHEMAS } from './specialty-schemas';
export interface FollowupVisibility {
  version: 1;
  tabs: { clinical: boolean; specialty: boolean };
  fields: Record<string, boolean>;
}
export const defaultFollowupVisibility = (): FollowupVisibility => ({
  version: 1,
  tabs: { clinical: true, specialty: true },
  fields: {},
});
export function normalizeVisibility(raw: any): FollowupVisibility {
  const result = defaultFollowupVisibility();
  result.tabs.clinical = raw?.tabs?.clinical !== false;
  result.tabs.specialty = raw?.tabs?.specialty !== false;
  for (const [key, value] of Object.entries(raw?.fields || {}))
    if (typeof value === 'boolean') result.fields[key] = value;
  return result;
}
export function fieldVisible(config: FollowupVisibility, key: string): boolean {
  return key === 'medicalSummary' || config.fields[key] !== false;
}
export const CONSULTATION_FIELDS = [
  { key: 'medicalSummary', label: 'Resumen médico', fixed: true },
  { key: 'chiefComplaint', label: 'Motivo de consulta' },
  { key: 'evolution', label: 'Evolución desde la última consulta' },
  { key: 'treatment', label: 'Tratamiento e indicaciones generales' },
  { key: 'attachments', label: 'Archivos adjuntos y recetas' },
  { key: 'dictation', label: 'Dictado por voz e interpretación del resumen' },
  { key: 'model3D', label: 'Infografía 3D' },
];
export const VITAL_FIELDS = [
  { key: 'vitalsNotRequired', label: 'Omitir signos vitales' },
  { key: 'vitalsOmissionReason', label: 'Justificación clínica de la omisión' },
  ...Object.entries({
    weight: 'Peso',
    heightCm: 'Talla',
    systolic: 'Presión sistólica',
    diastolic: 'Presión diastólica',
    heartRate: 'Frecuencia cardiaca',
    respiratoryRate: 'Frecuencia respiratoria',
    temperature: 'Temperatura',
    oxygenSaturation: 'Saturación de oxígeno',
    bmi: 'IMC calculado',
  }).map(([key, label]) => ({ key: 'vitals.' + key, label })),
];
export const WIDGET_LABELS: Record<string, string> = {
  bodyMap: 'Mapa anatómico (Opcional)',
  odontogram: 'Odontograma',
  pregnancy: 'Estimación obstétrica por FUM',
  growth: 'Curvas de crecimiento',
  nutrition: 'Requerimientos calculados',
  photoComparison: 'Comparador fotográfico',
  psychometrics: 'Escalas psicométricas',
  privateNotes: 'Notas privadas de psicoterapia',
};
export const specialtyKey = (code: string, key: string) => `specialty.${code}.${key}`;
export function customizationGroups(code: string) {
  const schema = SPECIALTY_SCHEMAS[code] || SPECIALTY_SCHEMAS['GEN'];
  return schema.groups
    .filter((group: any) => group.title !== 'Interrogatorio por aparatos y sistemas')
    .map((group: any) => ({
      title: group.title,
      fields: group.fields.flatMap((field: any) => [
        { key: specialtyKey(code, field.key), label: field.label },
        ...(field.columns || []).map((col: any) => ({
          key: specialtyKey(code, field.key + '.' + col.key),
          label: field.label + ' · ' + col.label,
        })),
      ]),
    }));
}

export function widgetFields(code: string, widget: string): { key: string; label: string }[] {
  const prefix = (key: string, label: string) => ({ key: specialtyKey(code, key), label });
  if (widget === 'photoComparison')
    return [
      prefix('beforePhoto', 'Fotografía anterior'),
      prefix('afterPhoto', 'Fotografía actual'),
    ];
  if (widget === 'psychometrics')
    return [
      ...[
        'Interés y disfrute',
        'Estado de ánimo depresivo',
        'Sueño',
        'Energía',
        'Alimentación y apetito',
        'Autovaloración',
        'Concentración',
        'Actividad y lentitud psicomotora',
        'Pensamientos de muerte o autolesión',
      ].map((label, i) => prefix('phq9.' + i, 'PHQ-9 · ' + label)),
      ...[
        'Nerviosismo',
        'Control de la preocupación',
        'Preocupación por diversos asuntos',
        'Relajación',
        'Inquietud',
        'Irritabilidad',
        'Temor anticipatorio',
      ].map((label, i) => prefix('gad7.' + i, 'GAD-7 · ' + label)),
    ];
  return [];
}
