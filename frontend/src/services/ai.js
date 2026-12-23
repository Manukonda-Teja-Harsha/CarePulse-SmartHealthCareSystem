// ─────────────────────────────────────────────────────────────────────────────
// CarePulse Live AI Service (Google Gemini 3 Flash Preview via Spring Boot)
// Pipeline: Native Input (TE/HI/KN/ML/TA/EN) -> English Pivot -> Gemini -> Native Reply
// ─────────────────────────────────────────────────────────────────────────────

import { http } from './http';
import { DOCTORS } from '../data/doctors';
import { LANGUAGE_MAP } from '../i18n/languages';
import { DEPT_NATIVE, URGENCY_NATIVE, AI_NEXT_STEPS } from '../i18n/aiTranslations';

const NATIVE_TO_ENGLISH = [
  { terms: ['ఛాతీ', 'గుండె', 'రక్తపోటు', 'छाती', 'दिल', 'हृदय', 'ಎದೆ', 'ಹೃದಯ', 'നെഞ്ച്', 'ഹൃദയം', 'நெஞ்சு', 'இதயம்'], en: 'chest pain heart' },
  { terms: ['తలనొప్పి', 'తల తిరగడం', 'మైగ్రేన్', 'सिरदर्द', 'चक्कर', 'माइग्रेन', 'ತಲೆನೋವು', 'തലവേദന', 'தலைவலி'], en: 'headache migraine dizziness' },
  { terms: ['ఎముక', 'కీలు', 'మోకాలు', 'నడుము', 'हड्डी', 'जोड़', 'घुटना', 'कमर', 'ಮೂಳೆ', 'ಕೀಲು', 'എല്ല്', 'നടുവ്', 'எலும்பு', 'மூட்டு'], en: 'bone joint knee back pain' },
  { terms: ['చర్మం', 'దద్దుర్లు', 'మొటిమ', 'జుట్టు', 'त्वचा', 'खुजली', 'दाने', 'ಚರ್ಮ', 'ತುರಿಕೆ', 'ചർമ്മം', 'தோல்', 'அரிப்பு'], en: 'skin rash itch hair' },
  { terms: ['పిల్లల', 'పిల్లలు', 'శిశువు', 'बच्चों', 'बच्चा', 'शिशु', 'ಮಕ್ಕಳ', 'കുട്ടി', 'குழந்தை'], en: 'child baby pediatric' },
  { terms: ['చెవి', 'ముక్కు', 'గొంతు', 'దగ్గు', 'कान', 'नाक', 'गला', 'खांसी', 'ಕಿವಿ', 'ಗಂಟಲು', 'ചെവി', 'തൊണ്ട', 'காது', 'தொண்டை'], en: 'ear nose throat cough' },
  { terms: ['గర్భం', 'పీరియడ్', 'गर्भावस्था', 'पीरियड', 'ಗರ್ಭಧಾರಣೆ', 'ഗർഭം', 'கர்ப்பம்'], en: 'pregnancy period gynecology' },
  { terms: ['జ్వరం', 'జలుబు', 'అలసట', 'కడుపు', 'बुखार', 'सर्दी', 'पेट', 'ಜ್ವರ', 'പനി', 'காய்ச்சல்'], en: 'fever cold fatigue stomach' },
];

export function normalizeToEnglish(input, sourceLang = 'en') {
  const raw = (input || '').trim();
  if (!raw || sourceLang === 'en') return raw;
  const matched = [];
  for (const entry of NATIVE_TO_ENGLISH) {
    if (entry.terms.some((term) => raw.includes(term))) matched.push(entry.en);
  }
  return matched.length > 0 ? `${matched.join(' ')} (${raw})` : raw;
}

