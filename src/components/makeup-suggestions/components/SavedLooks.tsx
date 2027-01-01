"use client";

import type { SavedLook } from "../lib/types";
import { useBeautyStudioUi } from "@/components/beauty-studio-text";
import { Heart, Trash, Wand } from "./icons";

interface Props {
  looks: SavedLook[];
  onLoad: (look: SavedLook) => void;
  onDelete: (id: number) => void;
  deletingId: number | null;
}

export default function SavedLooks({ looks, onLoad, onDelete, deletingId }: Props) {
  const t = useBeautyStudioUi();
  return (
    <section id="looks" className="scroll-mt-24 border-y border-[#e8efec] bg-[#F8F7F5]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-8">
        <p className="section-kicker">{t("The collection")}</p>
        <h2 className="section-title mt-3">{t("Looks worth keeping")}</h2>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#68666c]">
          {t("Every combination you save lives here — load one onto your photo in a single tap, or let it inspire your next face.")}
        </p>

        {looks.length === 0 ? (
          <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#E2E9E6] bg-white px-6 py-14 text-center">
            <span className="grid h-[52px] w-[52px] place-items-center rounded-xl border border-[#E2E9E6] bg-[#EAF5F3] text-[#0F766E]">
              <Heart className="size-5" />
            </span>
            <p className="font-heading text-xl text-[#1b1b1e]">{t("Nothing saved yet")}</p>
            <p className="max-w-sm text-sm text-[#68666c]">
              {t("Style a look in the tool, give it a name and press Save — it will be waiting for you here.")}
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {looks.map((look) => (
              <div
                key={look.id}
                className="flex flex-col rounded-xl border border-[#E2E9E6] bg-white p-5 transition-colors hover:border-[#cce4e0]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-heading text-xl leading-tight text-[#1b1b1e]">{look.name}</p>
                    <p className="mt-1 text-[11px] text-[#68666c]/80">
                      {new Date(look.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="flex shrink-0 -space-x-1.5">
                    {[
                      look.settings.lipColor,
                      look.settings.blushColor,
                      look.settings.shadowColor,
                    ].map((hex, i) => (
                      <span
                        key={i}
                        className="size-6 rounded-full border-2 border-white shadow-sm"
                        style={{ background: hex }}
                      />
                    ))}
                  </div>
                </div>
                {look.tone && (
                  <p className="mt-3 w-fit rounded-full bg-[#EAF5F3] px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-[#0F766E]">
                    {t(look.tone)}
                    {look.undertone ? ` · ${t(look.undertone)}` : ""}
                  </p>
                )}
                <div className="mt-4 flex items-center justify-between border-t border-[#E2E9E6] pt-3.5">
                  <button
                    onClick={() => onLoad(look)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#EAF5F3] px-4 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E] hover:text-white"
                  >
                    <Wand className="size-3.5" /> {t("Wear it")}
                  </button>
                  <button
                    onClick={() => onDelete(look.id)}
                    disabled={deletingId === look.id}
                    aria-label={`${t("Delete")} ${look.name}`}
                    className="grid size-8 place-items-center rounded-md text-[#68666c]/70 transition hover:bg-[#EAF5F3] hover:text-[#0F766E] disabled:opacity-40"
                  >
                    <Trash className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}