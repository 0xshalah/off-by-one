/**
 * Static labels for the post-Call-05 ending dossier.
 *
 * No dynamic values live here. Session-derived numbers and branch titles come
 * from `buildEndingView`.
 */

export const ENDING_COPY = {
  meta: {
    title: "Off by One | Ending Dossier",
    description:
      "Post-Call 05 resolution dossier: the achieved branch, recorded memory evidence, trust record, and the canonical epilogue voicemail.",
  },
  pageTitle: "Off by One ending dossier",
  skipLink: "Skip to the ending dossier",
  header: {
    eyebrow: "RESOLUTION DOSSIER",
    session: "SESSION",
  },
  status: {
    archived: "ARCHIVED | ENDING DELIVERED | 5/5 CALLS COMPLETED",
    projected: "PROJECTED | ENDING NOT DELIVERED | 5/5 CALLS COMPLETED",
    undelivered: "ENDING NOT DELIVERED | 5/5 CALLS COMPLETED",
    loading: "READING CASE RECORD",
  },
  columns: {
    summary: "01 // FINAL RESOLUTION",
    evidence: "02 // WHAT MIRA REMEMBERED",
    epilogue: "03 // POST-CALL EPILOGUE",
  },
  branch: {
    group: "Ending branches",
    yourEnding: "YOUR ENDING",
    preview: "PREVIEW",
    projected: "PROJECTED",
    undelivered: "NOT DELIVERED",
    condition: "CONDITION",
    evidenceCaption: "SQLITE MEMORY NODES RECORDED FOR THIS SESSION",
  },
  branchDescriptor: {
    high_trust: "RETENTION",
    middle: "DEFERRED",
    low_trust: "LIQUIDATED",
  },
  banner: {
    deliveredPreview:
      "Preview only. This was not the outcome of this session.",
    projectedOnly:
      "Preview only. No ending was delivered for this session.",
    projectedBranch:
      "Projected from accumulated trust and facts. No ending was delivered for this session.",
    undelivered:
      "Recorded branch. The ending was not delivered for this session.",
  },
  stats: {
    duration: "CALL 05 DURATION",
    lastDuration: "LAST CALL DURATION",
    nodes: "MEMORY NODES RECORDED",
    bargeIn: "BARGE-IN INCIDENTS",
    verdict: "ENDING VERDICT",
    notMeasured: "NOT MEASURED",
  },
  trust: {
    label: "ACCUMULATED TRUST",
    low: "LOW 0-39",
    middle: "MIDDLE 40-69",
    high: "HIGH 70-100",
  },
  evidence: {
    empty: "No memory nodes were recorded for this session.",
    deliveredOnly:
      "Personal evidence is attached only to the delivered ending. Select YOUR ENDING to read it.",
    undelivered:
      "No ending was delivered, so no personal evidence archive is attached.",
    note: "REAL MEMORY NODES ONLY | NO SYNTHETIC QUOTES",
  },
  epilogue: {
    label: "SCRIPTED EPILOGUE // TEXT ONLY",
    caption:
      "Canonical closing voicemail. Text only. No audio is stored or played on this page.",
  },
  actions: {
    transcript: "Download transcript (.txt)",
    dossier: "Judge JSON",
    dossierNote:
      "Developer artifact. The .txt transcript is the canonical case record.",
    reset: "Reset memory",
    confirmReset: "Confirm reset",
    cancel: "Cancel",
    resetNote:
      "Clears memory nodes, turns, events, and call state, then returns to Call 01.",
  },
  states: {
    loading: "Reading the case record.",
    noCase: "No completed case on this device.",
    noCaseHelp: "Start Call 01 to open a new line.",
    notFoundHelp: "No session exists for this key yet.",
    errorTitle: "The case record did not load",
    incompleteTitle: "CASE IN PROGRESS",
    incompleteBody:
      "The dossier opens after Call 05. Return to the line to finish the series.",
    incompleteCta: "Return to the line",
    lostEndingTitle: "THE LINE CLOSED BEFORE THE ENDING",
    lostEndingBody:
      "Call 05 ended without a recorded branch. No ending was delivered for this session.",
    lostEndingCta: "Return to the line",
    callCta: "Open the line",
    judgeCta: "Judge view",
  },
  record: {
    chapter: "CHAPTER",
    trust: "TRUST",
    nodes: "MEMORY NODES",
    of: "/",
  },
  footer: {
    disclosure: "AI VOICE EXPERIENCE | LIVE TRANSCRIPT ONLY | NO AUDIO STORED",
  },
  errors: {
    malformed: "Malformed case record.",
    network: "Could not reach the case API.",
    resetFailed: "Reset failed.",
    summaryFailed: "Case lookup failed",
  },
} as const;
