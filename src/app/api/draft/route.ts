import type { NextRequest } from "next/server";
import { getDraftRoute, putDraftRoute } from "@/lib/draftRoute";

// Sinkronisasi isian menu (teks saja) antar perangkat pada site yang sama. Satu baris per site di tab "draf" Google Sheet.
export const GET = (req: NextRequest) => getDraftRoute(req);
export const PUT = (req: NextRequest) => putDraftRoute(req);
