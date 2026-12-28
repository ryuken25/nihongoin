"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { PracticeAudio } from "@/components/PracticeAudio";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { canAutoplay, useVoice } from "@/components/useVoice";
import { SpeakerMark, VoiceBars, VoiceButton } from "@/components/VoiceBars";
import { WritingPad } from "@/components/WritingPad";
import { useDemoRest } from "@/components/WritingSheet";
import { PEMERAN } from "@/config/pemeran";
import type { StoryLine } from "@/content/story-schema";
import {
  insertAt,
  insertionIndexForPoint,
  isPointInside,
  moveItem,
  orderAnnouncement,
  type Point,
  type RectLike,
} from "@/lib/card-ordering";
import type {
  ChatReplyActivity,
  OrderingActivity,
  SentenceToken,
  TapSentenceActivity,
  WordPairActivity,
} from "@/lib/light-activities";
import type { WritingCharacter } from "@/lib/goresan";
import type { ListenOrderActivity } from "@/lib/random-activities";
import { stripFurigana } from "@/lib/furigana";
import { cn } from "@/lib/cn";
import { isSoundEnabled, playSound } from "@/lib/sound";

function toRectLike(rect: DOMRect): RectLike {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  };
}

interface DragState {
  token: SentenceToken;
  source: "pool" | "arranged";
  fromIndex?: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function SequenceBuilder({
  tokens,
  value,
  disabled,
  furigana,
  onChange,
  dropLabel = "Susunan kalimatmu",
  emptyHint = "Ketuk atau geser potongan ke sini.",
  tokenGroupLabel = "Potongan kata",
}: {
  tokens: readonly SentenceToken[];
  value: number[];
  disabled: boolean;
  furigana: boolean;
  onChange: (order: number[]) => void;
  dropLabel?: string;
  emptyHint?: string;
  tokenGroupLabel?: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const dropIndexRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const focusTokenRef = useRef<number | null>(null);
  const tokenByIndex = new Map(tokens.map((token) => [token.choiceIndex, token]));

  useEffect(() => {
    const target = focusTokenRef.current;
    if (target === null) return;
    focusTokenRef.current = null;
    const element = dropRef.current?.querySelector<HTMLButtonElement>(
      `[data-sequence-card="${target}"]`,
    );
    if (element) element.focus({ preventScroll: true });
  }, [value]);

  function setDropIndexBoth(index: number | null) {
    dropIndexRef.current = index;
    setDropIndex(index);
  }

  function setDragBoth(next: DragState | null) {
    setDrag(next);
  }

  function beginPointer(
    event: ReactPointerEvent<HTMLButtonElement>,
    token: SentenceToken,
    source: "pool" | "arranged",
  ) {
    if (disabled) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    let active = false;
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      if (!active) {
        if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 6) return;
        active = true;
        suppressClickRef.current = true;
      }
      if (moveEvent.cancelable) moveEvent.preventDefault();
      const point: Point = { x: moveEvent.clientX, y: moveEvent.clientY };
      const dropRect = dropRef.current?.getBoundingClientRect();
      const inside = Boolean(dropRect && isPointInside(point, toRectLike(dropRect)));
      let nextDrop: number | null = null;
      if (inside && dropRef.current) {
        const cardRects = Array.from(
          dropRef.current.querySelectorAll<HTMLElement>("[data-sequence-card]"),
        ).map((element) => toRectLike(element.getBoundingClientRect()));
        nextDrop = insertionIndexForPoint(point, cardRects);
      }
      setDropIndexBoth(nextDrop);
      setDragBoth({
        token,
        source,
        x: moveEvent.clientX,
        y: moveEvent.clientY,
        width: rect.width,
        height: rect.height,
      });
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
    const up = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      cleanup();
      if (!active) return;
      const targetIndex = dropIndexRef.current;
      if (targetIndex !== null) {
        const base = source === "arranged"
          ? value.filter((entry) => entry !== token.choiceIndex)
          : value;
        const next = insertAt(base, token.choiceIndex, targetIndex);
        onChange(next);
        setSelected(token.choiceIndex);
        focusTokenRef.current = token.choiceIndex;
        setAnnouncement(
          orderAnnouncement(
            stripFurigana(token.text),
            Math.min(targetIndex, next.length - 1),
            next.length,
          ),
        );
        playSound("place");
      }
      setDragBoth(null);
      setDropIndexBoth(null);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    };
    const cancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cleanup();
      if (active) {
        setDragBoth(null);
        setDropIndexBoth(null);
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }

  function moveSelected(token: SentenceToken, delta: number) {
    if (disabled) return;
    const index = value.indexOf(token.choiceIndex);
    if (index < 0) return;
    const moved = moveItem(value, index, delta);
    if (!moved.changed) return;
    onChange(moved.items);
    setSelected(token.choiceIndex);
    focusTokenRef.current = token.choiceIndex;
    setAnnouncement(
      orderAnnouncement(stripFurigana(token.text), moved.index, moved.items.length),
    );
    playSound("place");
  }

  function startArrangeDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const choiceIndex = Number(event.currentTarget.dataset.sequenceCard);
    const token = tokenByIndex.get(choiceIndex);
    if (!token) return;
    beginPointer(event, token, "arranged");
  }

