"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const DEFAULT_UNIT_OPTIONS = [
  "Buah",
  "Meter",
  "Set",
  "Btg",
  "Bks",
  "Kotak",
  "Roll",
  "Unit",
] as const;

const CUSTOM_SENTINEL = "__CUSTOM_UNIT__";

/**
 * Flattens unit lists, trims whitespace, ignores blanks, and deduplicates
 * case-insensitively while preserving first-seen casing.
 */
export function mergeUnitOptions(
  ...groups: ReadonlyArray<ReadonlyArray<string | null | undefined>>
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const group of groups) {
    for (const raw of group) {
      const trimmed = raw?.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(trimmed);
    }
  }

  return result;
}

interface UnitSelectProps {
  value: string;
  onChange: (nextUnit: string) => void;
  options?: string[];
  onAddCustomUnit?: (unit: string) => void;
  className?: string;
  compact?: boolean;
}

export function UnitSelect({
  value,
  onChange,
  options,
  onAddCustomUnit,
  className,
  compact = false,
}: UnitSelectProps) {
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [previousValue, setPreviousValue] = useState(value || "Buah");

  const displayOptions = mergeUnitOptions(
    DEFAULT_UNIT_OPTIONS,
    options ?? [],
    [value]
  );

  const handleConfirmCustom = () => {
    const trimmed = customInput.trim();
    if (!trimmed) {
      toast.error("Masukkan nama satuan baru terlebih dahulu.");
      return;
    }

    const matchedExisting = displayOptions.find(
      (opt) => opt.toLowerCase() === trimmed.toLowerCase()
    );
    const finalUnit = matchedExisting ?? trimmed;

    onAddCustomUnit?.(finalUnit);
    onChange(finalUnit);
    setCustomInput("");
    setIsAddingCustom(false);
  };

  const handleCancelCustom = () => {
    onChange(previousValue || "Buah");
    setCustomInput("");
    setIsAddingCustom(false);
  };

  if (isAddingCustom) {
    return (
      <div className={cn("flex items-center gap-1.5", className)}>
        <input
          type="text"
          autoFocus
          maxLength={50}
          placeholder="Ketik satuan baru..."
          value={customInput}
          onChange={(e) => {
            const next = e.target.value;
            setCustomInput(next);
            const trimmed = next.trim();
            if (trimmed.length > 0) {
              onChange(trimmed);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleConfirmCustom();
            } else if (e.key === "Escape") {
              e.preventDefault();
              handleCancelCustom();
            }
          }}
          className={cn(
            "min-w-0 flex-1 rounded-xl border border-[#047857] bg-white text-slate-900 font-semibold focus:outline-none",
            compact ? "px-2 py-1.5 text-xs sm:text-sm rounded-lg" : "px-3 py-2.5 text-sm"
          )}
        />
        <button
          type="button"
          onClick={handleConfirmCustom}
          title="Simpan satuan baru"
          className={cn(
            "inline-flex shrink-0 items-center justify-center bg-[#047857] text-white hover:bg-emerald-800 cursor-pointer transition-colors",
            compact ? "h-8 w-8 rounded-lg" : "h-10 w-10 rounded-xl"
          )}
        >
          <Check className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleCancelCustom}
          title="Batal"
          className={cn(
            "inline-flex shrink-0 items-center justify-center border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors",
            compact ? "h-8 w-8 rounded-lg" : "h-10 w-10 rounded-xl"
          )}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <select
      value={value}
      onChange={(e) => {
        if (e.target.value === CUSTOM_SENTINEL) {
          setPreviousValue(value || "Buah");
          setCustomInput("");
          setIsAddingCustom(true);
        } else {
          onChange(e.target.value);
        }
      }}
      className={cn(
        "w-full border border-slate-300 bg-white font-semibold text-slate-900 focus:border-[#047857] focus:outline-none",
        compact
          ? "rounded-lg px-2 py-1.5 text-xs sm:text-sm"
          : "rounded-xl px-3.5 py-2.5 text-sm",
        className
      )}
    >
      {displayOptions.map((u) => (
        <option key={u} value={u}>
          {u}
        </option>
      ))}
      <option value={CUSTOM_SENTINEL}>+ Tambah Satuan Baru...</option>
    </select>
  );
}
