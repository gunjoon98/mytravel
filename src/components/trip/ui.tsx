"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

export const primaryButton =
  "flex h-[50px] w-full items-center justify-center rounded-lg bg-brand font-medium text-white transition-colors active:bg-brand-deep disabled:bg-disabled";

/** 화면 아래에서 올라오는 시트. 조건부로 렌더해서 열고 닫음 */
export function Sheet({
  title,
  onClose,
  onBack,
  footer,
  children,
}: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Next가 이전 화면을 숨긴 채 보존하므로, 닫지 않으면 숨은 모달이 다음 화면의 터치를 막음
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // 개발 모드의 effect 재실행처럼 곧바로 다시 열린 경우는 무시
      onClose={(e) => !e.currentTarget.open && onClose()}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="sheet mx-auto mt-auto mb-0 w-full max-w-[480px] rounded-t-2xl bg-white text-ink"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="grid h-14 shrink-0 grid-cols-[3rem_1fr_3rem] items-center border-b border-line px-2">
          {onBack ? (
            <IconButton label="이전" onClick={onBack}>
              <ChevronIcon className="rotate-180" />
            </IconButton>
          ) : (
            <span />
          )}
          <h2 id={titleId} className="truncate text-center text-lg font-bold">
            {title}
          </h2>
          <IconButton label="닫기" onClick={() => ref.current?.close()}>
            <svg viewBox="0 0 24 24" className="size-6" {...stroke}>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </IconButton>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        {footer && (
          <footer className="shrink-0 border-t border-line px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}

export const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-full active:bg-wash"
    >
      {children}
    </button>
  );
}

export function ChevronIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-5 ${className}`} {...stroke}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function PencilIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-5 ${className}`} {...stroke}>
      <path d="M4 20l1-4L16.500 4.500a2 2 0 013 3L8 19l-4 1zM14.500 6.500l3 3" />
    </svg>
  );
}

/** 상세 화면의 머리줄: 뒤로, 제목, 수정 */
export function DetailHeader({ title, editLabel, onEdit }: { title: string; editLabel: string; onEdit: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b border-line bg-white px-2">
      <Link href="/" aria-label="뒤로" className="grid size-11 place-items-center rounded-full active:bg-wash">
        <ChevronIcon className="rotate-180" />
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h1>
      <IconButton label={editLabel} onClick={onEdit}>
        <PencilIcon />
      </IconButton>
    </header>
  );
}

export function NotFound({ title, detail }: { title: string; detail: string }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-bold">{title}</p>
      <p className="text-sm text-muted">{detail}</p>
      <Link href="/" className="rounded-lg bg-brand px-6 py-3 font-medium text-white">
        우리의 여행 일정 보기
      </Link>
    </main>
  );
}

/** 한 번 더 물어본 뒤 지우는 버튼 */
export function DeleteConfirm({
  label,
  question,
  onDelete,
}: {
  label: string;
  question: string;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mt-6 border-t border-line pt-4">
      {confirming ? (
        <div className="flex items-center gap-2">
          <p className="flex-1 text-sm">{question}</p>
          <button type="button" onClick={() => setConfirming(false)} className="h-11 px-3 text-sm">
            취소
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="h-11 rounded-lg bg-danger px-4 text-sm font-medium text-white"
          >
            삭제
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="h-11 text-sm font-medium text-danger">
          {label}
        </button>
      )}
    </div>
  );
}

export function NightsBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="tabular shrink-0 rounded border border-brand/30 px-1.5 py-0.5 text-xs font-bold text-brand">
      {children}
    </span>
  );
}