  function startPoolDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const choiceIndex = Number(event.currentTarget.dataset.poolIndex);
    const token = tokenByIndex.get(choiceIndex);
    if (!token || value.includes(choiceIndex)) return;
    beginPointer(event, token, "pool");
  }

  function handleArrangeKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const choiceIndex = Number(event.currentTarget.dataset.sequenceCard);
    const token = tokenByIndex.get(choiceIndex);
    if (!token) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveSelected(token, -1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveSelected(token, 1);
    }
  }

  const displayed = value.filter((choiceIndex) => {
    if (drag?.source === "arranged" && drag.token.choiceIndex === choiceIndex) return false;
    return tokenByIndex.has(choiceIndex);
  });
  const ghost = drag;
  const showPlaceholder = ghost !== null && dropIndex !== null;
  const renderedItems: Array<{ kind: "card"; choiceIndex: number } | { kind: "placeholder"; key: string }> = [];
  displayed.forEach((choiceIndex, index) => {
    if (showPlaceholder && dropIndex === index) {
      renderedItems.push({ kind: "placeholder", key: `placeholder-${index}` });
    }
    renderedItems.push({ kind: "card", choiceIndex });
  });
  if (showPlaceholder && dropIndex === displayed.length) {
    renderedItems.push({ kind: "placeholder", key: `placeholder-${displayed.length}` });
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-display font-bold">{dropLabel}</p>
        <div
          ref={dropRef}
          aria-label={dropLabel}
          data-dropzone="sequence"
          className="flex min-h-18 min-w-0 flex-wrap items-center gap-2 border-b-[6px] border-action bg-soft p-2.5"
        >
          {renderedItems.length === 0 ? (
            emptyHint ? <p className="text-sm text-ink/75">{emptyHint}</p> : null
          ) : (
            renderedItems.map((item) => {
              if (item.kind === "placeholder") {
                return (
                  <span
                    key={item.key}
                    aria-hidden
                    className="drag-placeholder inline-block h-11 w-11 rounded-lg border-2"
                  />
                );
              }
              const token = tokenByIndex.get(item.choiceIndex)!;
              return (
                <button
                  key={token.id}
                  type="button"
                  data-sequence-card={token.choiceIndex}
                  aria-label={stripFurigana(token.text)}
                  aria-pressed={selected === token.choiceIndex}
                  disabled={disabled}
                  onFocus={() => setSelected(token.choiceIndex)}
                  onPointerDown={startArrangeDrag}
                  onClick={(event) => {
                    if (suppressClickRef.current) {
                      event.preventDefault();
                      return;
                    }
                    setSelected(token.choiceIndex);
                  }}
                  onKeyDown={handleArrangeKeyDown}
                  className={`press-light drag-source inline-flex min-h-11 min-w-11 max-w-full break-words rounded-lg border-2 bg-surface px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed ${selected === token.choiceIndex ? "border-action" : "border-line"}`}
                >
                  <Furigana text={token.text} enabled={furigana} />
                </button>
              );
            })
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={tokenGroupLabel}>
        {tokens.map((token) => {
          const used = value.includes(token.choiceIndex);
          return (
            <button
              key={token.id}
              type="button"
              aria-label={stripFurigana(token.text)}
              aria-pressed={used}
              data-pool-index={token.choiceIndex}
              data-used={used || undefined}
              disabled={disabled || used}
              onPointerDown={startPoolDrag}
              onClick={(event) => {
                if (suppressClickRef.current) {
                  event.preventDefault();
                  return;
                }
                if (used || disabled) return;
                playSound("select");
                onChange([...value, token.choiceIndex]);
              }}
              className="press-light drag-source min-h-11 min-w-11 max-w-full break-words rounded-lg border-2 border-line bg-surface px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action data-[used]:border-dashed data-[used]:border-ink/35 data-[used]:bg-transparent disabled:cursor-not-allowed"
            >
              <span className={used ? "invisible" : undefined}><Furigana text={token.text} enabled={furigana} /></span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
      {ghost ? (
        <span
          aria-hidden
          className="drag-ghost fixed z-50 inline-flex min-h-11 max-w-[70vw] items-center break-words rounded-lg border-2 border-action bg-surface px-3 py-2 text-left"
          style={{
            left: ghost.x,
            top: ghost.y,
            width: Math.min(ghost.width, 260),
            transform: "translate(-50%, -50%) rotate(-2deg)",
          }}
        >
          <Furigana text={ghost.token.text} enabled={furigana} />
        </span>
      ) : null}
    </div>
  );
}

export function TapSentenceInput({
  activity,
  value,
  disabled,
  furigana,
  onChange,
}: {
  activity: TapSentenceActivity;
  value: number[];
  disabled: boolean;
  furigana: boolean;
  onChange: (order: number[]) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SequenceBuilder
        tokens={activity.tokens}
        value={value}
        disabled={disabled}
        furigana={furigana}
        onChange={onChange}
        dropLabel="Susunan kalimatmu"
        emptyHint="Pilih potongan kata di bawah."
        tokenGroupLabel="Potongan kata"
      />
      <button type="button" className="min-h-11 self-start text-left font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:text-ink/60 disabled:no-underline" disabled={disabled || value.length === 0} onClick={() => onChange([])}>Hapus susunan</button>
    </div>
  );
}

export function WordPairBoard({ activity, furigana, onComplete }: { activity: WordPairActivity; furigana: boolean; onComplete: () => void }) {
  const [word, setWord] = useState<string | null>(null);
  const [meaning, setMeaning] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [shake, setShake] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const shakeTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
  }, []);

  function chooseWord(pairId: string) {
    if (matched.includes(pairId) || shake.length > 0) return;
    playSound("select");
    setWord(pairId);
    if (!meaning) return;
    checkPair(pairId, meaning);
  }

  function chooseMeaning(pairId: string) {
    if (matched.includes(pairId) || shake.length > 0) return;
    playSound("select");
    setMeaning(pairId);
    if (!word) return;
    checkPair(word, pairId);
  }

  function checkPair(wordId: string, meaningId: string) {
    if (wordId === meaningId) {
      const next = [...matched, wordId];
      setMatched(next);
      setMessage(next.length === activity.pairs.length ? "Semua pasangan benar." : "Pasangan benar. Lanjutkan.");
      playSound("correct");
      setWord(null);
      setMeaning(null);
      if (next.length === activity.pairs.length) onComplete();
    } else {
      setMessage("Belum tepat. Coba arti yang lain.");
      playSound("wrong");
      setShake([wordId, meaningId]);
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
      shakeTimer.current = window.setTimeout(() => {
        setShake([]);
        setWord(null);
        setMeaning(null);
        shakeTimer.current = null;
      }, 220);
    }
  }

  const group = (items: WordPairActivity["terms"], side: "word" | "meaning") => (
    <div className="min-w-0" role="group" aria-label={side === "word" ? "Kata" : "Arti"}>
      <p className="mb-2 font-display font-bold">{side === "word" ? "Kata" : "Arti"}</p>
      <div className="flex flex-col gap-2">
        {items.map((item) => {
          const done = matched.includes(item.pairId);
          const selected = (side === "word" ? word : meaning) === item.pairId;
          const shaking = shake.includes(item.pairId);
          const toneClass = done
            ? "border-correct text-correct"
            : shaking
              ? "match-shake border-wrong text-wrong"
              : selected
                ? "border-action text-action"
                : "border-line text-ink";
          return (
            <button
              key={item.pairId}
              type="button"
              aria-label={stripFurigana(item.text)}
              aria-pressed={selected}
              disabled={done || shake.length > 0}
              onClick={() => side === "word" ? chooseWord(item.pairId) : chooseMeaning(item.pairId)}
              className={`press-light min-h-11 min-w-0 break-words rounded-lg border-2 bg-surface px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-default ${toneClass}`}
            >
              <Furigana text={item.text} enabled={furigana} />
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 grid-cols-2 gap-3">
        {group(activity.terms, "word")}
        {group(activity.meanings, "meaning")}
      </div>
      {message ? <p role="status" className="text-sm font-medium text-ink/75">{message}</p> : null}
    </div>
  );
}

interface OrderingDrag {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function OrderingBoard({ activity, furigana, onComplete }: { activity: OrderingActivity; furigana: boolean; onComplete: () => void }) {
  const [order, setOrder] = useState(() => activity.items.map((item) => item.id));
  const [message, setMessage] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<OrderingDrag | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const dropIndexRef = useRef<number | null>(null);
  const focusIdRef = useRef<string | null>(null);
  const items = new Map(activity.items.map((item) => [item.id, item]));

  useEffect(() => {
    const target = focusIdRef.current;
    if (!target) return;
    focusIdRef.current = null;
    const row = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-order-id]") ?? [],
    ).find((element) => element.dataset.orderId === target);
    row?.focus({ preventScroll: true });
  }, [order]);

  function setDropIndexBoth(index: number | null) {
    dropIndexRef.current = index;
    setDropIndex(index);
  }

  function setDragBoth(next: OrderingDrag | null) {
    setDrag(next);
  }

  function announceMove(id: string, nextOrder: readonly string[], nextIndex: number) {
    const item = items.get(id);
    setAnnouncement(orderAnnouncement(stripFurigana(item?.text ?? ""), nextIndex, nextOrder.length));
    setMessage("Kartu dipindahkan. Cek urutan kalau sudah siap.");
  }

  function move(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= order.length) return;
    const id = order[index]!;
    const next = [...order];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setOrder(next);
    setSelected(id);
    announceMove(id, next, target);
    playSound("place");
  }

  function moveById(id: string, delta: number, restoreFocus: boolean) {
    const index = order.indexOf(id);
    if (index < 0) return;
    const moved = moveItem(order, index, delta);
    if (!moved.changed) return;
    setOrder(moved.items);
    setSelected(id);
    if (restoreFocus) focusIdRef.current = id;
    announceMove(id, moved.items, moved.index);
    playSound("place");
  }

  function beginDrag(event: ReactPointerEvent<HTMLLIElement>, id: string) {
    if ((event.target as HTMLElement).closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    let active = false;
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      if (!active) {
        if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 6) return;
        active = true;
      }
      if (moveEvent.cancelable) moveEvent.preventDefault();
      const point: Point = { x: moveEvent.clientX, y: moveEvent.clientY };
      const listRect = listRef.current?.getBoundingClientRect();
      const inside = Boolean(listRect && isPointInside(point, toRectLike(listRect)));
      let nextDrop: number | null = null;
      if (inside && listRef.current) {
        const rects = Array.from(
          listRef.current.querySelectorAll<HTMLElement>("[data-order-id]"),
        ).map((element) => toRectLike(element.getBoundingClientRect()));
        nextDrop = insertionIndexForPoint(point, rects);
      }
      setDropIndexBoth(nextDrop);
      setDragBoth({
        id,
        x: moveEvent.clientX,
        y: moveEvent.clientY,
        width: rect.width,
        height: rect.height,
      });
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
    const up = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      cleanup();
      if (!active) return;
      const targetIndex = dropIndexRef.current;
      if (targetIndex !== null) {
        const base = order.filter((entry) => entry !== id);
        const next = insertAt(base, id, targetIndex);
        setOrder(next);
        setSelected(id);
        announceMove(id, next, Math.min(targetIndex, next.length - 1));
        playSound("place");
      }
      setDragBoth(null);
      setDropIndexBoth(null);
    };
    const cancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cleanup();
      if (active) {
        setDragBoth(null);
        setDropIndexBoth(null);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }

  function startRowDrag(event: ReactPointerEvent<HTMLLIElement>) {
    const id = event.currentTarget.dataset.orderId;
    if (id) beginDrag(event, id);
  }

  function handleRowKeyDown(event: ReactKeyboardEvent<HTMLLIElement>) {
    const id = event.currentTarget.dataset.orderId;
    if (!id) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      moveById(id, -1, true);
    } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      moveById(id, 1, true);
    }
  }

  function check() {
    const correct = order.every((id, index) => id === activity.correctOrder[index]);
    setMessage(correct ? "Urutannya sudah cocok." : "Belum cocok. Coba tukar posisi kartunya.");
    playSound(correct ? "correct" : "wrong");
    if (correct) onComplete();
  }

  const displayedIds = drag ? order.filter((id) => id !== drag.id) : order;
  const showPlaceholder = drag !== null && dropIndex !== null;
  const rendered: Array<{ kind: "row"; id: string; position: number } | { kind: "placeholder"; key: string }> = [];
  displayedIds.forEach((id, index) => {
    if (showPlaceholder && dropIndex === index) {
      rendered.push({ kind: "placeholder", key: `placeholder-${index}` });
    }
    rendered.push({ kind: "row", id, position: rendered.filter((entry) => entry.kind === "row").length });
  });
  if (showPlaceholder && dropIndex === displayedIds.length) {
    rendered.push({ kind: "placeholder", key: `placeholder-${displayedIds.length}` });
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ol
        ref={listRef}
        aria-label="Urutan kartu"
        data-dropzone="ordering"
        className="relative flex min-w-0 flex-col"
      >
        {rendered.map((entry) => {
          if (entry.kind === "placeholder") {
            return (
              <li
                key={entry.key}
                aria-hidden
                className="drag-placeholder my-1 min-h-12 rounded-md border-2"
              />
            );
          }
          const item = items.get(entry.id)!;
          return (
            <li
              key={entry.id}
              data-order-id={entry.id}
              tabIndex={0}
              aria-current={selected === entry.id ? "true" : undefined}
              onFocus={() => setSelected(entry.id)}
              onPointerDown={startRowDrag}
              onKeyDown={handleRowKeyDown}
              className={`drag-source relative flex min-h-16 min-w-0 cursor-grab items-center gap-3 rounded-md px-1 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action ${selected === entry.id ? "bg-soft" : ""}`}
            >
              {entry.position < displayedIds.length - 1 ? <span aria-hidden className="absolute -bottom-6 left-[1.3125rem] top-8 z-10 w-1.5 bg-action" /> : null}
              <span className="relative z-20 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-4 border-action bg-surface font-display font-extrabold leading-none" aria-hidden>{entry.position + 1}</span>
              <span className="min-w-0 flex-1 break-words font-medium"><Furigana text={item.text} enabled={furigana} /></span>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  aria-label={`Pindahkan ${stripFurigana(item.text)} ke atas`}
                  disabled={order.indexOf(entry.id) === 0}
                  onClick={() => move(order.indexOf(entry.id), -1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-action hover:bg-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action disabled:text-ink/30"
                ><svg aria-hidden viewBox="0 0 16 12" className="h-3 w-4"><path d="M8 0 16 12H0z" fill="currentColor" /></svg></button>
                <button
                  type="button"
                  aria-label={`Pindahkan ${stripFurigana(item.text)} ke bawah`}
                  disabled={order.indexOf(entry.id) === order.length - 1}
                  onClick={() => move(order.indexOf(entry.id), 1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-action hover:bg-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action disabled:text-ink/30"
                ><svg aria-hidden viewBox="0 0 16 12" className="h-3 w-4"><path d="M8 12 0 0h16z" fill="currentColor" /></svg></button>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">{announcement || `Urutan sekarang: ${order.map((id) => stripFurigana(items.get(id)?.text ?? "")).join(", ")}`}</p>
      <Button className="self-start" onClick={check}>Cek urutan</Button>
      {message ? <p role="status" className="text-sm font-medium text-ink/75">{message}</p> : null}
      {drag ? (
        <span
          aria-hidden
          className="drag-ghost fixed z-50 inline-flex min-h-11 max-w-[70vw] items-center break-words rounded-lg border-2 border-action bg-surface px-3 py-2 text-left"
          style={{
            left: drag.x,
            top: drag.y,
            width: Math.min(drag.width, 300),
            transform: "translate(-50%, -50%) rotate(-2deg)",
          }}
        >
          <Furigana text={items.get(drag.id)?.text ?? ""} enabled={furigana} />
        </span>
      ) : null}
    </div>
  );
}

/** Selingan menulis satu huruf. Datanya sudah dimuat sebelum selingan ini dibuka. */
export function WritingBoard({ character, started, onStart, onComplete }: { character: WritingCharacter; started: boolean; onStart: () => void; onComplete: () => void }) {
  const rest = useDemoRest(onStart);
  return (
    <div className="selingan-tulis-kotak">
      <WritingPad key={started ? "trace" : "demo"} character={character} mode={started ? "trace" : "demo"} onComplete={started ? onComplete : rest} />
    </div>
  );
}

export function ListenOrderBoard({
  activity,
  furigana,
  onComplete,
  checkRef,
  onCanCheckChange,
}: {
  activity: ListenOrderActivity;
  furigana: boolean;
  onComplete: () => void;
  checkRef?: { current: (() => void) | null };
  onCanCheckChange?: (canCheck: boolean) => void;
}) {
  const [order, setOrder] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");

  function check() {
    const correct = order.length === activity.correctOrder.length
      && order.every((value, index) => value === activity.correctOrder[index]);
    if (correct) {
      setDone(true);
      setMessage("Susunan sudah cocok.");
      playSound("correct");
      onComplete();
    } else {
      setMessage("Belum cocok. Dengarkan lagi lalu coba susun.");
      playSound("wrong");
    }
  }

  useEffect(() => {
    if (checkRef) checkRef.current = check;
    return () => {
      if (checkRef) checkRef.current = null;
    };
  });

  useEffect(() => {
    onCanCheckChange?.(order.length > 0 && !done);
  }, [done, onCanCheckChange, order.length]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PracticeAudio key={activity.sourceQuestionId} segments={activity.audioSegments} playLimit={null} />
      <SequenceBuilder
        tokens={activity.tokens}
        value={order}
        disabled={done}
        furigana={furigana}
        onChange={setOrder}
        dropLabel="Susunan potongan kalimat"
        emptyHint=""
        tokenGroupLabel="Potongan kalimat"
      />
      {message ? <p role="status" className="text-sm font-medium text-ink/75">{message}</p> : null}
    </div>
  );
}

interface DialogueLine extends StoryLine {
  id?: string;
  audioSrc?: string;
}

interface BubbleVoice {
  playing: string | null;
  onToggle: (src: string) => void;
}

function Bubble({ line, right, furigana, voice }: { line: DialogueLine; right: boolean; furigana: boolean; voice?: BubbleVoice }) {
  const src = line.audioSrc;
  const speaking = Boolean(src && voice?.playing === src);
  const name = PEMERAN[line.speaker].name;
  return (
    <div data-speaking={speaking || undefined} className={cn("speech-bubble min-w-0 max-w-[85%] rounded-lg border-2 p-3", right ? "border-action bg-action text-action-contrast [&_rt]:text-action-contrast/85" : "border-line bg-surface")}>
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium">{name}</p>
          <p className="mt-1 break-words"><Furigana text={line.text} enabled={furigana} /></p>
        </div>
        {src && voice ? (
          <button
            type="button"
            aria-label={speaking ? `Hentikan suara ${name}` : `Dengarkan ${name}, ${stripFurigana(line.text)}`}
            onClick={() => voice.onToggle(src)}
            className={cn("-mr-2 -mt-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current", !right && "text-action")}
          >
            {speaking ? <VoiceBars /> : <SpeakerMark />}
          </button>
        ) : null}
      </div>
      {line.translation ? <p className={cn("mt-1 break-words text-sm", right ? "text-action-contrast" : "text-ink/75")}><Furigana text={line.translation} enabled={furigana} /></p> : null}
    </div>
  );
}

export function DialogBubbles({ lines, furigana, voice, rightSpeaker }: { lines: readonly DialogueLine[]; furigana: boolean; voice?: BubbleVoice; rightSpeaker?: DialogueLine["speaker"] }) {
  return (
    <ol aria-label="Percakapan" className="flex min-w-0 flex-col gap-3">
      {lines.map((line, index) => {
        const right = rightSpeaker ? line.speaker === rightSpeaker : index % 2 === 1;
        const portrait = <SpeakerPortrait id={line.speaker} />;
        return (
          <li key={line.id ?? `${line.speaker}-${index}`} className={`flex min-w-0 items-start gap-2 ${right ? "justify-end" : "justify-start"}`}>
            {right ? null : portrait}
            <Bubble line={line} right={right} furigana={furigana} voice={voice} />
            {right ? portrait : null}
          </li>
        );
      })}
    </ol>
  );
}

const DIALOG_GAP_MS = 350;

/** Percakapan jadi. Diputar baris demi baris, gelembung yang bicara ikut menyala. */
export function DialogPlayer({ lines, furigana }: { lines: readonly DialogueLine[]; furigana: boolean }) {
  const { play, stop, playing, element } = useVoice();
  const [running, setRunning] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const sources = lines.map((line) => line.audioSrc);
  const voiced = sources.every(Boolean);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  function playFrom(index: number) {
    const src = sources[index];
    if (!src) {
      setRunning(false);
      return;
    }
    setRunning(true);
    play(src, () => {
      timerRef.current = window.setTimeout(() => playFrom(index + 1), DIALOG_GAP_MS);
    });
  }

  function stopAll() {
    window.clearTimeout(timerRef.current);
    stop();
    setRunning(false);
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {element}
      {voiced ? (
        <VoiceButton speaking={running} className="self-start" onClick={() => running ? stopAll() : playFrom(0)}>{running ? "Berhenti" : "Putar percakapan"}</VoiceButton>
      ) : null}
      <DialogBubbles
        lines={lines}
        furigana={furigana}
        voice={{
          playing,
          onToggle: (src) => {
            const speaking = playing === src;
            stopAll();
            if (!speaking) play(src);
          },
        }}
      />
    </div>
  );
}

const TYPING_MS = 800;
const SILENT_REPLY_MS = 500;

/**
 * Chat bergiliran. Lawan bicara mengirim pesan, kamu memilih balasan, balasanmu terdengar,
 * baru setelah itu lawan bicara mengetik pesan berikutnya.
 */
export function ChatReplyBoard({ activity, furigana, onComplete }: { activity: ChatReplyActivity; furigana: boolean; onComplete: () => void }) {
  const first = activity.turns[0]!;
  const { play, stop, playing, element } = useVoice();
  const [turnIndex, setTurnIndex] = useState(0);
  const [stage, setStage] = useState<"reply" | "sending" | "typing">("reply");
  const [messages, setMessages] = useState<DialogueLine[]>([{
    id: "pesan-0",
    speaker: first.speaker,
    text: first.text,
    translation: first.translation,
    audioSrc: first.audioSrc,
  }]);
  const timerRef = useRef<number | undefined>(undefined);
  const choicesRef = useRef<HTMLDivElement>(null);
  const keepFocusRef = useRef(false);
  const finished = turnIndex >= activity.turns.length;
  const turn = activity.turns[turnIndex];
  const typist = stage === "typing" ? turn : undefined;
  const firstSrc = first.audioSrc;

  useEffect(() => {
    if (firstSrc && isSoundEnabled() && canAutoplay()) play(firstSrc);
    return () => window.clearTimeout(timerRef.current);
  }, [firstSrc, play]);

  useEffect(() => {
    if (stage !== "reply" || turnIndex === 0) return;
    const group = choicesRef.current;
    group?.scrollIntoView({ block: "nearest" });
    if (keepFocusRef.current) group?.querySelector("button")?.focus({ preventScroll: true });
  }, [stage, turnIndex]);

  function receive(nextIndex: number) {
    const nextTurn = activity.turns[nextIndex];
    if (!nextTurn) return;
    setStage("typing");
    timerRef.current = window.setTimeout(() => {
      setMessages((current) => [...current, {
        id: `pesan-${nextIndex}`,
        speaker: nextTurn.speaker,
        text: nextTurn.text,
        translation: nextTurn.translation,
        audioSrc: nextTurn.audioSrc,
      }]);
      setStage("reply");
      if (nextTurn.audioSrc && isSoundEnabled()) play(nextTurn.audioSrc);
    }, TYPING_MS);
  }

  function reply(choiceId: string) {
    if (!turn || finished || stage !== "reply") return;
    const choice = turn.choices.find((item) => item.id === choiceId);
    if (!choice) return;
    keepFocusRef.current = choicesRef.current?.contains(document.activeElement) ?? false;
    const nextIndex = turnIndex + 1;
    const isLast = nextIndex >= activity.turns.length;
    stop();
    setMessages((current) => [...current, {
      id: `balasan-${turnIndex}`,
      speaker: "raka",
      text: choice.text,
      translation: choice.translation,
      audioSrc: choice.audioSrc,
    }]);
    setTurnIndex(nextIndex);
    setStage("sending");
    if (isLast) onComplete();
    if (choice.audioSrc && isSoundEnabled()) {
      play(choice.audioSrc, () => receive(nextIndex));
    } else {
      playSound("select");
      timerRef.current = window.setTimeout(() => receive(nextIndex), SILENT_REPLY_MS);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {element}
      <div role="log" aria-live="polite" aria-relevant="additions" aria-label="Chat dengan tokoh">
        <DialogBubbles
          lines={messages}
          furigana={furigana}
          rightSpeaker="raka"
          voice={{ playing, onToggle: (src) => playing === src ? stop() : play(src) }}
        />
      </div>
      {typist ? (
        <div className="flex items-start gap-2">
          <SpeakerPortrait id={typist.speaker} />
          <span aria-hidden className="typing-dots flex h-12 items-center gap-1.5 rounded-lg border-2 border-line bg-surface px-4"><span /><span /><span /></span>
        </div>
      ) : null}
      {turn && stage === "reply" ? (
        <div ref={choicesRef} className="flex scroll-mb-28 flex-col gap-2" role="group" aria-label={`Pilihan balasan untuk giliran ${turnIndex + 1}`}>
          {turn.choices.map((choice, index) => (
            <AnswerChoice key={choice.id} marker={String(index + 1)} onSelect={() => reply(choice.id)}>
              <Furigana text={choice.text} enabled={furigana} className="block" />
              {choice.translation ? <Furigana text={choice.translation} enabled={furigana} className="mt-1 block text-sm text-ink/65" /> : null}
            </AnswerChoice>
          ))}
        </div>
      ) : null}
      <p role="status" className="text-sm text-ink/75">
        {finished
          ? "Chat selesai. Tiga balasan sudah terkirim."
          : typist
            ? `${PEMERAN[typist.speaker].name} sedang mengetik…`
            : stage === "sending"
              ? "Balasanmu terkirim."
              : `Giliran ${turnIndex + 1} dari ${activity.turns.length}. Pilih balasanmu.`}
      </p>
    </div>
  );
}
