"use client";

import { useId, useState } from "react";
import { BookingField } from "./Booking";
import { PlaceNameField } from "./PlaceNameField";
import type { Place } from "./types";
import { Sheet, primaryButton } from "./ui";

/** 장소 리스트에 넣은 장소의 이름·예약 상태 수정 */
export function PlaceEditSheet({
  place,
  onSave,
  onClose,
}: {
  place: Place;
  onSave: (value: Pick<Place, "name" | "booking">) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(place.name);
  const [booking, setBooking] = useState(place.booking);
  const formId = useId();
  return (
    <Sheet
      title="장소 수정"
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
          onSave({ name: name.trim() || place.name, booking });
        }}
      >
        <PlaceNameField value={name} original={place.name} onChange={setName} />
        <p className="mt-2 text-sm text-muted">
          {place.category} · {place.address}
        </p>
        <BookingField value={booking} onChange={setBooking} />
      </form>
    </Sheet>
  );
}
