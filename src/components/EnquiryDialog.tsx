"use client";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { ENQUIRY_SLOTS, ENQUIRY_STAGES, ENQUIRY_TIMELINES, PROJECT_TYPES, waLink } from "@/lib/content";
import { Arrow } from "./Arrow";

const Ctx = createContext<() => void>(() => {});
export const useEnquiry = () => useContext(Ctx);

type State = "idle" | "sending" | "done" | "error";

const OTHER = "Other";

/** Smoothly opens/closes its content: the height eases between 0 and its natural size while the content fades. Closed content can't be tabbed into. */
function Expand({ open, id, children }: { open: boolean; id?: string; children: React.ReactNode }) {
  return <div id={id} className="xp" data-open={open ? "1" : "0"}><div>{children}</div></div>;
}

// soft filled fields: rounded, tinted background, a gold border + gentle glow on focus (the glow itself is in globals.css as .enq-field)
const lineInput = "enq-field w-full rounded-2xl border border-line bg-bg2 px-4 py-3 text-base text-ink transition-[border-color,box-shadow,background-color] duration-300 placeholder:text-mute/60 hover:border-ink/40 focus:border-acc focus:bg-bg";

/**
 * A row of one-tap choices. Tapping the chosen one again clears it, so nothing is ever forced.
 * With `other` set, an "Other" chip is added at the end; choosing it eases open a box to type their own answer.
 */
