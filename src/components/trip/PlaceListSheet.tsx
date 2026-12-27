"use client";

import { useId, useState } from "react";
import type { PlaceList } from "./types";
import { DeleteConfirm, Sheet, primaryButton } from "./ui";

/** 장소 리스트 만들기·이름 수정 */
export function PlaceListSheet({
  list,
  onSave,
  onDelete,
  onClose,
}: {
  list?: PlaceList;
  onSave: (name: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(list?.name ?? "");
  const formId = useId();
  const inputId = useId();
  const trimmed = name.trim();

  return (
    <Sheet
      title={list ? "장소 리스트 수정" : "새 장소 리스트 만들기"}
      onClose={onClose}
      footer={
        <button type="submit" form={formId} disabled={!trimmed} className={primaryButton}>
          {!trimmed ? "이름을 입력하세요" : list ? "저장" : "만들기"}
        </button>
      }
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (trimmed) onSave(trimmed);
        }}
      >
        <label htmlFor={inputId} className="text-lg font-bold">
          리스트 이름
        </label>
        <input
          id={inputId}
          autoFocus
          value={name}
          maxLength={30}
          onChange={(e) => setName(e.target.value)}
          placeholder="도쿄 맛집"
          className="mt-3 h-12 w-full rounded-lg border border-line px-4 outline-none placeholder:text-muted focus:border-brand"
        />
      </form>
      {onDelete && <DeleteConfirm label="리스트 삭제" question="이 리스트를 삭제할까요?" onDelete={onDelete} />}
    </Sheet>
  );
}
