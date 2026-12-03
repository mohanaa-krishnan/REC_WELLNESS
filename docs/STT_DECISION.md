# Speech-to-Text (STT) Provider — Decision Record

Status: **not decided, not implemented.** This document exists so the choice is
made on evidence, not marketing, when Phase 4 starts.

Last updated: after Phase 3 acceptance.

---

## 1. Where this sits in the product

Flow when a mentor records a session (Phase 4):

```text
phone records audio
   → uploads via API (pre-signed URL)
   → private S3 object          (AudioAsset)
   → BullMQ job                 (TranscriptionJob)
   → STT provider               ← the decision in this document
   → Transcript row (DRAFT)
   → LLM summary draft          (SummaryDraft)
   → mentor reviews and edits
   → mentor approves            (SessionSummary)
   → student sees the approved summary
```

The schema for all of this already exists. No STT code exists yet, and the
worker is still a no-op skeleton. Phase 3 did not add audio or AI.

---

## 2. "Crisp" vs "Chirp"

You likely mean **Chirp**, not Crisp.

- **Chirp** is Google's speech-recognition model family used by **Google Cloud
  Speech-to-Text v2** (Chirp, Chirp 2, Chirp 3). It is a genuine ASR option and
  supports many languages, including Indian languages and code-switching.
- **Crisp** is an unrelated customer-support chat product. Ignore it here.

So yes — Google Chirp is a real candidate. It is not yet chosen.

---

## 3. Why we are not picking a provider today

The tech-stack guide says explicitly:

> Pilot OpenAI gpt-transcribe as one candidate, but do not select a provider
> based only on marketing claims. Compare it with Google Cloud Speech-to-Text
> and Azure AI Speech using REC sample recordings.

Reasons this matters more than usual here:

1. **Accent and code-switching.** REC students and mentors may speak Indian
   English, Tamil, or Tamil-English mixed in one sentence. English-only WER
   benchmarks hide this.
2. **Names and course terms.** "Arun", "CSE", "semester", "OD", department
   names, and roll numbers are transcribed badly by generic models.
3. **Room noise.** A classroom or corridor recording is not a podcast.
4. **Sensitivity.** These are wellness conversations. Provider data-retention
   and residency terms are part of the decision, not an afterthought.

Choosing from a leaderboard would be guessing. A one-week bake-off is cheaper
than rebuilding the pipeline after a bad choice.

---

## 4. Shortlist

| Provider / model | Strengths | Watch-outs |
|---|---|---|
| **Google Cloud Speech-to-Text v2 — Chirp 2 / Chirp 3** | Strong multilingual ASR; Indian languages; diarization; word timestamps; mature Node SDK | Pricing and regional endpoint availability vary by model; confirm `asia-south1` support and data-processing terms |
| **Azure AI Speech** | India regions (Central/South India); Custom Speech for vocabulary; compliance tooling | Accuracy on Tamil-English code-switching must be measured, not assumed |
| **OpenAI `gpt-4o-transcribe` / `gpt-4o-mini-transcribe`** (successor to `whisper-1`) | Very good on mixed language and noisy audio; simple API | Data leaves to OpenAI; confirm zero-data-retention and region before using real student audio |
| **Sarvam AI (Saarika / Saaras)** | Built for Indian languages and Hinglish; India-based | Smaller vendor; verify SLA, retention, and exit plan |
| **AI4Bharat IndicWhisper (self-hosted)** | Best privacy story; no third-party data transfer; Indic focus | You operate GPUs; accuracy and ops burden are yours |
| **AWS Transcribe** | Fits the AWS `ap-south-1` plan; IAM integration | Indian-language/code-switch quality varies; benchmark it |
| **Deepgram / AssemblyAI** | Low latency, good English | India residency and Indic coverage are weaker; less relevant for this pilot |

A sane shortlist for the bake-off is **three**: Google Chirp, Azure Speech, and
one India-focused option (Sarvam or IndicWhisper). Add OpenAI only if its
retention terms are acceptable to the college.

---

## 5. Bake-off protocol

Do this before writing production STT code.

1. **Collect 30–50 recordings** with written consent:
   - 10–15 pure English
   - 10–15 Tamil
   - 10–15 Tamil-English code-switching
   - Mix of quiet room and realistic noise
   - Include names, roll numbers, course terms, dates
2. **Human-verified reference transcripts** for each clip.
3. Run the same audio through each provider.
4. Measure:
   - **WER** overall and per language
   - **Named-entity accuracy** (people, courses, numbers)
   - **Meaning preservation** — does the summary still make sense?
   - **Mentor correction time** — minutes spent fixing the transcript
   - **Latency** for a 2-hour meeting
   - **Cost** per meeting at expected volume
5. Ask 2–3 mentors to rate: "Would you be comfortable reviewing this?"
6. Check contractual items:
   - data-processing location and residency
   - retention period and deletion
   - whether audio/transcripts train provider models (must be **no**)
   - subprocessor list and breach notification
   - India DPDP Act 2023 compatibility
7. Score in a table and record the decision here.

### Decision table (fill in during the bake-off)

| Criterion | Weight | Google Chirp | Azure | India-focused |
|---|---|---|---|---|
| English WER | 20% | | | |
| Tamil WER | 20% | | | |
| Code-switch WER | 20% | | | |
| Names/numbers | 10% | | | |
| Mentor correction time | 10% | | | |
| Residency / retention | 10% | | | |
| Cost and ops | 5% | | | |
| Latency | 5% | | | |

---

## 6. Architecture rule: make the provider swappable

Do **not** let provider SDK calls spread through the codebase. Define one
interface and one adapter per provider:

```ts
export interface TranscriptionProvider {
  transcribe(input: {
    audioUrl: string;        // short-lived signed URL
    languageHints?: string[];
    diarize?: boolean;
  }): Promise<{
    text: string;
    segments: Array<{ startMs: number; endMs: number; speaker?: string; text: string }>;
    language?: string;
    providerJobId?: string;
    raw?: unknown;
  }>;
}
```

The BullMQ processor depends on the interface, not on Google or OpenAI. That
makes the bake-off possible and keeps the exit cost low.

Additional rules:

- Audio and transcripts are **private**; signed URLs expire quickly.
- Store the **provider name and model version** on every transcript.
- Keep the original transcript; never overwrite it with the summary.
- AI output stays `DRAFT` until a mentor approves it.
- Delete audio after the approved retention window, not "eventually".
- Log job IDs and timings, never transcript text, in application logs.

---

## 7. Current recommendation

For the pilot, shortlist **Google Chirp 3 (Speech-to-Text v2)**, **Azure AI
Speech in an India region**, and **Sarvam AI or IndicWhisper**. Run the bake-off
above before committing.

If the college requires strict in-India processing and will fund GPU
operations, **self-hosted IndicWhisper** is the safest privacy option. If it
wants the least operational work and accepts Google's terms,
**Chirp 3** is the leading managed candidate.

Do not promise a provider, price, or accuracy number to the college until the
bake-off is complete.

---

## 8. What Phase 4 should build first

1. Consent capture and audio upload with a private bucket.
2. `TranscriptionProvider` interface + **one** adapter (the current front-runner).
3. BullMQ job with retries, idempotency and dead-letter handling.
4. `Transcript` persistence with provider/model metadata.
5. A small internal evaluation page that shows the transcript and lets a mentor
   correct it, so correction time can be measured.
6. Only then: LLM summary drafting.

No automatic diagnosis, risk score, or decision-making — at any phase.
