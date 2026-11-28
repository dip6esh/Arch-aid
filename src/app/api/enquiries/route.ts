import { NextResponse } from "next/server";
import { z } from "zod";
import { ENQUIRY_SLOTS, ENQUIRY_STAGES, ENQUIRY_TIMELINES, PROJECT_TYPES } from "@/lib/content";

// Phone is the one way we reach people, so it is required; email is deliberately not asked for.
// Everything after the project type is optional, so a short enquiry is always valid.
const schema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().transform((v) => v.replace(/[\s\-().]/g, "")).pipe(z.string().regex(/^\+?\d{8,15}$/)),
  type: z.enum([...PROJECT_TYPES, "Other"]).optional(),
  typeOther: z.string().trim().max(100).optional(), // what they typed when they chose "Other"
  message: z.string().trim().max(2000).optional().default(""),
  location: z.string().trim().max(100).optional(),
  stage: z.enum(ENQUIRY_STAGES).optional(),
  timeline: z.enum(ENQUIRY_TIMELINES).optional(),
  slot: z.enum([...ENQUIRY_SLOTS, "Other"]).optional(),
  slotOther: z.string().trim().max(100).optional(),
  website: z.string().optional(), // honeypot: hidden from people, filled in by bots
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check your name and phone number and try again." }, { status: 400 });

  const { website, ...enquiry } = parsed.data;
  if (website) return NextResponse.json({ ok: true }, { status: 201 }); // a bot: pretend it worked, keep nothing

  // TODO(phase 2): persist + notify (email / WhatsApp / sheet). Add rate limiting (e.g. Upstash) before going live.
  //   import { db } from "@/lib/db";  await db.enquiry.create({ data: enquiry });
  //   await resend.emails.send({ to: process.env.ENQUIRY_TO_EMAIL!, subject: `Enquiry from ${enquiry.name}`, text: ... });
  console.log("[enquiry]", enquiry);
  return NextResponse.json({ ok: true }, { status: 201 });
}