function Chips({ label, options, value, onChange, other, otherValue = "", onOther, otherPlaceholder }: {
  label: string; options: readonly string[]; value: string; onChange: (v: string) => void;
  other?: boolean; otherValue?: string; onOther?: (v: string) => void; otherPlaceholder?: string;
}) {
  const box = useRef<HTMLInputElement>(null);
  const all = other ? [...options, OTHER] : options;
  const pick = (o: string) => {
    const next = value === o ? "" : o;
    onChange(next);
    if (next === OTHER) setTimeout(() => box.current?.focus({ preventScroll: true }), 120); // once it has started to open
  };
  return (
    <div className="mt-6">
      <span className="mb-2 block text-sm text-mute">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {all.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => pick(o)}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition-[color,background-color,border-color,transform] duration-300 ease-out active:scale-95 ${value === o ? "border-ink bg-ink text-bg" : "border-line hover:border-acc hover:text-acc"}`}>{o}</button>
        ))}
      </div>
      {other && (
        <Expand open={value === OTHER}>
          <div className="pt-3">
            <input ref={box} value={otherValue} onChange={(e) => onOther?.(e.target.value)} maxLength={100} placeholder={otherPlaceholder ?? "Please tell us"} aria-label={`${label}: your answer`} className={lineInput} />
          </div>
        </Expand>
      )}
    </div>
  );
}

export function EnquiryProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<State>("idle");
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState({ name: "", phone: "" });
  const [type, setType] = useState("");
  const [stage, setStage] = useState("");
  const [timeline, setTimeline] = useState("");
  const [slot, setSlot] = useState("");
  const [more, setMore] = useState(false); // the optional-details section
  const [typeOther, setTypeOther] = useState("");
  const [slotOther, setSlotOther] = useState("");
  // Closing plays a short exit animation first, then really closes the <dialog>. Esc, the backdrop and the × button all go through here.
  const close = useCallback(() => {
    const dlg = ref.current;
    if (!dlg || !dlg.open || dlg.dataset.closing) return;
    dlg.dataset.closing = "1";
    setTimeout(() => { dlg.close(); delete dlg.dataset.closing; }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280);
  }, []);
  const open = useCallback(() => { if (ref.current) delete ref.current.dataset.closing; setState("idle"); setMsg(""); setType(""); setStage(""); setTimeline(""); setSlot(""); setTypeOther(""); setSlotOther(""); setMore(false); ref.current?.showModal(); }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    // only send what was filled in
    const body = Object.fromEntries(Object.entries({ ...f, type, stage, timeline: stage === ENQUIRY_STAGES[0] ? "" : timeline, slot, typeOther: type === OTHER ? typeOther.trim() : "", slotOther: slot === OTHER ? slotOther.trim() : "" }).filter(([, v]) => v !== ""));
    setState("sending");
    try {
      const res = await fetch("/api/enquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Something went wrong");
      setSent({ name: f.name.trim().split(/\s+/)[0], phone: f.phone.trim() });
      setState("done"); form.reset();
    } catch (err) { setState("error"); setMsg(err instanceof Error ? err.message : "Something went wrong"); }
  }

  const field = lineInput;
  const label = "mt-6 mb-2 block text-sm font-medium text-mute";
  return (
    <Ctx.Provider value={open}>
      {children}
      <dialog ref={ref} data-lenis-prevent onClick={(e) => e.target === ref.current && close()} onCancel={(e) => { e.preventDefault(); close(); }}
        className="enq m-auto w-[min(760px,92vw)] overflow-hidden rounded-[2rem] bg-bg p-0 text-ink backdrop:bg-black/70 backdrop:backdrop-blur-sm">
        <div className="enq-scroll enq-body max-h-[92dvh] overflow-y-auto overscroll-contain p-6 sm:p-12">
          <button aria-label="Close" onClick={close} className="relative z-10 float-right grid size-10 place-items-center rounded-full text-3xl leading-none transition-colors duration-300 hover:bg-bg2 hover:text-acc">×</button>
          <h3 className="mb-2 text-3xl">Book a consultation</h3>
          <p className="text-mute">Leave your number and we’ll call you back.</p>
          {state === "done" ? (
            <div className="mt-8">
              <p className="text-lg">Thank you{sent.name ? `, ${sent.name}` : ""}. We’ve received your enquiry and will call you on {sent.phone} shortly.</p>
              <a href={waLink()} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4 hover:text-acc">
                In a hurry? Message us on WhatsApp <Arrow className="size-4" />
              </a>
            </div>
          ) : (
            <form onSubmit={submit}>
              <div className="grid gap-x-8 sm:grid-cols-2">
                <div>
                  <label className={label} htmlFor="name">Your name</label>
                  <input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" className={field} />
                </div>
                <div>
                  <label className={label} htmlFor="phone">Phone / WhatsApp</label>
                  <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="+91 98200 00000"
                    pattern="[+\(\)\d\s.\-]{8,20}" title="Please enter a phone number with at least 8 digits" className={field} />
                </div>
              </div>

              <Chips label="What are you planning?" options={PROJECT_TYPES} value={type} onChange={setType} other otherValue={typeOther} onOther={setTypeOther} otherPlaceholder="Tell us what you have in mind" />

              <label className={label} htmlFor="message">Anything you’d like us to know? <span className="text-mute/70">(optional)</span></label>
              <textarea id="message" name="message" rows={3} maxLength={2000} placeholder="Size of the space, style you like, anything at all" className={`${field} resize-none`} />

              <button type="button" aria-expanded={more} aria-controls="enq-more" onClick={() => setMore((m) => !m)}
                className="group mt-7 flex w-full cursor-pointer items-center justify-between gap-4 rounded-full border border-ink/40 bg-bg2 py-2.5 pl-6 pr-2.5 text-left text-sm font-semibold transition-colors duration-300 hover:border-acc hover:text-acc focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
                <span>Add a few details <span className="font-normal text-mute">(optional)</span></span>
                <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full bg-ink text-lg leading-none text-bg transition-all duration-500 group-hover:bg-acc ${more ? "rotate-45" : ""}`}>+</span>
              </button>
              {/* slides open (height eases from 0 to its natural size) while the content fades up; hidden from tabbing and screen readers when closed */}
              <Expand id="enq-more" open={more}>
                <div>
                <label className={label} htmlFor="location">Where is the project?</label>
                <input id="location" name="location" maxLength={100} placeholder="City or area" autoComplete="off" className={field} />
                <Chips label="Project status" options={ENQUIRY_STAGES} value={stage} onChange={setStage} />
                {/* "Just exploring" has no start date to give, so that question is only asked of everyone else */}
                <Expand open={stage !== ENQUIRY_STAGES[0]}><Chips label="When would you like to start?" options={ENQUIRY_TIMELINES} value={timeline} onChange={setTimeline} /></Expand>
                <Chips label="Best time to call you" options={ENQUIRY_SLOTS} value={slot} onChange={setSlot} other otherValue={slotOther} onOther={setSlotOther} otherPlaceholder="e.g. after 8 pm, weekends" />
                </div>
              </Expand>

              {/* honeypot: invisible to people, bots fill it in */}
              <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              </div>

              <button disabled={state === "sending"} className="btn btn-solid mt-8 disabled:opacity-50">
                {state === "sending" ? "Sending…" : "Request a call back"} <span className="btn-dot"><Arrow /></span>
              </button>
              <Expand open={state === "error"}><p role="alert" className="pt-4 text-sm text-red-600">{msg}</p></Expand>
            </form>
          )}
        </div>
      </dialog>
    </Ctx.Provider>
  );
}
