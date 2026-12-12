import { NextResponse } from "next/server";
import { randomPokemonId } from "@/lib/pokemon";
import { prisma } from "@/lib/prisma";
import { requireOpenGroup } from "@/lib/group-guard";
import { MAX_NAME_LENGTH, sanitizeText } from "@/lib/validation";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const { groupId } = await params;

  const guard = await requireOpenGroup(groupId);
  if (!guard.ok) return guard.response;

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

  const pokemonId = randomPokemonId();
  const member = await prisma.member.create({
    data: { name, groupId, pokemonId },
  });
  return NextResponse.json(member);
}
