import { jsPDF } from 'jspdf';
import type { Manifest, SkillLevel } from '../../docs/types';
import { formatSkillLevel, type Language } from './i18n';
import {
  computeCompletionPercent,
  countSavedNotes,
  type StudyProgressState,
} from './studyProgress';

export interface ExportedChapterEntry {
  id: string;
  order: number;
  title: string;
  level: string;
  completed: boolean;
  note: string;
}

export interface ExportedFlashcardEntry {
  id: string;
  chapter_id: string;
  question: string;
  answer: string;
  mastered: boolean;
}

export interface StudyExportPayload {
  schema_version: '1.0.0';
  language: Language;
  exported_at: string;
  project: {
    name: string;
    qgis_version: string;
    qgis_branch: string;
    qgis_commit: string;
    policy_note: string;
  };
  summary: {
    chapters_completed: number;
    chapters_total: number;
    chapters_percent: number;
    flashcards_mastered: number;
    flashcards_total: number;
    flashcards_percent: number;
    saved_notes_count: number;
  };
  general_notes: string;
  chapters: ExportedChapterEntry[];
  flashcards: ExportedFlashcardEntry[];
}

export function formatExportDateSlug(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function buildStudyExportPayload(
  progress: StudyProgressState,
  manifest: Manifest,
  now: Date = new Date(),
  lang: Language = 'it',
): StudyExportPayload {
  const completedSet = new Set(progress.completedChapterIds);
  const masteredSet = new Set(progress.masteredFlashcardIds);

  const chapters: ExportedChapterEntry[] = manifest.chapters.map((ch) => ({
    id: ch.id,
    order: ch.order,
    title: ch.title,
    level: ch.level,
    completed: completedSet.has(ch.id),
    note: (progress.chapterNotes[ch.id] ?? '').trim(),
  }));

  const flashcards: ExportedFlashcardEntry[] = manifest.flashcards.map((fc) => ({
    id: fc.id,
    chapter_id: fc.chapter_id,
    question: fc.question,
    answer: fc.answer,
    mastered: masteredSet.has(fc.id),
  }));

  const chaptersCompleted = chapters.filter((c) => c.completed).length;
  const flashcardsMastered = flashcards.filter((f) => f.mastered).length;

  return {
    schema_version: '1.0.0',
    language: lang,
    exported_at: now.toISOString(),
    project: {
      name: manifest.project.name,
      qgis_version: manifest.project.qgis_version,
      qgis_branch: manifest.project.qgis_branch,
      qgis_commit: manifest.project.qgis_commit,
      policy_note: manifest.project.policy_note,
    },
    summary: {
      chapters_completed: chaptersCompleted,
      chapters_total: chapters.length,
      chapters_percent: computeCompletionPercent(chaptersCompleted, chapters.length),
      flashcards_mastered: flashcardsMastered,
      flashcards_total: flashcards.length,
      flashcards_percent: computeCompletionPercent(flashcardsMastered, flashcards.length),
      saved_notes_count: countSavedNotes(progress),
    },
    general_notes: progress.generalNotes.trim(),
    chapters,
    flashcards,
  };
}

export function serializeStudyExportJson(payload: StudyExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

/** Normalize punctuation that standard PDF Helvetica WinAnsi fonts do not render cleanly */
function pdfSafeText(text: string): string {
  return text
    .replace(/[—–]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/•/g, '-')
    .replace(/…/g, '...');
}

const PDF_LABELS = {
  it: {
    docTitle: 'QGIS Learn - Progressi e Note di Studio',
    locale: 'it-IT',
    exportedOn: 'Esportato il',
    kpiChapters: 'Capitoli completati',
    kpiFlashcards: 'Flashcard padroneggiate',
    kpiNotes: 'Note di studio salvate',
    generalNotesHeading: 'Note Generali di Studio',
    chaptersHeading: 'Percorso Capitoli e Note Personali',
    completedBadge: '[COMPLETATO]',
    inProgressBadge: '[IN CORSO]',
    levelPrefix: 'Livello:',
    flashcardsHeading: 'Riepilogo Flashcard di Ripasso',
    footerNotice: 'QGIS Learn - Studio didattico in sola lettura (QEP-408 / AGENTS.md)',
    pageOf: (p: number, total: number) => `Pagina ${p} di ${total}`,
  },
  en: {
    docTitle: 'QGIS Learn - Study Progress & Notes',
    locale: 'en-US',
    exportedOn: 'Exported on',
    kpiChapters: 'Chapters completed',
    kpiFlashcards: 'Mastered flashcards',
    kpiNotes: 'Saved study notes',
    generalNotesHeading: 'General Study Notes',
    chaptersHeading: 'Chapters Progress & Personal Notes',
    completedBadge: '[COMPLETED]',
    inProgressBadge: '[IN PROGRESS]',
    levelPrefix: 'Level:',
    flashcardsHeading: 'Review Flashcards Summary',
    footerNotice: 'QGIS Learn - Read-only educational study (QEP-408 / AGENTS.md)',
    pageOf: (p: number, total: number) => `Page ${p} of ${total}`,
  },
} as const;

export function buildStudyProgressPdf(
  payload: StudyExportPayload,
  lang: Language = payload.language ?? 'it',
): jsPDF {
  const labels = PDF_LABELS[lang];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 20;

  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 18;
    }
  };

  // Top emerald accent bar
  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, pageWidth, 4, 'F');

  // Document Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(labels.docTitle, marginX, y);
  y += 6.5;

  const formattedDate = new Date(payload.exported_at).toLocaleDateString(labels.locale, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    pdfSafeText(
      `QGIS ${payload.project.qgis_version} (${payload.project.qgis_branch} @ ${payload.project.qgis_commit})  |  ${labels.exportedOn} ${formattedDate}`,
    ),
    marginX,
    y,
  );
  y += 8;

  // Executive KPI Summary Card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, contentWidth, 22, 2.5, 2.5, 'FD');

  const kpiColW = contentWidth / 3;
  const kpis = [
    {
      label: labels.kpiChapters,
      value: `${payload.summary.chapters_completed}/${payload.summary.chapters_total} (${payload.summary.chapters_percent}%)`,
    },
    {
      label: labels.kpiFlashcards,
      value: `${payload.summary.flashcards_mastered}/${payload.summary.flashcards_total} (${payload.summary.flashcards_percent}%)`,
    },
    {
      label: labels.kpiNotes,
      value: String(payload.summary.saved_notes_count),
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + 5 + idx * kpiColW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x, y + 7.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x, y + 16);
  });

  y += 30;

  // General Study Notes Section (if present)
  if (payload.general_notes) {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(4, 120, 87);
    doc.text(labels.generalNotesHeading, marginX, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(pdfSafeText(payload.general_notes), contentWidth - 8);
    const boxHeight = Math.max(12, lines.length * 4.6 + 6);
    ensureSpace(boxHeight + 4);

    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(marginX, y, contentWidth, boxHeight, 2, 2, 'FD');
    doc.text(lines, marginX + 4, y + 5.5);
    y += boxHeight + 8;
  }

  // Chapters Progress & Per-Chapter Notes
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(4, 120, 87);
  doc.text(labels.chaptersHeading, marginX, y);
  y += 6;

  for (const ch of payload.chapters) {
    const titleLines = doc.splitTextToSize(
      pdfSafeText(`0${ch.order}. ${ch.title}`),
      contentWidth - 36,
    );
    const noteLines = ch.note
      ? doc.splitTextToSize(pdfSafeText(ch.note), contentWidth - 10)
      : [];
    const blockHeight =
      titleLines.length * 4.8 +
      5 +
      (noteLines.length > 0 ? noteLines.length * 4.4 + 8 : 2);

    ensureSpace(blockHeight + 4);

    // Chapter heading row
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(titleLines, marginX, y);

    // Status label on the right
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    if (ch.completed) {
      doc.setTextColor(4, 120, 87);
      doc.text(labels.completedBadge, pageWidth - marginX, y, { align: 'right' });
    } else {
      doc.setTextColor(148, 163, 184);
      doc.text(labels.inProgressBadge, pageWidth - marginX, y, { align: 'right' });
    }

    y += titleLines.length * 4.8 + 1;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const formattedLevel = formatSkillLevel(ch.level as SkillLevel, lang);
    doc.text(`${labels.levelPrefix} ${formattedLevel}`, marginX, y);
    y += 4.5;

    if (noteLines.length > 0) {
      const noteBoxH = noteLines.length * 4.4 + 5;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(marginX + 2, y, contentWidth - 2, noteBoxH, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text(noteLines, marginX + 5, y + 4.8);
      y += noteBoxH + 4;
    } else {
      y += 2;
    }

    doc.setDrawColor(241, 245, 249);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4.5;
  }

  // Flashcards Summary
  ensureSpace(22);
  y += 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(4, 120, 87);
  doc.text(labels.flashcardsHeading, marginX, y);
  y += 6;

  for (const fc of payload.flashcards) {
    const statusTag = fc.mastered ? '[OK]' : '[  ]';
    const qLines = doc.splitTextToSize(
      pdfSafeText(`${statusTag}  ${fc.question}`),
      contentWidth,
    );
    const needed = qLines.length * 4.4 + (fc.mastered ? 2 : 0);
    ensureSpace(needed + 3);

    doc.setFont('helvetica', fc.mastered ? 'bold' : 'normal');
    doc.setFontSize(9);
    if (fc.mastered) {
      doc.setTextColor(4, 120, 87);
    } else {
      doc.setTextColor(71, 85, 105);
    }
    doc.text(qLines, marginX, y);
    y += qLines.length * 4.4 + 2;
  }

  // Page footers on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafeText(labels.footerNotice), marginX, pageHeight - 8.5);
    doc.text(labels.pageOf(p, totalPages), pageWidth - marginX, pageHeight - 8.5, {
      align: 'right',
    });
  }

  return doc;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadStudyProgressJson(
  progress: StudyProgressState,
  manifest: Manifest,
  lang: Language = 'it',
): string {
  const now = new Date();
  const payload = buildStudyExportPayload(progress, manifest, now, lang);
  const langSuffix = lang === 'en' ? '-en' : '';
  const filename = `qgis-learn-progress${langSuffix}-${formatExportDateSlug(now)}.json`;
  const blob = new Blob([serializeStudyExportJson(payload)], {
    type: 'application/json;charset=utf-8',
  });
  triggerBlobDownload(blob, filename);
  return filename;
}

export function downloadStudyProgressPdf(
  progress: StudyProgressState,
  manifest: Manifest,
  lang: Language = 'it',
): string {
  const now = new Date();
  const payload = buildStudyExportPayload(progress, manifest, now, lang);
  const filename =
    lang === 'en'
      ? `qgis-learn-study-en-${formatExportDateSlug(now)}.pdf`
      : `qgis-learn-studio-${formatExportDateSlug(now)}.pdf`;
  const doc = buildStudyProgressPdf(payload, lang);
  doc.save(filename);
  return filename;
}