const DEPT_RULES = [
  { keywords: ['chest', 'heart', 'palpitation', 'bp', 'blood pressure'], department: 'Cardiology', urgency: 'High' },
  { keywords: ['headache', 'migraine', 'dizzy', 'numb', 'seizure', 'brain'], department: 'Neurology', urgency: 'Moderate' },
  { keywords: ['bone', 'joint', 'knee', 'back', 'shoulder', 'fracture', 'sprain'], department: 'Orthopedics', urgency: 'Low' },
  { keywords: ['skin', 'rash', 'acne', 'itch', 'eczema', 'hair'], department: 'Dermatology', urgency: 'Low' },
  { keywords: ['child', 'kid', 'baby', 'infant', 'pediatric'], department: 'Pediatrics', urgency: 'Moderate' },
  { keywords: ['ear', 'nose', 'throat', 'sinus', 'cough'], department: 'ENT', urgency: 'Low' },
  { keywords: ['period', 'pregnancy', 'pcos', 'pelvic', 'gynec'], department: 'Gynecology', urgency: 'Moderate' },
];

function findDoctorsByDepartment(department) {
  return DOCTORS.filter((d) => d.department.toLowerCase() === department.toLowerCase()).slice(0, 3);
}

export const aiService = {
  /**
   * General role-scoped AI assistant (Patient, Doctor, Receptionist, Admin, or Public).
   */
  async askAssistant(message, lang = 'en', mode = 'CHAT') {
    const res = await http.post(
      '/ai/assistant',
      { mode, language: lang, message },
      { auth: true }
    );
    return res;
  },

  async analyzeSymptoms(query, lang = 'en') {
    const englishPivot = normalizeToEnglish(query, lang);
    const text = englishPivot.toLowerCase();
    const matched = DEPT_RULES.find((r) => r.keywords.some((k) => text.includes(k))) || {
      department: 'General Medicine',
      urgency: 'Low',
    };

    const res = await http.post(
      '/ai/assistant',
      { mode: 'TRIAGE', language: lang, message: query },
      { auth: true }
    );

    const deptLabel = DEPT_NATIVE[matched.department]?.[lang] || matched.department;
    const urgencyLabel = URGENCY_NATIVE[matched.urgency]?.[lang] || matched.urgency;

    return {
      originalQuery: query,
      englishPivot,
      targetLang: lang,
      targetLangName: LANGUAGE_MAP[lang]?.nativeLabel || 'English',
      department: deptLabel,
      urgency: matched.urgency,
      urgencyLabel,
      summary: res.reply,
      possibleCauses: [],
      nextSteps: AI_NEXT_STEPS[lang] || [
        'Track symptom duration and severity',
        'Stay hydrated and rest well',
        `Book a consultation with ${matched.department}`,
      ],
      recommendedDoctors: findDoctorsByDepartment(matched.department),
      disclaimer: 'CarePulse AI provides informational guidance only and is not a medical diagnosis.',
    };
  },

  async explainMedicalItem({ kind, title, details, lang = 'en' }) {
    const prompt = `Explain this ${kind === 'lab' ? 'laboratory test report' : 'prescribed medication'} in simple patient-friendly language: ${title}. Details: ${details || 'N/A'}`;
    const res = await http.post(
      '/ai/assistant',
      { mode: kind === 'lab' ? 'EXPLAIN_LAB' : 'EXPLAIN_RX', language: lang, message: prompt },
      { auth: true }
    );
    return {
      plainTitle: title,
      summary: res.reply,
      keyPoints: [],
      tip: 'Always confirm medication or lab questions with your CarePulse physician.',
      targetLang: lang,
      disclaimer: 'Informational explanation only — not a substitute for clinical advice.',
    };
  },

  async generateSoapNote({ patientName, rawNotes, diagnosis }) {
    const prompt = `Draft a concise clinical SOAP note.\nPatient: ${patientName || 'Patient'}\nProvisional Diagnosis: ${diagnosis || 'Pending'}\nVisit Notes: ${rawNotes || 'Routine follow-up.'}`;
    const res = await http.post(
      '/ai/assistant',
      { mode: 'SOAP_NOTE', language: 'en', message: prompt },
      { auth: true }
    );
    return {
      title: diagnosis?.trim() ? `${diagnosis.trim()} — Clinical Note` : `Consultation Summary — ${patientName || 'Patient'}`,
      subjective: rawNotes || 'Routine consultation.',
      objective: 'Alert and oriented. Vitals reviewed.',
      assessment: diagnosis || 'Pending clinical confirmation',
      plan: ['Follow CarePulse clinical plan and scheduled reassessment.'],
      formattedText: res.reply,
    };
  },
};
