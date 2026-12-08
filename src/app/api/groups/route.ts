import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nanoid } from "nanoid";
import { MAX_NAME_LENGTH, sanitizeText } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const name = sanitizeText(
    (body as Record<string, unknown>)?.name,
    MAX_NAME_LENGTH
  );
  if (!name) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }

  const group = await prisma.group.create({
    data: { id: nanoid(12), name },
  });
  return NextResponse.json(group);
}
