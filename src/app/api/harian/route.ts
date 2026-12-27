import type { NextRequest } from "next/server";
import { getDraftRoute, putDraftRoute } from "@/lib/draftRoute";
import { HARIAN_TAB } from "@/lib/sheets";

// Sinkronisasi isian Harian & Laporan (lib/docsync.ts) antar perangkat pada site yang sama, di tab "harian" Google Sheet.
export const GET = (req: NextRequest) => getDraftRoute(req, HARIAN_TAB());
export const PUT = (req: NextRequest) => putDraftRoute(req, HARIAN_TAB());
