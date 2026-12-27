"use client";

import { useId } from "react";

export function PlaceNameField({
  value,
  original,
  onChange,
}: {
  value: string;
  /** 비워 두면 그대로 쓰는 이름 */
  original: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="block text-sm font-medium">
        장소 이름
      </label>
      <input
        id={id}
        value={value}
        maxLength={100}
        onChange={(e) => onChange(e.target.value)}
        placeholder={original}
        className="mt-2 h-12 w-full rounded-lg border border-line px-4 font-bold outline-none placeholder:font-normal placeholder:text-muted focus:border-brand"
      />
    </>
  );
}
