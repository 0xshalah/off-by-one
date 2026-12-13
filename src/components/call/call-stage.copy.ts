/**
 * Static labels for the /call immersive stage.
 *
 * No session data, transcript content, or other dynamic values belong here.
 */
export const CALL_STAGE_COPY = {
  meta: {
    skip: "Skip to call stage",
    breadcrumb: "/ CALL STAGE // LINE 01",
    imageAlt:
      "Coastal kitchen table with a matte black landline phone beside a cardboard box marked 8920 and 8921.",
  },
  nav: {
    home: "Off by One home",
    judge: "Judge",
    judgeFull: "Judge View",
    docs: "Docs",
    phone: "Phone",
    phoneFull: "Call by Phone",
    refresh: "Refresh call stage",
    exit: "Exit",
    exitFull: "Back to landing",
  },
  sections: {
    dossier: "01 // SESSION & CHARACTER DOSSIER",
    stage: "02 // IMMERSIVE AUDIO STAGE",
    transcript: "03 // LIVE TRANSCRIPT FEED",
  },
  character: {
    name: "MIRA HALVORSEN",
    meta: "41 / ARCHIVIST",
  },
  dossier: {
    session: "SESSION",
    chapter: "CHAPTER",
    status: "CALL STATUS",
    trust: "TRUST LEVEL",
    latency: "LATENCY",
    codec: "CODEC",
    memories: "MEMORIES ACTIVE IN THIS CALL",
    memoriesEmpty: "No memories active in this call yet.",
    pendingSession: "SESSION PENDING",
    preRoll:
      "AI VOICE EXPERIENCE // LIVE TRANSCRIPT ENABLED // NO AUDIO STORED // 30-DAY TEXT POLICY",
  },
  status: {
    incoming: "INCOMING",
    active: "ACTIVE",
    standby: "STANDBY",
    ended: "ENDED",
    simulation: "SIMULATION",
    unavailable: "UNAVAILABLE",
  },
  incoming: {
    eyebrow: "INCOMING CALL // KITCHEN LANDLINE",
    titleLead: "Mira Halvorsen",
    titleItalic: "is calling.",
    body:
      "A short operator pre-roll confirms live transcription and zero audio storage. Speak naturally or interrupt at any time.",
    answer: "Answer Call",
    phone: "Call by Phone",
    awaiting: "AWAITING ANSWER",
    note: "NO TRANSCRIPT YET // AWAITING ANSWER",
    transcriptEmpty: "The transcript begins after you answer.",
  },
  ready: {
    eyebrow: "KITCHEN LANDLINE // LINE READY",
    titleLead: "Call Mira",
    titleItalic: "Halvorsen.",
    body:
      "Start a browser voice call to the kitchen line, or use the text simulation. No account or phone number is needed.",
    answer: "Call Mira",
    phone: "Call by Phone",
    awaiting: "LINE READY",
    note: "NO TRANSCRIPT YET // LINE READY",
    transcriptEmpty: "The transcript begins after the line connects.",
  },
  active: {
    eyebrow: "LINE OPEN // LIVE TRANSCRIPT",
    titleLead: "Line open.",
    titleItalic: "Speaking with Mira Halvorsen.",
    mute: "Mute Microphone",
    unmute: "Unmute Microphone",
    end: "End Call",
    timer: "ACTIVE CALL TIME",
    signal: "Signal meter",
    liveAmplitude: "LIVE AMPLITUDE NOT AVAILABLE",
    miraLabel: "MIRA SPEAKING",
    callerLabel: "CALLER LISTENING",
    callerMuted: "CALLER MUTED",
    bargeIn: "BARGE-IN ARMED [STREAM ABORT ON INTERRUPT]",
    transcriptEmpty: "No transcript turns yet.",
  },
  ended: {
    eyebrow: "CALL ENDED // FINAL TRANSCRIPT",
    titleLead: "The line is",
    titleItalic: "closed.",
    body:
      "The call has ended. The transcript and memories on this page are final. No new callback is queued.",
    openEnding: "View Ending Dossier",
    callAgain: "Call Again",
    timer: "FINAL CALL TIME",
    transcriptEmpty: "No transcript turns were recorded in this call.",
  },
  simulation: {
    eyebrow: "VOICE LEG UNAVAILABLE // TEXT SIMULATION",
    titleLead: "Type to",
    titleItalic: "Mira.",
    body:
      "The voice leg is unavailable. This console drives the same session state machine, one text turn at a time.",
    label: "MESSAGE TO MIRA",
    placeholder: "Say something to Mira",
    send: "Send",
    sending: "Sending",
    enterHint: "ENTER TO SEND // ONE TURN AT A TIME",
    readyStatus: "READY",
    processing: "PROCESSING TURN",
    formHint: "Simulation remains available when the voice leg is unavailable.",
    timer: "SIMULATION TIME",
    transcriptEmpty: "No transcript turns yet.",
    noSimulation: "The text simulation is not available for this session.",
  },
  unavailable: {
    eyebrow: "LINE UNAVAILABLE",
    titleLead: "The line is",
    titleItalic: "unavailable.",
    body:
      "The voice leg could not be opened and no audio was captured. If the text simulation is available, it remains usable below.",
    noSimulation: "The text simulation is not available for this session.",
    phone: "Call by Phone",
    refresh: "Try Again",
    timer: "LINE UNAVAILABLE",
    transcriptEmpty: "No transcript turns recorded.",
  },
  transcript: {
    label: "Call transcript",
    countSuffix: "TURNS",
    empty: "No transcript turns yet.",
    relay:
      "REAL-TIME TEXT CAPTURE // END-TO-END TWILIO CONVERSATION RELAY // NO AUDIO STORED",
    system: "SYSTEM",
    mira: "MIRA",
    caller: "CALLER",
  },
  footer: {
    privacy:
      "AI VOICE EXPERIENCE | LIVE TRANSCRIPT ONLY | NO AUDIO STORED | 30-DAY TEXT POLICY",
    session: "SESSION",
    chapter: "CH",
    trust: "TRUST",
    latency: "LATENCY",
    phone: "Call by Phone",
  },
} as const;
