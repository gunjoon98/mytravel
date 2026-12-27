"use client";

import { useId, useState } from "react";
import { PlaceNameField } from "./PlaceNameField";
import type { Place } from "./types";
import { Sheet, primaryButton } from "./ui";

/** 장소 리스트에 넣은 장소의 이름 수정 */
export function PlaceNameSheet({
  place,
  onSave,
  onClose,
}: {
  place: Place;
  onSave: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(place.name);
  const formId = useId();
  return (
    <Sheet
      title="장소 이름 수정"
      onClose={onClose}
      footer={
        <button type="submit" form={formId} className={primaryButton}>
          저장
        </button>
      }
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name.trim() || place.name);
        }}
      >
        <PlaceNameField value={name} original={place.name} onChange={setName} />
        <p className="mt-2 text-sm text-muted">
          {place.category} · {place.address}
        </p>
      </form>
    </Sheet>
  );
}
