import "server-only";

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { HttpError, noStoreHeaders } from "@/server/http";

export function apiJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: noStoreHeaders() });
}

export function apiError(error: unknown, fallback = "Permintaan tidak bisa diproses"): NextResponse {
  if (error instanceof HttpError) return apiJson({ code: error.code, message: error.message }, error.status);
  if (error instanceof ZodError || error instanceof SyntaxError) {
    return apiJson({ code: "REQUEST_INVALID", message: "Masukan tidak valid" }, 400);
  }
  const code = (error as { code?: unknown } | null)?.code;
  console.error(fallback, error instanceof Error ? error.name : "unknown", typeof code === "string" ? code : "");
  return apiJson({ code: "INTERNAL_ERROR", message: fallback }, 500);
}
